import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { And, type EntityManager, Equal, type FindOperator, type FindOptionsWhere, ILike, In, Not, QueryFailedError, Raw, Repository } from "typeorm";
import type { ApiErrorDetail, RoleCode } from "@pms/shared-types";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EmployeeDomain } from "../entities/employee-domain.entity.js";
import { CreateEmployeeDto } from "../dtos/create-employee.dto.js";
import type { EmployeePageDto } from "../dtos/employee-page.dto.js";
import type { ListAssignmentStatus, ListEmployeesQueryDto } from "../dtos/list-employees-query.dto.js";
import { EmployeeStatus } from "../types/employee-status.enum.js";
import { UpdateEmployeeDto } from "../dtos/update-employee.dto.js";
import type { CreateManagerAssignmentDto } from "../dtos/create-manager-assignment.dto.js";
import { User } from "../../auth/entities/user.entity.js";
import { UserRole } from "../../auth/entities/user-role.entity.js";
import { writeAudit } from "../../../common/audit/write-audit.js";

const UNIQUE_VIOLATION = "23505";
const EMPLOYEE_ID_KEY = "employees_pkey";
/** Two creates can read the same next id. The one that loses the insert takes the next one. */
const MAX_EMPLOYEE_ID_ATTEMPTS = 3;

const COMPANY_CODE_EMAIL_KEY = "employees_company_code_email_key";
/** The unique email of pms.users, with the name PostgreSQL gives it. */
const ACCOUNT_EMAIL_KEY = "users_email_key";

/**
 * The database keys only company + code + email, so the code is checked before
 * employees included. Two creates at the same moment can still pass; only a
 * unique index closes that.
 */
const EMPLOYEE_CODE_TAKEN = "Employee code already exists";
const EMAIL_TAKEN = "Email already exists";
/** pms.users.email is unique across every company. */
const EMAIL_HAS_ACCOUNT = "Email is already used by an account";
const UNKNOWN_ROLE = "userType is not a role in pms.user_role";
/** The password_hash of a row that only keeps the user type: not a bcrypt hash, so no password matches it. */
export const NO_SIGN_IN = "!";

const CONFLICT_MESSAGES: Record<string, string> = {
  [EMPLOYEE_ID_KEY]: "Employee id already exists",
  [COMPANY_CODE_EMAIL_KEY]: "An employee with this company, code and email already exists",
};

/** An error body that names its input, so the web shows the message under that field. */
function onField(field: string, message: string, code = "INVALID") {
  return { message, details: [{ field, code, message }] };
}

/** The unique key a PostgreSQL duplicate broke ("" when unnamed), or undefined for any other error. */
function duplicateKeyOf(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  const { code, constraint } = error.driverError as { code?: string; constraint?: string };
  return code === UNIQUE_VIOLATION ? (constraint ?? "") : undefined;
}

/** Turns a duplicate key from PostgreSQL into a 409 and keeps the raw error out of the response. */
function toConflict(error: unknown): never {
  const key = duplicateKeyOf(error);
  if (key === undefined) throw error;
  if (key === EMPLOYEE_ID_KEY) throw new ConflictException(CONFLICT_MESSAGES[key]);
  if (key === ACCOUNT_EMAIL_KEY) throw new ConflictException(onField("email", EMAIL_HAS_ACCOUNT, "DUPLICATE"));
  // The code is checked before the insert, so a duplicate left here is the email.
  throw new ConflictException(onField("email", CONFLICT_MESSAGES[COMPANY_CODE_EMAIL_KEY], "DUPLICATE"));
}

/** Only the fields that were sent: a left-out field is undefined and changes nothing. */
function definedOnly<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/** The optional columns of create. One left out is saved as NULL, never as a placeholder. */
const OPTIONAL_COLUMNS = {
  hrdotnetId: null,
  middleName: null,
  suffix: null,
  division: null,
  mobileNumber: null,
  gender: null,
  birthDate: null,
  placeOfBirth: null,
  maritalStatus: null,
  nationality: null,
  religion: null,
  bloodType: null,
} satisfies Partial<EmployeeDomain>;

/** The record as the API shows it: hrdotnet_id stays internal. */
export function withoutHrdotnetId<T extends { hrdotnetId?: unknown }>({ hrdotnetId: _hrdotnetId, ...rest }: T): Omit<T, "hrdotnetId"> {
  return rest;
}

/**
 * Employee photos live in backend/uploads/employees, outside src (same depth from
 * src/ and dist/). main.ts serves backend/uploads at /uploads.
 */
export const EMPLOYEE_UPLOADS_DIR = fileURLToPath(new URL("../../../../uploads/employees/", import.meta.url));
const EMPLOYEE_UPLOADS_PATH = "/uploads/employees/";
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** The file signature of each allowed type, so a renamed file of another kind is refused. */
const PHOTO_TYPES = {
  "image/jpeg": { extension: "jpg", matches: (bytes: Buffer) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  "image/png": { extension: "png", matches: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) },
  "image/webp": {
    extension: "webp",
    matches: (bytes: Buffer) => bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP",
  },
} as const;

const INVALID_PHOTO = "photo must be a base64 JPEG, PNG, or WebP image";

/** The type and bytes of a base64 data URL photo, and why it is refused (undefined when it is fine). */
function readPhoto(dataUrl: string) {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  const type = match ? PHOTO_TYPES[match[1] as keyof typeof PHOTO_TYPES] : undefined;
  const bytes = Buffer.from(match?.[2] ?? "", "base64");
  if (!type || !type.matches(bytes)) return { bytes, problem: INVALID_PHOTO };
  if (bytes.length > MAX_PHOTO_BYTES) return { bytes, problem: "photo must be 2 MB or smaller" };
  return { type, bytes, problem: undefined };
}

/** Writes a base64 data URL photo to backend/uploads/employees and returns its public path. */
async function savePhoto(dataUrl: string, guid: string): Promise<string> {
  const { type, bytes, problem } = readPhoto(dataUrl);
  if (!type) throw new BadRequestException(onField("photo", problem ?? INVALID_PHOTO));

  // The name is server-made (guid + random id), so nothing from the client reaches the path.
  const name = `${guid}-${randomUUID()}.${type.extension}`;
  await mkdir(EMPLOYEE_UPLOADS_DIR, { recursive: true });
  await writeFile(join(EMPLOYEE_UPLOADS_DIR, name), bytes);
  return `${EMPLOYEE_UPLOADS_PATH}${name}`;
}

/** Best effort: a photo that is no longer used is removed. Only files in the employee uploads folder. */
async function removePhoto(photoUrl: string | null | undefined): Promise<void> {
  if (!photoUrl?.startsWith(EMPLOYEE_UPLOADS_PATH)) return;
  await unlink(join(EMPLOYEE_UPLOADS_DIR, basename(photoUrl))).catch(() => undefined);
}

/** An equal-match where case and surrounding spaces do not count. `name` names the query parameter. */
export function sameText(name: string, text: string) {
  return Raw((column) => `LOWER(TRIM(${column})) = LOWER(TRIM(:${name}))`, { [name]: text });
}

/** A contains-match where % and _ typed by the user are plain characters, not wildcards. */
function contains(text: string) {
  return ILike(`%${text.replace(/[\\%_]/g, "\\$&")}%`);
}

/**
 * The employees a caller may see (PRD 2.2 and 14): an HR administrator sees their own company,
 * a manager only their current team in it. An employee (USER) gets no scope at all.
 */
export interface EmployeeScope {
  company: string;
  managerGuid?: string;
  /** The employee guid of an administrator, named in the audit of a login email change. */
  actorGuid?: string;
}

const NO_DIRECTORY = "Your account cannot open employee records";

/** The current manager of an employee is the one in their latest applied assignment in the company. */
export const currentTeam = (guid: string) => `${guid} IN (
  SELECT latest.employee_id FROM (
    SELECT DISTINCT ON (employee_id) employee_id, manager_id
    FROM pms.manager_assignments
    WHERE status = 'applied' AND company = :company
    ORDER BY employee_id, effective_date DESC, applied_at DESC NULLS LAST
  ) AS latest
  WHERE latest.manager_id = :managerGuid
)`;

/** A pending change counts only while its date is ahead: no scheduler applies a due one yet. */
const PENDING_AHEAD = `SELECT employee_id FROM pms.manager_assignments
    WHERE status = 'pending' AND effective_date > CURRENT_DATE AND company = :company`;

/** The guid conditions of each assignment status filter. */
const ASSIGNMENT_STATUS_WHERE: Record<ListAssignmentStatus, (guid: string) => string> = {
  pending: (guid) => `${guid} IN (${PENDING_AHEAD})`,
  applied: (guid) => `${guid} IN (
    SELECT employee_id FROM pms.manager_assignments WHERE status = 'applied' AND company = :company
  ) AND ${guid} NOT IN (${PENDING_AHEAD})`,
};

interface ScopeWhereOptions {
  scope: EmployeeScope;
  /** Narrows the scope to one employee. */
  guid?: string;
  /** Another guid condition, kept together with the team condition so it can never replace it. */
  extra?: FindOperator<string>;
}

/** The scope as TypeORM `where`, optionally narrowed. Filters never widen it. */
function scopeWhere({ scope: { company, managerGuid }, guid, extra }: ScopeWhereOptions): FindOptionsWhere<EmployeeDomain> {
  const operators = [
    ...(managerGuid ? [Raw(currentTeam, { company, managerGuid })] : []),
    ...(extra ? [extra] : []),
  ];
  if (guid !== undefined) {
    return { company, guid: operators.length > 0 ? And(Equal(guid), ...operators) : guid };
  }
  const byGuid = operators.length > 1 ? And(...operators) : operators[0];
  return { company, ...(byGuid && { guid: byGuid }) };
}

/** The list filters inside the scope as TypeORM `where` (OR between items). */
function listWhere(query: ListEmployeesQueryDto, scope: EmployeeScope) {
  const { search, department, position, employmentStatus, status, assignmentStatus } = query;
  const extra = assignmentStatus && Raw(ASSIGNMENT_STATUS_WHERE[assignmentStatus], { company: scope.company });
  const filters: FindOptionsWhere<EmployeeDomain> = {
    ...scopeWhere({ scope, extra }),
    // The department and position come from the lookup lists, so they match exactly.
    ...(department && { department }),
    ...(position && { position }),
    ...(employmentStatus && { employmentStatus }),
    ...(status && { status }),
  };
  if (search) {
    const pattern = contains(search);
    return (["firstName", "lastName", "employeeCode", "email"] as const).map((field) => ({
      ...filters,
      [field]: pattern,
    }));
  }
  return [filters];
}

/** The PMS performance manager of an employee: the manager of their latest applied assignment. */
export interface PerformanceManager {
  guid: string;
  name: string;
}

/** One row written to pms.manager_assignments. */
export interface ManagerAssignment {
  assignmentId: string;
  employeeId: string;
  managerId: string;
  effectiveDate: string;
  status: "applied" | "pending";
}

const CURRENT_MANAGERS = `
  SELECT DISTINCT ON (assignment.employee_id)
    assignment.employee_id AS "employeeId",
    manager.guid AS "guid",
    concat_ws(' ', manager.first_name, manager.last_name) AS "name"
  FROM pms.manager_assignments assignment
  JOIN pms.employees manager ON manager.guid = assignment.manager_id
  WHERE assignment.status = 'applied' AND assignment.company = $1 AND assignment.employee_id = ANY($2::uuid[])
  ORDER BY assignment.employee_id, assignment.effective_date DESC, assignment.applied_at DESC NULLS LAST`;

/** Per employee: whether a pending change is ahead. Employees with no applied row and no pending one ahead are left out. */
const ASSIGNMENT_STATUSES_OF = `
  SELECT employee_id AS "employeeId", bool_or(status = 'pending' AND effective_date > CURRENT_DATE) AS "isPending"
  FROM pms.manager_assignments
  WHERE company = $1 AND employee_id = ANY($2::uuid[])
    AND (status = 'applied' OR (status = 'pending' AND effective_date > CURRENT_DATE))
  GROUP BY employee_id`;

/** Applied lines plus pending ones due by the date, oldest first, so the last row of an employee wins. */
const PROJECTED_LINES = `
  SELECT employee_id AS "employeeId", manager_id AS "managerId"
  FROM pms.manager_assignments
  WHERE company = $1 AND (status = 'applied' OR (status = 'pending' AND effective_date <= $2))
  ORDER BY effective_date, status = 'pending', applied_at NULLS FIRST, created_at`;

const INSERT_ASSIGNMENTS = `
  INSERT INTO pms.manager_assignments
    (assignment_id, employee_id, manager_id, company, effective_date, status, previous_manager_id, applied_at)
  SELECT unnest($1::uuid[]), unnest($2::uuid[]), $3::uuid, $4::text, $5::date, $6::text,
    unnest($7::uuid[]), CASE WHEN $6::text = 'applied' THEN now() END`;

/** The current managers of some employees, by employee guid. */
async function currentManagers(
  database: Pick<EntityManager, "query">,
  company: string,
  guids: string[],
): Promise<Map<string, PerformanceManager>> {
  if (guids.length === 0) return new Map();
  const rows: (PerformanceManager & { employeeId: string })[] = await database.query(CURRENT_MANAGERS, [company, guids]);
  return new Map(rows.map(({ employeeId, guid, name }) => [employeeId, { guid, name }]));
}

interface AssignmentStatusesOptions {
  database: Pick<EntityManager, "query">;
  company: string;
  guids: string[];
}

/** The assignment status of each employee with an applied or pending row: pending wins while it is ahead. */
async function assignmentStatuses({ database, company, guids }: AssignmentStatusesOptions): Promise<Map<string, ListAssignmentStatus>> {
  if (guids.length === 0) return new Map();
  const rows: { employeeId: string; isPending: boolean }[] = await database.query(ASSIGNMENT_STATUSES_OF, [company, guids]);
  return new Map(rows.map(({ employeeId, isPending }) => [employeeId, isPending ? "pending" : "applied"]));
}

/** True when the manager already reports, directly or higher up, to one of the employees. */
function createsLoop(reportsTo: Map<string, string>, { employeeIds, managerId }: CreateManagerAssignmentDto): boolean {
  const seen = new Set<string>();
  for (let current = reportsTo.get(managerId); current && !seen.has(current); current = reportsTo.get(current)) {
    if (employeeIds.includes(current)) return true;
    seen.add(current);
  }
  return false;
}

/**
 * pms.employees.id has no default and the schema stays as it is, so the server
 * generates the id: the highest id plus one. Pending Sir Miguel if HRDotNet
 * should supply it instead.
 */
async function nextEmployeeId(employees: Repository<EmployeeDomain>): Promise<string> {
  const row = await employees
    .createQueryBuilder("employee")
    .select("COALESCE(MAX(employee.id), 0) + 1", "next")
    .getRawOne<{ next: string | number }>();
  return String(row?.next ?? 1);
}

/**
 * An assignment to save. Without an effective date it starts today. dateField names the
 * date input in errors: "effectiveDate" in Assign Manager, "managerEffectiveDate" in create.
 */
type AssignmentRequest = Pick<CreateManagerAssignmentDto, "employeeIds" | "managerId"> & {
  effectiveDate?: string;
  dateField?: string;
};

const MANAGER_NOT_ACTIVE = "Choose an active employee in your company";
const DATE_BEFORE_TODAY = "Effective date cannot be before today";
/** The message of a 400 that lists every rejected field, as the validation pipe words it. */
const INVALID_FIELDS = "The request contains invalid fields.";

/** A create to check, inside its transaction, against HR's company. role is the row of dto.userType. */
interface CreateCheck {
  database: EntityManager;
  dto: CreateEmployeeDto;
  company: string;
  role: UserRole | null;
}

/**
 * Every create field the backend rejects, found before anything is written, so HR
 * date and manager again: Assign Manager uses it on its own.
 */
async function createProblems({ database, dto, company, role }: CreateCheck): Promise<ApiErrorDetail[]> {
  const problems: ApiErrorDetail[] = [];
  const reject = (field: string, message: string, code = "INVALID") => problems.push({ field, code, message });

  if (dto.company !== company) reject("company", "You can only create employees in your own company", "FORBIDDEN");
  const photoProblem = dto.photo ? readPhoto(dto.photo).problem : undefined;
  if (photoProblem) reject("photo", photoProblem);
  const employees = database.getRepository(EmployeeDomain);
  if (await employees.exists({ where: { company, employeeCode: sameText("code", dto.employeeCode) } })) {
    reject("employeeCode", EMPLOYEE_CODE_TAKEN, "DUPLICATE");
  }
  if (await employees.exists({ where: { company, email: sameText("email", dto.email) } })) {
    reject("email", EMAIL_TAKEN, "DUPLICATE");
  } else if (await database.getRepository(User).exists({ where: { email: sameText("email", dto.email) } })) {
    reject("email", EMAIL_HAS_ACCOUNT, "DUPLICATE");
  }
  if (!role) reject("userType", UNKNOWN_ROLE);
  const [{ today }]: { today: string }[] = await database.query("SELECT CURRENT_DATE::text AS today");
  if (dto.managerEffectiveDate && dto.managerEffectiveDate < today) reject("managerEffectiveDate", DATE_BEFORE_TODAY);
  const manager = await database.findOne(EmployeeDomain, {
    where: { company, guid: dto.managerId, status: EmployeeStatus.ACTIVE },
  });
  if (!manager) reject("managerId", MANAGER_NOT_ACTIVE);
  return problems;
}

/** Every employee is in the company, the manager is active in it, and no reporting loop forms. */
async function checkAssignment(database: EntityManager, dto: CreateManagerAssignmentDto, company: string): Promise<void> {
  const found = await database.count(EmployeeDomain, { where: { company, guid: In(dto.employeeIds) } });
  if (found !== dto.employeeIds.length) throw new NotFoundException("Employee not found");

  const manager = await database.findOne(EmployeeDomain, {
    where: { company, guid: dto.managerId, status: EmployeeStatus.ACTIVE },
  });
  if (!manager) throw new BadRequestException(onField("managerId", MANAGER_NOT_ACTIVE));

  const lines: { employeeId: string; managerId: string }[] = await database.query(PROJECTED_LINES, [company, dto.effectiveDate]);
  const reportsTo = new Map(lines.map((line) => [line.employeeId, line.managerId]));
  if (createsLoop(reportsTo, dto)) throw new BadRequestException(onField("managerId", "This assignment creates a reporting loop"));
}

/**
 * Checks and writes one assignment inside the caller's transaction. Today's date
 * applies at once; a later date stays pending until a scheduler applies it.
 */
async function saveAssignment(database: EntityManager, request: AssignmentRequest, company: string): Promise<ManagerAssignment[]> {
  const [{ today }]: { today: string }[] = await database.query("SELECT CURRENT_DATE::text AS today");
  const { dateField = "effectiveDate", ...assignment } = request;
  const dto = { ...assignment, effectiveDate: assignment.effectiveDate ?? today };
  const { employeeIds, managerId, effectiveDate } = dto;
  if (effectiveDate < today) throw new BadRequestException(onField(dateField, DATE_BEFORE_TODAY));
  await checkAssignment(database, dto, company);

  const status: ManagerAssignment["status"] = effectiveDate === today ? "applied" : "pending";
  // previous_manager_id is set on apply, so a pending row has none yet.
  const previous = status === "applied" ? await currentManagers(database, company, employeeIds) : new Map<string, PerformanceManager>();
  const rows = employeeIds.map((employeeId) => ({ assignmentId: randomUUID(), employeeId, managerId, effectiveDate, status }));
  await database.query(INSERT_ASSIGNMENTS, [
    rows.map((row) => row.assignmentId),
    employeeIds,
    managerId,
    company,
    effectiveDate,
    status,
    employeeIds.map((employeeId) => previous.get(employeeId)?.guid ?? null),
  ]);
  return rows;
}

@Injectable()
export class EmployeeService {
  constructor(
    @InjectRepository(EmployeeDomain)
    private readonly employees: Repository<EmployeeDomain>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(UserRole)
    private readonly userRoles: Repository<UserRole>,
  ) {}

  /** The scope of the signed-in account, from its role and the company of its own employee record. */
  async accessScope(userId: string): Promise<EmployeeScope> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new ForbiddenException(NO_DIRECTORY);
    const role = await this.roleCodeOf(user);
    const self = await this.findByUser(user);
    if (!self) throw new ForbiddenException(NO_DIRECTORY);
    if (role === "ADMIN") return { company: self.company, ...(self.guid && { actorGuid: self.guid }) };
    if (role === "MANAGER" && self.guid) return { company: self.company, managerGuid: self.guid };
    throw new ForbiddenException(NO_DIRECTORY);
  }

  /**
   * Creates the employee, and a pms.users row that keeps only its user type
   * (Lester, 2026-12-07): username is the guid and password_hash is no bcrypt
   * hash, so that row never signs in.
   */
  async create(dto: CreateEmployeeDto, scope: EmployeeScope): Promise<EmployeeDomain> {
    const { photo, managerId, managerEffectiveDate, userType, ...columns } = dto;
    const role = await this.userRoles.findOne({ where: { code: userType } });
    const guid = randomUUID();
    let photoUrl: string | null = null;
    // The dto holds only columns of pms.employees (the validation pipe rejects the rest), named as on the entity.
    const entity = this.employees.create({
      ...OPTIONAL_COLUMNS,
      ...definedOnly(columns),
      status: dto.status ?? EmployeeStatus.ACTIVE,
      guid,
      photoUrl,
    });
    for (let attempt = 1; ; attempt++) {
      try {
        // One transaction: a refused manager saves no employee either.
        await this.employees.manager.transaction(async (database) => {
          const details = await createProblems({ database, dto, company: scope.company, role });
          if (!role || details.length > 0) throw new BadRequestException({ message: INVALID_FIELDS, details });
          // The photo is written only once every check passed, and once across id retries.
          if (photo && !photoUrl) entity.photoUrl = photoUrl = await savePhoto(photo, guid);
          const employees = database.getRepository(EmployeeDomain);
          entity.id = await nextEmployeeId(employees);
          // insert, not save: save would update an employee that took this id in the meantime.
          await employees.insert(entity);
          await database.getRepository(User).insert({
            employeeId: entity.id,
            userRoleId: role.id,
            email: entity.email,
            username: guid,
            passwordHash: NO_SIGN_IN,
          });
          await saveAssignment(
            database,
            { employeeIds: [guid], managerId, effectiveDate: managerEffectiveDate, dateField: "managerEffectiveDate" },
            scope.company,
          );
        });
        return entity;
      } catch (error) {
        if (attempt < MAX_EMPLOYEE_ID_ATTEMPTS && duplicateKeyOf(error) === EMPLOYEE_ID_KEY) continue;
        await removePhoto(photoUrl);
        toConflict(error);
      }
    }
  }

  async update(guid: string, dto: UpdateEmployeeDto, scope: EmployeeScope): Promise<EmployeeDomain> {
    const entity = await this.findById(guid, scope);
    const { photo, userType, ...columns } = dto;
    // Read before the columns are assigned: afterwards the old address is gone.
    const newEmail = columns.email !== entity.email ? columns.email : undefined;
    // The role and the login email live on the account.
    const account = userType || newEmail ? await this.users.findOne({ where: { employeeId: entity.id } }) : null;
    // An employee without an account has no user type to change.
    if (userType && !account) {
      throw new BadRequestException(onField("userType", "This employee has no account yet, so the user type cannot be set"));
    }
    const role = userType ? await this.roleOf(userType) : null;
    // Another employee of the company with this email; the employee's own email is fine.
    const isEmailTaken =
      dto.email !== undefined &&
      (await this.employees.exists({
        where: { company: entity.company, guid: Not(guid), email: sameText("email", dto.email) },
      }));
    if (isEmailTaken) throw new ConflictException(onField("email", EMAIL_TAKEN, "DUPLICATE"));
    // The login email follows, so no account of any company may have it. Checked before a photo is written.
    const loginEmail =
      newEmail && account && account.email !== newEmail ? { id: account.id, from: account.email, to: newEmail } : null;
    if (loginEmail && (await this.users.exists({ where: { id: Not(loginEmail.id), email: sameText("email", loginEmail.to) } }))) {
      throw new ConflictException(onField("email", EMAIL_HAS_ACCOUNT, "DUPLICATE"));
    }
    // The dto holds only editable columns (the validation pipe rejects the rest), named as on the entity.
    Object.assign(entity, definedOnly(columns));
    const previousPhotoUrl = entity.photoUrl;
    if (photo) entity.photoUrl = await savePhoto(photo, guid);

    try {
      // One transaction: the employee, the login, and its audit row change together or not at all.
      const saved = await this.employees.manager.transaction(async (database) => {
        const employee = await database.getRepository(EmployeeDomain).save(entity);
        if (!account) return employee;
        const users = database.getRepository(User);
        if (role && account.userRoleId !== role.id) await users.update({ id: account.id }, { userRoleId: role.id });
        if (loginEmail) {
          await users.update({ id: account.id }, { email: loginEmail.to });
          // Whoever changes this address can reset the password through it, so the change is recorded.
          await writeAudit(database, {
            entityType: "user_account",
            entityId: guid,
            action: "login_email_changed",
            actorId: scope.actorGuid ?? null,
            beforeJson: { email: loginEmail.from },
            afterJson: { email: loginEmail.to },
          });
        }
        return employee;
      });
      if (photo) await removePhoto(previousPhotoUrl);
      return saved;
    } catch (error) {
      if (photo) await removePhoto(entity.photoUrl);
      return toConflict(error);
    }
  }

  /** The pms.user_role row of a user type. */
  private async roleOf(code: RoleCode): Promise<UserRole> {
    const role = await this.userRoles.findOne({ where: { code } });
    if (!role) throw new BadRequestException(onField("userType", UNKNOWN_ROLE));
    return role;
  }

  /** The user type (role code) of an employee's account, or null when the employee has no account. */
  async userTypeOf(employeeId: string): Promise<RoleCode | null> {
    const account = await this.users.findOne({ where: { employeeId } });
    return account ? ((await this.roleCodeOf(account)) ?? null) : null;
  }

  /** The role code of an account, from pms.user_role. */
  private async roleCodeOf(user: User): Promise<RoleCode | undefined> {
    const role = await this.userRoles.findOne({ where: { id: user.userRoleId } });
    return role?.code as RoleCode | undefined;
  }

  /** One employee inside the scope. Outside it, the answer is the same 404 as a missing guid. */
  async findById(guid: string, scope: EmployeeScope): Promise<EmployeeDomain> {
    const entity = await this.employees.findOne({ where: scopeWhere({ scope, guid }) });
    if (!entity) {
      throw new NotFoundException("Employee not found");
    }
    return entity;
  }

  async findByUser(user: User): Promise<EmployeeDomain | null> {
    return this.employees.findOne({ where: { id: user.employeeId } });
  }

  /** The PMS performance manager of one employee, or null without an applied assignment. */
  async performanceManagerOf({ guid, company }: EmployeeDomain): Promise<PerformanceManager | null> {
    if (!guid) return null;
    return (await currentManagers(this.employees, company, [guid])).get(guid) ?? null;
  }

  /**
   * Assigns one manager to employees of HR's company (PRD Dir-004 and Dir-005), in one transaction.
   * Today's date applies at once; a later date stays pending until a scheduler applies it.
   */
  async assignManager(dto: CreateManagerAssignmentDto, scope: EmployeeScope): Promise<ManagerAssignment[]> {
    const { employeeIds, managerId } = dto;
    if (employeeIds.includes(managerId)) {
      throw new BadRequestException(onField("managerId", "An employee cannot be their own manager"));
    }

    return this.employees.manager.transaction((database) => saveAssignment(database, dto, scope.company));
  }

  async findAll(query: ListEmployeesQueryDto, scope: EmployeeScope): Promise<EmployeePageDto> {
    const { page, pageSize } = query;
    const [rows, total] = await this.employees.findAndCount({
      where: listWhere(query, scope),
      order: { createdAt: "DESC", id: "DESC" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const guids = rows.flatMap((row) => (row.guid ? [row.guid] : []));
    const [managers, statuses] = await Promise.all([
      currentManagers(this.employees, scope.company, guids),
      assignmentStatuses({ database: this.employees, company: scope.company, guids }),
    ]);
    return {
      items: rows.map((row) => ({
        ...withoutHrdotnetId(row),
        performanceManager: (row.guid && managers.get(row.guid)) || null,
        assignmentStatus: (row.guid && statuses.get(row.guid)) || null,
      })),
      page,
      pageSize,
      pageCount: Math.ceil(total / pageSize),
      total,
    };
  }
}
