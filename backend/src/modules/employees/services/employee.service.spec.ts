import { Test, TestingModule } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { BadRequestException, ConflictException, ForbiddenException, HttpException, NotFoundException } from "@nestjs/common";
import { FindOperator, ILike, QueryFailedError, Repository } from "typeorm";
import { vi } from "vitest";
import * as bcrypt from "bcryptjs";

const fsMock = vi.hoisted(() => ({
  mkdir: vi.fn(async () => undefined),
  writeFile: vi.fn(async () => undefined),
  unlink: vi.fn(async () => undefined),
}));
vi.mock("node:fs/promises", () => fsMock);
import { EMPLOYEE_UPLOADS_DIR, EmployeeService } from "./employee.service.js";
import { EmployeeDomain } from "../entities/employee-domain.entity.js";
import { CreateEmployeeDto } from "../dtos/create-employee.dto.js";
import { UpdateEmployeeDto } from "../dtos/update-employee.dto.js";
import { EmployeeStatus } from "../types/employee-status.enum.js";
import { User } from "../../auth/entities/user.entity.js";
import { UserRole } from "../../auth/entities/user-role.entity.js";
import { AuditEvent } from "../../../common/entities/audit-event.entity.js";

/** An HR administrator of Example Company. */
const SCOPE = { company: "Example Company" };

/** A 1x1 PNG as the form sends it. */
const PNG_PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** The error TypeORM throws when PostgreSQL rejects a duplicate key. */
function uniqueViolation(constraint: string) {
  return new QueryFailedError("INSERT", [], Object.assign(new Error("duplicate key"), { code: "23505", constraint }));
}

/** The field and message the web shows under an input, from an HttpException body. */
function fieldErrorOf(error: unknown) {
  const body = (error as HttpException).getResponse() as { details?: { field: string; message: string }[] };
  return body.details?.[0];
}

describe("EmployeeService", () => {
  let service: EmployeeService;
  let repository: Repository<EmployeeDomain>;
  const users = { findOne: vi.fn(), update: vi.fn(), exists: vi.fn(async (_options: { where: Record<string, unknown> }) => false) };
  const userRoles = { findOne: vi.fn() };
  /** pms.users inside a transaction. */
  const accounts = {
    exists: vi.fn(async (_options: { where: Record<string, unknown> }) => false),
    insert: vi.fn(),
    update: vi.fn(),
  };

  /** The next id query: the highest id plus one. */
  const nextId = { select: vi.fn().mockReturnThis(), getRawOne: vi.fn() };
  /** The transaction of create: the employee repository plus the queries of a manager assignment. */
  const createTransaction = {
    query: vi.fn(),
    count: vi.fn(),
    findOne: vi.fn(),
    getRepository: vi.fn(),
    create: vi.fn((_entity: unknown, data: Record<string, unknown>) => data),
    save: vi.fn(),
  };
  const mockRepo = () => {
    const repo = {
      create: vi.fn(),
      save: vi.fn(),
      insert: vi.fn(),
      exists: vi.fn(async () => false),
      createQueryBuilder: vi.fn(() => nextId),
      findOne: vi.fn(),
      findAndCount: vi.fn(),
      query: vi.fn(async () => []),
      manager: { transaction: vi.fn() },
    };
    createTransaction.getRepository.mockImplementation((entity: unknown) => (entity === User ? accounts : repo));
    repo.manager.transaction.mockImplementation(async (work: (manager: unknown) => unknown) => work(createTransaction));
    return repo;
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmployeeService,
        {
          provide: getRepositoryToken(EmployeeDomain),
          useFactory: mockRepo,
        },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(UserRole), useValue: userRoles },
      ],
    }).compile();

    service = module.get<EmployeeService>(EmployeeService);
    repository = module.get<Repository<EmployeeDomain>>(getRepositoryToken(EmployeeDomain));
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });

  describe("create", () => {
    const MANAGER = "11111111-1111-4111-8111-111111111111";
    const TODAY = "2026-12-02";

    beforeEach(() => {
      nextId.getRawOne.mockResolvedValue({ next: "101" });
      createTransaction.query.mockImplementation(async (sql: string) => (sql.includes("CURRENT_DATE") ? [{ today: TODAY }] : []));
      createTransaction.count.mockResolvedValue(1);
      createTransaction.findOne.mockResolvedValue({ guid: MANAGER });
      userRoles.findOne.mockResolvedValue({ id: "3", code: "USER" });
      accounts.exists.mockResolvedValue(false);
    });

    const directory = {
      company: "Example Company",
      department: "Finance",
      position: "Analyst",
      branch: "Main",
      employmentStatus: "regular",
    } as const;
    const dto: CreateEmployeeDto = {
      hrdotnetId: undefined,
      email: "juan@example.com",
      employeeCode: "EMP-001",
      firstName: "Juan",
      lastName: "Dela Cruz",
      ...directory,
      status: EmployeeStatus.ACTIVE,
      managerId: MANAGER,
      userType: "USER",
    };

    it("should create and return an employee with a generated id and guid", async () => {
      const savedEntity: Partial<EmployeeDomain> = {
        guid: "aaaa-bbbb-cccc-dddd-eeee",
        hrdotnetId: null,
        email: dto.email,
        employeeCode: dto.employeeCode,
        firstName: dto.firstName,
        lastName: dto.lastName,
        ...directory,
        status: dto.status,
      };

      vi.spyOn(repository, "create").mockReturnValue(savedEntity as EmployeeDomain);

      const result = await service.create(dto, SCOPE);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          hrdotnetId: null,
          email: dto.email,
          employeeCode: dto.employeeCode,
          firstName: dto.firstName,
          lastName: dto.lastName,
          ...directory,
          division: null,
          status: dto.status,
          guid: expect.any(String),
        }),
      );
      expect(repository.create).toHaveBeenCalledWith(expect.not.objectContaining({ userRoleId: expect.anything() }));
      expect(repository.insert).toHaveBeenCalledWith(savedEntity);
      expect(repository.save).not.toHaveBeenCalled();
      expect(result).toBe(savedEntity);
      expect(result.id).toBe("101");
    });

    it("should default status to active when omitted", async () => {
      const dtoNoStatus: CreateEmployeeDto = {
        email: "juan@example.com",
        employeeCode: "EMP-002",
        firstName: "Juan",
        lastName: "Dela Cruz",
        ...directory,
        managerId: MANAGER,
        userType: "USER",
      };

      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);

      await service.create(dtoNoStatus, SCOPE);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ status: EmployeeStatus.ACTIVE }),
      );
    });
    it("saves the demographic columns it is given and null for the rest", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);

      await service.create({ ...dto, middleName: "Reyes", gender: "female", birthDate: "1995-04-12", bloodType: "O+" }, SCOPE);

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          middleName: "Reyes",
          gender: "female",
          birthDate: "1995-04-12",
          bloodType: "O+",
          suffix: null,
          mobileNumber: null,
          placeOfBirth: null,
          maritalStatus: null,
          nationality: null,
          religion: null,
          photoUrl: null,
        }),
      );
    });

    it("starts at 1 when there are no employees yet", async () => {
      nextId.getRawOne.mockResolvedValue({ next: 1 });
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);

      const result = await service.create(dto, SCOPE);

      expect(nextId.select).toHaveBeenCalledWith("COALESCE(MAX(employee.id), 0) + 1", "next");
      expect(result.id).toBe("1");
    });

    it("takes the next id when another create took this one first", async () => {
      nextId.getRawOne.mockResolvedValueOnce({ next: "101" }).mockResolvedValueOnce({ next: "102" });
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.spyOn(repository, "insert")
        .mockRejectedValueOnce(uniqueViolation("employees_pkey"))
        .mockResolvedValueOnce({} as never);

      const result = await service.create(dto, SCOPE);

      expect(repository.insert).toHaveBeenCalledTimes(2);
      expect(result.id).toBe("102");
    });

    it("reports every wrong field of a create in one 400", async () => {
      vi.spyOn(repository, "exists").mockResolvedValue(true);
      createTransaction.findOne.mockResolvedValue(null);

      const error = await service
        .create({ ...dto, company: "Other Company", photo: "data:image/png;base64,AAAA", managerEffectiveDate: "2026-12-01" }, SCOPE)
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toEqual({
        message: "The request contains invalid fields.",
        details: [
          { field: "company", code: "FORBIDDEN", message: "You can only create employees in your own company" },
          { field: "photo", code: "INVALID", message: "photo must be a base64 JPEG, PNG, or WebP image" },
          { field: "employeeCode", code: "DUPLICATE", message: "Employee code already exists" },
          { field: "email", code: "DUPLICATE", message: "Email already exists" },
          { field: "managerEffectiveDate", code: "INVALID", message: "Effective date cannot be before today" },
          { field: "managerId", code: "INVALID", message: "Choose an active employee in your company" },
        ],
      });
      expect(repository.insert).not.toHaveBeenCalled();
      expect(fsMock.writeFile).not.toHaveBeenCalled();
    });

    it("refuses an employee code already taken in the company, ignoring case and spaces", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.mocked(repository.exists).mockImplementation(async (options) => "employeeCode" in (options?.where ?? {}));

      const error = await service.create({ ...dto, employeeCode: " emp-001 ", photo: PNG_PHOTO }, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        message: "The request contains invalid fields.",
        details: [{ field: "employeeCode", code: "DUPLICATE", message: "Employee code already exists" }],
      });
      const [{ where }] = vi.mocked(repository.exists).mock.calls[0] as [{ where: Record<string, unknown> }];
      expect(where.company).toBe(SCOPE.company);
      expect(where.employeeCode).toMatchObject({
        _type: "raw",
        _objectLiteralParameters: { code: " emp-001 " },
      });
      expect(repository.insert).not.toHaveBeenCalled();
      // Refused before anything is written, so no photo lands in uploads.
      expect(fsMock.writeFile).not.toHaveBeenCalled();
    });

    it("refuses an email already taken in the company, ignoring case and spaces", async () => {
      vi.mocked(repository.exists).mockImplementation(async (options) => "email" in (options?.where ?? {}));

      const error = await service.create({ ...dto, email: " Juan@Example.com " }, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        details: [{ field: "email", code: "DUPLICATE", message: "Email already exists" }],
      });
      const [{ where }] = vi.mocked(repository.exists).mock.calls[1] as [{ where: Record<string, unknown> }];
      expect(where.company).toBe(SCOPE.company);
      expect(where.email).toMatchObject({ _type: "raw", _objectLiteralParameters: { email: " Juan@Example.com " } });
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it("checks the code and email, then saves an employee no one shares them with", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);

      await service.create(dto, SCOPE);

      expect(repository.exists).toHaveBeenCalledTimes(2);
      expect(repository.insert).toHaveBeenCalled();
    });

    it("gives up with a 409 after 3 taken ids", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.spyOn(repository, "insert").mockRejectedValue(uniqueViolation("employees_pkey"));

      const error = await service.create(dto, SCOPE).catch((e: unknown) => e);

      expect(repository.insert).toHaveBeenCalledTimes(3);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).message).toBe("Employee id already exists");
    });

    it("throws ConflictException on a duplicate company, code and email", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.spyOn(repository, "insert").mockRejectedValue(uniqueViolation("employees_company_code_email_key"));

      const error = await service.create(dto, SCOPE).catch((e: unknown) => e);

      expect(repository.insert).toHaveBeenCalledTimes(1);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).message).toBe("An employee with this company, code and email already exists");
      expect(fieldErrorOf(error)?.field).toBe("email");
    });

    it("saves the photo under uploads/employees and keeps its path in photoUrl", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);

      const result = await service.create({ ...dto, photo: PNG_PHOTO }, SCOPE);

      expect(EMPLOYEE_UPLOADS_DIR.replaceAll("\\", "/")).toMatch(/\/backend\/uploads\/employees\/$/);
      expect(fsMock.mkdir).toHaveBeenCalledWith(EMPLOYEE_UPLOADS_DIR, { recursive: true });
      const [path, bytes] = fsMock.writeFile.mock.calls[0] as unknown as [string, Buffer];
      expect(path.startsWith(EMPLOYEE_UPLOADS_DIR)).toBe(true);
      expect(path.endsWith(".png")).toBe(true);
      expect(bytes.subarray(0, 4).toString("hex")).toBe("89504e47");
      expect(result.photoUrl).toMatch(new RegExp(`^/uploads/employees/${result.guid}-[0-9a-f-]+\\.png$`));
    });

    it("refuses a photo whose bytes are not the image type it claims", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      const fake = `data:image/png;base64,${Buffer.from("not really a png").toString("base64")}`;

      const error = await service.create({ ...dto, photo: fake }, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(fieldErrorOf(error)).toEqual({ field: "photo", code: "INVALID", message: "photo must be a base64 JPEG, PNG, or WebP image" });
      expect(fsMock.writeFile).not.toHaveBeenCalled();
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it("removes the saved photo when the create fails", async () => {
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.spyOn(repository, "insert").mockRejectedValue(uniqueViolation("employees_company_code_email_key"));

      await expect(service.create({ ...dto, photo: PNG_PHOTO }, SCOPE)).rejects.toBeInstanceOf(ConflictException);
      const [written] = fsMock.writeFile.mock.calls[0] as unknown as [string];
      expect(fsMock.unlink).toHaveBeenCalledWith(written);
    });

    describe("with a manager", () => {
      const assignmentInsert = () =>
        createTransaction.query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pms.manager_assignments"));

      beforeEach(() => {
        vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      });

      it("assigns the manager from today in the same transaction as the employee", async () => {
        const result = await service.create({ ...dto, managerId: MANAGER }, SCOPE);

        expect(repository.manager.transaction).toHaveBeenCalledTimes(1);
        expect(repository.insert).toHaveBeenCalledWith(expect.not.objectContaining({ managerId: MANAGER }));
        const [, parameters] = assignmentInsert() ?? [];
        expect(parameters).toEqual([[expect.any(String)], [result.guid], MANAGER, SCOPE.company, TODAY, "applied", [null]]);
      });

      it("fails the whole create when the manager is not an active employee of the company", async () => {
        createTransaction.findOne.mockResolvedValue(null);

        const error = await service.create({ ...dto, managerId: MANAGER, photo: PNG_PHOTO }, SCOPE).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(BadRequestException);
        expect(fieldErrorOf(error)).toMatchObject({ field: "managerId", message: "Choose an active employee in your company" });
        expect(assignmentInsert()).toBeUndefined();
        expect(fsMock.writeFile).not.toHaveBeenCalled();
      });

      it("keeps an assignment with a later effective date pending", async () => {
        const result = await service.create({ ...dto, managerId: MANAGER, managerEffectiveDate: "2026-12-15" }, SCOPE);

        const [, parameters] = assignmentInsert() ?? [];
        expect(parameters).toEqual([[expect.any(String)], [result.guid], MANAGER, SCOPE.company, "2026-12-15", "pending", [null]]);
      });

      it("refuses an effective date before today", async () => {
        const error = await service.create({ ...dto, managerId: MANAGER, managerEffectiveDate: "2026-12-01" }, SCOPE).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(BadRequestException);
        // Named as the create form names it, so it shows under Assignment effective date.
        expect(fieldErrorOf(error)).toMatchObject({ field: "managerEffectiveDate", message: "Effective date cannot be before today" });
        expect(assignmentInsert()).toBeUndefined();
      });
    });

    describe("user type (Lester, 2026-12-07)", () => {
      beforeEach(() => {
        vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      });

      it("keeps the picked user type on a pms.users row that cannot sign in", async () => {
        userRoles.findOne.mockResolvedValue({ id: "2", code: "MANAGER" });

        const result = await service.create({ ...dto, userType: "MANAGER" }, SCOPE);

        expect(userRoles.findOne).toHaveBeenCalledWith({ where: { code: "MANAGER" } });
        expect(repository.create).toHaveBeenCalledWith(expect.not.objectContaining({ userType: expect.anything() }));
        expect(accounts.insert).toHaveBeenCalledWith({
          employeeId: "101",
          userRoleId: "2",
          email: dto.email,
          username: result.guid,
          passwordHash: "!",
        });
        // Login compares with bcrypt, which matches no password against a hash that is not one.
        await expect(bcrypt.compare("any password", "!")).resolves.toBe(false);
      });

      it("refuses an email another account already uses, in any company", async () => {
        accounts.exists.mockResolvedValue(true);

        const error = await service.create(dto, SCOPE).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(BadRequestException);
        expect(fieldErrorOf(error)).toMatchObject({ field: "email", message: "Email is already used by an account" });
        const [{ where }] = accounts.exists.mock.calls[0];
        expect(where).not.toHaveProperty("company");
        expect(repository.insert).not.toHaveBeenCalled();
        expect(accounts.insert).not.toHaveBeenCalled();
      });

      it("refuses a user type that is not in pms.user_role", async () => {
        userRoles.findOne.mockResolvedValue(null);

        const error = await service.create(dto, SCOPE).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(BadRequestException);
        expect(fieldErrorOf(error)).toMatchObject({ field: "userType", message: "userType is not a role in pms.user_role" });
        expect(accounts.insert).not.toHaveBeenCalled();
      });
    });

    it("rethrows a database error that is not a duplicate key", async () => {
      const failure = new QueryFailedError("INSERT", [], Object.assign(new Error("boom"), { code: "23514" }));
      vi.spyOn(repository, "create").mockImplementation((input) => input as EmployeeDomain);
      vi.spyOn(repository, "insert").mockRejectedValue(failure);

      await expect(service.create(dto, SCOPE)).rejects.toBe(failure);
    });
  });

  describe("userTypeOf", () => {
    it("is the role code of the employee's account", async () => {
      users.findOne.mockResolvedValueOnce({ id: "9", employeeId: "21", userRoleId: "1" });
      userRoles.findOne.mockResolvedValueOnce({ id: "1", code: "ADMIN" });

      await expect(service.userTypeOf("21")).resolves.toBe("ADMIN");
      expect(userRoles.findOne).toHaveBeenCalledWith({ where: { id: "1" } });
    });

    it("is null without an account", async () => {
      users.findOne.mockResolvedValueOnce(null);

      await expect(service.userTypeOf("21")).resolves.toBeNull();
    });
  });

  describe("findById", () => {
    it("should return the employee when found", async () => {
      const guid = "aaaa-bbbb-cccc-dddd-eeee";
      const entity: Partial<EmployeeDomain> = { guid, employeeCode: "EMP-001" };

      vi.spyOn(repository, "findOne").mockResolvedValue(entity as EmployeeDomain);

      const result = await service.findById(guid, SCOPE);

      expect(repository.findOne).toHaveBeenCalledWith({ where: { company: SCOPE.company, guid } });
      expect(result).toBe(entity);
    });

    it("should throw NotFoundException when not found", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      await expect(service.findById("aaaa-bbbb-cccc-dddd-eeee", SCOPE)).rejects.toThrow(NotFoundException);
    });
  });

  describe("update", () => {
    const guid = "aaaa-bbbb-cccc-dddd-eeee";

    it("should update only provided fields", async () => {
      const existing: Partial<EmployeeDomain> = {
        guid,
        email: "old@example.com",
        firstName: "Old",
        lastName: "Last",
        status: EmployeeStatus.ACTIVE,
      };
      const dto: UpdateEmployeeDto = {
        email: "new@example.com",
        status: EmployeeStatus.INACTIVE,
      };

      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);

      const result = await service.update(guid, dto, SCOPE);

      expect(result).toBe(existing);
      expect((result as Partial<EmployeeDomain>).email).toBe("new@example.com");
      expect((result as Partial<EmployeeDomain>).status).toBe("inactive");
      expect((result as Partial<EmployeeDomain>).firstName).toBe("Old");
    });

    it("replaces the photo and removes the old file", async () => {
      const existing: Partial<EmployeeDomain> = { guid, photoUrl: "/uploads/employees/old.png" };
      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);

      const result = await service.update(guid, { photo: PNG_PHOTO }, SCOPE);

      expect(result.photoUrl).toMatch(/^\/uploads\/employees\/aaaa-bbbb-cccc-dddd-eeee-.+\.png$/);
      expect(fsMock.unlink).toHaveBeenCalledWith(expect.stringMatching(/uploads[\\/]employees[\\/]old\.png$/));
    });

    it("changes the role of the employee's account", async () => {
      const existing: Partial<EmployeeDomain> = { id: "21", guid };
      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);
      users.findOne.mockResolvedValueOnce({ id: "9", employeeId: "21", userRoleId: "3" });
      userRoles.findOne.mockResolvedValueOnce({ id: "2", code: "MANAGER" });

      await service.update(guid, { userType: "MANAGER" }, SCOPE);

      expect(users.findOne).toHaveBeenCalledWith({ where: { employeeId: "21" } });
      expect(accounts.update).toHaveBeenCalledWith({ id: "9" }, { userRoleId: "2" });
      expect(existing).not.toHaveProperty("userType");
    });

    it("answers 400 when an employee without an account gets a user type", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue({ id: "21", guid } as EmployeeDomain);
      users.findOne.mockResolvedValueOnce(null);

      const error = await service.update(guid, { userType: "MANAGER" }, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(fieldErrorOf(error)?.field).toBe("userType");
      expect(repository.save).not.toHaveBeenCalled();
      expect(users.update).not.toHaveBeenCalled();
    });

    it("keeps the photo when no new one is sent", async () => {
      const existing: Partial<EmployeeDomain> = { guid, photoUrl: "/uploads/employees/old.png" };
      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);

      const result = await service.update(guid, { religion: "Catholic" }, SCOPE);

      expect(result.photoUrl).toBe("/uploads/employees/old.png");
      expect(fsMock.writeFile).not.toHaveBeenCalled();
      expect(fsMock.unlink).not.toHaveBeenCalled();
    });

    it("applies new demographic values and clears a column sent as null", async () => {
      const existing: Partial<EmployeeDomain> = { guid, middleName: "Old", gender: "male", religion: "Catholic" };
      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);

      const result = await service.update(guid, { middleName: null, gender: "female", birthDate: "1990-01-31" }, SCOPE);

      expect(result).toMatchObject({ middleName: null, gender: "female", birthDate: "1990-01-31", religion: "Catholic" });
    });

    it("leaves a column untouched when the dto holds it as undefined", async () => {
      const existing: Partial<EmployeeDomain> = { guid, firstName: "Old" };
      vi.spyOn(repository, "findOne").mockResolvedValue(existing as EmployeeDomain);
      vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);

      const result = await service.update(guid, { firstName: undefined, lastName: "New" }, SCOPE);

      expect(result).toMatchObject({ firstName: "Old", lastName: "New" });
    });

    it("throws ConflictException when the new email collides with another employee", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue({ guid } as EmployeeDomain);
      vi.spyOn(repository, "save").mockRejectedValue(uniqueViolation("employees_company_code_email_key"));

      await expect(service.update(guid, { email: "taken@example.com" }, SCOPE)).rejects.toThrow(ConflictException);
    });

    it("refuses an email another employee of the company has, ignoring case and spaces", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue({ guid, company: SCOPE.company } as EmployeeDomain);
      vi.mocked(repository.exists).mockResolvedValue(true);

      const error = await service.update(guid, { email: " Taken@Example.com " }, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect(fieldErrorOf(error)).toEqual({ field: "email", code: "DUPLICATE", message: "Email already exists" });
      const [{ where }] = vi.mocked(repository.exists).mock.calls[0] as [{ where: Record<string, unknown> }];
      expect(where.company).toBe(SCOPE.company);
      expect(where.guid).toMatchObject({ _type: "not", _value: guid });
      expect(where.email).toMatchObject({ _type: "raw", _objectLiteralParameters: { email: " Taken@Example.com " } });
      expect(repository.save).not.toHaveBeenCalled();
    });

    describe("the login email follows the employee email", () => {
      const ADMIN_GUID = "22222222-2222-4222-8222-222222222222";
      const ADMIN = { ...SCOPE, actorGuid: ADMIN_GUID };
      const account = { id: "9", employeeId: "21", userRoleId: "3", email: "old@example.com", passwordHash: "stored-hash" };

      beforeEach(() => {
        vi.spyOn(repository, "findOne").mockResolvedValue({
          id: "21",
          guid,
          company: SCOPE.company,
          email: "old@example.com",
        } as EmployeeDomain);
        vi.mocked(repository.exists).mockResolvedValue(false);
        vi.spyOn(repository, "save").mockImplementation(async (e) => e as unknown as EmployeeDomain);
        users.findOne.mockResolvedValue(account);
        users.exists.mockResolvedValue(false);
        accounts.update.mockResolvedValue(undefined);
      });

      afterEach(() => {
        users.findOne.mockReset();
      });

      it.each([
        ["that signs in", "stored-hash"],
        ["that never signs in", "!"],
      ])("changes both in one transaction for an account %s, and records who did it", async (_kind, passwordHash) => {
        users.findOne.mockResolvedValue({ ...account, passwordHash });

        await service.update(guid, { email: "new@example.com" }, ADMIN);

        expect(repository.manager.transaction).toHaveBeenCalledTimes(1);
        expect(accounts.update).toHaveBeenCalledWith({ id: "9" }, { email: "new@example.com" });
        expect(createTransaction.create).toHaveBeenCalledWith(AuditEvent, {
          eventId: expect.any(String),
          reason: null,
          idempotencyKey: null,
          entityType: "user_account",
          entityId: guid,
          action: "login_email_changed",
          actorId: ADMIN_GUID,
          beforeJson: { email: "old@example.com" },
          afterJson: { email: "new@example.com" },
        });
        expect(createTransaction.save).toHaveBeenCalled();
      });

      it.each([
        ["is not sent", { firstName: "New" }],
        ["is sent unchanged", { firstName: "New", email: "old@example.com" }],
      ])("leaves the account alone when the email %s", async (_case, dto) => {
        await service.update(guid, dto, ADMIN);

        expect(users.findOne).not.toHaveBeenCalled();
        expect(accounts.update).not.toHaveBeenCalled();
        expect(createTransaction.create).not.toHaveBeenCalled();
      });

      it("refuses an address another account has, before anything is written", async () => {
        users.exists.mockResolvedValue(true);

        const error = await service
          .update(guid, { email: "Taken@Example.com", photo: PNG_PHOTO }, ADMIN)
          .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ConflictException);
        expect(fieldErrorOf(error)).toEqual({ field: "email", code: "DUPLICATE", message: "Email is already used by an account" });
        const [{ where }] = users.exists.mock.calls[0] as [{ where: Record<string, unknown> }];
        expect(where.id).toMatchObject({ _type: "not", _value: "9" });
        expect(where.email).toMatchObject({ _type: "raw", _objectLiteralParameters: { email: "Taken@Example.com" } });
        expect(repository.save).not.toHaveBeenCalled();
        expect(accounts.update).not.toHaveBeenCalled();
        expect(fsMock.writeFile).not.toHaveBeenCalled();
      });

      it("answers the same field error when another account takes the address at the same time", async () => {
        accounts.update.mockRejectedValue(uniqueViolation("users_email_key"));

        const error = await service.update(guid, { email: "new@example.com" }, ADMIN).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(ConflictException);
        expect(fieldErrorOf(error)).toEqual({ field: "email", code: "DUPLICATE", message: "Email is already used by an account" });
      });

      it("records nothing when the login already has the new address", async () => {
        users.findOne.mockResolvedValue({ ...account, email: "new@example.com" });

        await service.update(guid, { email: "new@example.com" }, ADMIN);

        expect(accounts.update).not.toHaveBeenCalled();
        expect(createTransaction.create).not.toHaveBeenCalled();
      });

      it("changes only the employee when there is no account", async () => {
        users.findOne.mockResolvedValue(null);

        await expect(service.update(guid, { email: "new@example.com" }, ADMIN)).resolves.toMatchObject({
          email: "new@example.com",
        });
        expect(accounts.update).not.toHaveBeenCalled();
        expect(createTransaction.create).not.toHaveBeenCalled();
      });
    });

    it("should throw NotFoundException when guid does not exist", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      await expect(
        service.update("aaaa-bbbb-cccc-dddd-eeee", { email: "new@example.com" }, SCOPE),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("findByUser", () => {
    it("should return the employee row linked to the user", async () => {
      const user: Partial<User> = { id: "9", employeeId: "5" };
      const entity: Partial<EmployeeDomain> = { id: "5", email: "juan@example.com" };

      vi.spyOn(repository, "findOne").mockResolvedValue(entity as EmployeeDomain);

      const result = await service.findByUser(user as User);

      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: "5" } });
      expect(result).toBe(entity);
    });

    it("should return null when no employee is linked", async () => {
      const user: Partial<User> = { id: "9", employeeId: "5" };

      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      const result = await service.findByUser(user as User);

      expect(result).toBeNull();
    });
  });

  describe("findAll", () => {
    it("returns a page, newest first, with the total count and the public employee fields", async () => {
      const row: EmployeeDomain = {
        id: "1",
        guid: "aaaa-bbbb-cccc-dddd-eeee",
        employeeCode: "EMP-001",
        email: "juan@example.com",
        firstName: "Juan",
        lastName: "Dela Cruz",
        hrdotnetId: "789",
        company: "Example Company",
        position: null,
        division: null,
        department: "Finance",
        branch: "Main",
        employmentStatus: "regular",
        status: EmployeeStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date(),
        middleName: null,
        suffix: null,
        mobileNumber: null,
        gender: null,
        birthDate: null,
        placeOfBirth: null,
        maritalStatus: null,
        nationality: null,
        religion: null,
        bloodType: null,
        photoUrl: null,
      };

      vi.spyOn(repository, "findAndCount").mockResolvedValue([[row], 41]);

      const result = await service.findAll({ page: 3, pageSize: 20 }, SCOPE);

      expect(repository.findAndCount).toHaveBeenCalledWith({
        where: [{ company: "Example Company" }],
        order: { createdAt: "DESC", id: "DESC" },
        skip: 40,
        take: 20,
      });
      expect(result).toEqual({
        items: [
          expect.objectContaining({
            id: "1",
            guid: row.guid,
            employeeCode: row.employeeCode,
            email: row.email,
            firstName: row.firstName,
            lastName: row.lastName,
            company: row.company,
            department: row.department,
            branch: row.branch,
            employmentStatus: row.employmentStatus,
            status: row.status,
          }),
        ],
        page: 3,
        pageSize: 20,
        pageCount: 3,
        total: 41,
      });
      expect(result.items[0]).not.toHaveProperty("hrdotnetId");
    });

    it("filters by an exact position", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20, position: "Analyst" }, SCOPE);

      expect(repository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ where: [{ company: "Example Company", position: "Analyst" }] }),
      );
    });

    it("filters by department, employment status and status", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20, department: "Finance", employmentStatus: "regular", status: EmployeeStatus.ACTIVE }, SCOPE);

      expect(repository.findAndCount).toHaveBeenCalledWith({
        where: [{ company: "Example Company", department: "Finance", employmentStatus: "regular", status: "active" }],
        order: { createdAt: "DESC", id: "DESC" },
        skip: 0,
        take: 20,
      });
    });

    it("searches first name, last name, code and email, keeping the other filters on each", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 2, pageSize: 10, search: "50%_off", status: EmployeeStatus.INACTIVE }, SCOPE);

      const pattern = ILike("%50\\%\\_off%");
      expect(repository.findAndCount).toHaveBeenCalledWith({
        where: [
          { company: "Example Company", status: "inactive", firstName: pattern },
          { company: "Example Company", status: "inactive", lastName: pattern },
          { company: "Example Company", status: "inactive", employeeCode: pattern },
          { company: "Example Company", status: "inactive", email: pattern },
        ],
        order: { createdAt: "DESC", id: "DESC" },
        skip: 10,
        take: 10,
      });
    });

    it.each([
      { page: 1, total: 0, pageCount: 0 },
      { page: 3, total: 22, pageCount: 2 },
    ])("returns empty items on page $page with $total employees", async ({ page, total, pageCount }) => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], total]);

      await expect(service.findAll({ page, pageSize: 20 }, SCOPE)).resolves.toEqual({
        items: [],
        page,
        pageSize: 20,
        pageCount,
        total,
      });
    });
  });

  describe("performance manager", () => {
    const GUID = "22222222-2222-4222-8222-222222222222";
    const MANAGER = { guid: "11111111-1111-4111-8111-111111111111", name: "Angela Reyes" };

    it("adds the manager of the latest applied assignment to each listed employee, in one query", async () => {
      const row = { id: "1", guid: GUID, hrdotnetId: null } as EmployeeDomain;
      const other = { id: "2", guid: "33333333-3333-4333-8333-333333333333", hrdotnetId: null } as EmployeeDomain;
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[row, other], 2]);
      vi.mocked(repository.query).mockResolvedValue([{ employeeId: GUID, ...MANAGER }]);

      const result = await service.findAll({ page: 1, pageSize: 20 }, SCOPE);

      const [sql, parameters] = vi.mocked(repository.query).mock.calls.find(([text]) => String(text).includes("DISTINCT ON"))!;
      expect(sql).toContain("status = 'applied'");
      expect(parameters).toEqual([SCOPE.company, [GUID, other.guid]]);
      expect(result.items[0]).toMatchObject({ performanceManager: MANAGER });
      expect(result.items[1]).toMatchObject({ performanceManager: null });
    });

    it("skips the query when the page is empty", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20 }, SCOPE);

      expect(repository.query).not.toHaveBeenCalled();
    });

    it("is the current manager of one employee, or null without an applied assignment", async () => {
      vi.mocked(repository.query).mockResolvedValueOnce([{ employeeId: GUID, ...MANAGER }]).mockResolvedValueOnce([]);
      const employee = { guid: GUID, company: SCOPE.company } as EmployeeDomain;

      await expect(service.performanceManagerOf(employee)).resolves.toEqual(MANAGER);
      await expect(service.performanceManagerOf(employee)).resolves.toBeNull();
    });
  });

  describe("assignManager", () => {
    const MANAGER = "11111111-1111-4111-8111-111111111111";
    const MARIA = "22222222-2222-4222-8222-222222222222";
    const JAMES = "33333333-3333-4333-8333-333333333333";
    const TODAY = "2026-12-01";

    /** The queries inside the transaction, answered in order: today, projected lines, then current managers. */
    const transaction = { query: vi.fn(), count: vi.fn(), findOne: vi.fn() };

    beforeEach(() => {
      vi.mocked(repository.manager.transaction).mockImplementation((async (work: (manager: unknown) => unknown) =>
        work(transaction)) as never);
      transaction.count.mockResolvedValue(2);
      transaction.findOne.mockResolvedValue({ guid: MANAGER });
      transaction.query.mockImplementation(async (sql: string) => {
        if (sql.includes("CURRENT_DATE")) return [{ today: TODAY }];
        return [];
      });
    });

    const dto = (overrides: object = {}) => ({ employeeIds: [MARIA, JAMES], managerId: MANAGER, effectiveDate: TODAY, ...overrides });
    const insertOf = () => transaction.query.mock.calls.find(([sql]) => String(sql).includes("INSERT INTO pms.manager_assignments"));

    it("applies an assignment that starts today, keeping the previous manager, in one insert", async () => {
      transaction.query.mockImplementation(async (sql: string) => {
        if (sql.includes("CURRENT_DATE")) return [{ today: TODAY }];
        if (sql.includes("DISTINCT ON")) return [{ employeeId: MARIA, guid: JAMES, name: "James Santos" }];
        return [];
      });

      const result = await service.assignManager(dto(), SCOPE);

      expect(result).toEqual([
        expect.objectContaining({ employeeId: MARIA, managerId: MANAGER, effectiveDate: TODAY, status: "applied" }),
        expect.objectContaining({ employeeId: JAMES, managerId: MANAGER, effectiveDate: TODAY, status: "applied" }),
      ]);
      const [, parameters] = insertOf() ?? [];
      expect(parameters).toEqual([
        result.map((row) => row.assignmentId),
        [MARIA, JAMES],
        MANAGER,
        SCOPE.company,
        TODAY,
        "applied",
        [JAMES, null],
      ]);
    });

    it("keeps a future assignment pending, with no previous manager yet", async () => {
      const result = await service.assignManager(dto({ effectiveDate: "2026-12-15" }), SCOPE);

      expect(result.map((row) => row.status)).toEqual(["pending", "pending"]);
      const [, parameters] = insertOf() ?? [];
      expect(parameters).toEqual(expect.arrayContaining(["pending", [null, null]]));
    });

    it("refuses an employee as their own manager", async () => {
      const error = await service.assignManager(dto({ managerId: MARIA }), SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(fieldErrorOf(error)?.field).toBe("managerId");
      expect(repository.manager.transaction).not.toHaveBeenCalled();
    });

    it("refuses an effective date before today", async () => {
      const error = await service.assignManager(dto({ effectiveDate: "2026-11-30" }), SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(fieldErrorOf(error)).toMatchObject({ field: "effectiveDate", message: "Effective date cannot be before today" });
      expect(insertOf()).toBeUndefined();
    });

    it("answers 404 when an employee is not in the company of HR", async () => {
      transaction.count.mockResolvedValue(1);

      await expect(service.assignManager(dto(), SCOPE)).rejects.toThrow(NotFoundException);
      expect(transaction.count).toHaveBeenCalledWith(EmployeeDomain, {
        where: { company: SCOPE.company, guid: expect.any(FindOperator) },
      });
      expect(insertOf()).toBeUndefined();
    });

    it("refuses a manager who is not an active employee of the company", async () => {
      transaction.findOne.mockResolvedValue(null);

      await expect(service.assignManager(dto(), SCOPE)).rejects.toThrow(BadRequestException);
      expect(transaction.findOne).toHaveBeenCalledWith(EmployeeDomain, {
        where: { company: SCOPE.company, guid: MANAGER, status: EmployeeStatus.ACTIVE },
      });
      expect(insertOf()).toBeUndefined();
    });

    it("refuses a reporting loop: the new manager already reports to one of the employees", async () => {
      transaction.query.mockImplementation(async (sql: string) => {
        if (sql.includes("CURRENT_DATE")) return [{ today: TODAY }];
        // The manager already reports to James, so James cannot report to the manager.
        if (sql.includes("status = 'pending'")) return [{ employeeId: MANAGER, managerId: JAMES }];
        return [];
      });
      transaction.count.mockResolvedValue(1);

      const error = await service.assignManager(dto({ employeeIds: [JAMES] }), SCOPE).catch((e: unknown) => e);

      expect((error as BadRequestException).message).toBe("This assignment creates a reporting loop");
      expect(fieldErrorOf(error)?.field).toBe("managerId");
      expect(insertOf()).toBeUndefined();
    });

    it("projects pending assignments up to the effective date when it checks for loops", async () => {
      await service.assignManager(dto({ effectiveDate: "2026-12-15" }), SCOPE);

      const projected = transaction.query.mock.calls.find(([sql]) => String(sql).includes("status = 'pending'"));
      expect(projected?.[1]).toEqual([SCOPE.company, "2026-12-15"]);
    });
  });

  describe("accessScope", () => {
    const self = { id: "5", guid: "11111111-1111-4111-8111-111111111111", company: "Example Company" };

    function signedIn(roleCode: string | null) {
      users.findOne.mockResolvedValue({ id: "9", employeeId: "5", userRoleId: "7" });
      userRoles.findOne.mockResolvedValue(roleCode ? { id: "7", code: roleCode } : null);
      vi.spyOn(repository, "findOne").mockResolvedValue(self as EmployeeDomain);
    }

    it("gives an HR administrator the directory of their own company", async () => {
      signedIn("ADMIN");

      // The guid of the administrator goes into the audit of a login email change.
      await expect(service.accessScope("9")).resolves.toEqual({ company: "Example Company", actorGuid: self.guid });
      expect(users.findOne).toHaveBeenCalledWith({ where: { id: "9" } });
      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: "5" } });
    });

    it("gives a manager only their current team in their own company", async () => {
      signedIn("MANAGER");

      await expect(service.accessScope("9")).resolves.toEqual({ company: "Example Company", managerGuid: self.guid });
    });

    it.each([
      ["an employee (USER)", "USER"],
      ["an account with no recognized role", null],
    ])("refuses the directory to %s", async (_case, roleCode) => {
      signedIn(roleCode);

      await expect(service.accessScope("9")).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("refuses a deleted account", async () => {
      users.findOne.mockResolvedValue(null);

      await expect(service.accessScope("9")).rejects.toBeInstanceOf(ForbiddenException);
    });

    it("refuses an account with no employee record, since its company is unknown", async () => {
      signedIn("ADMIN");
      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      await expect(service.accessScope("9")).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe("assignment status", () => {
    const PENDING = "22222222-2222-4222-8222-222222222222";
    const APPLIED = "33333333-3333-4333-8333-333333333333";
    const NONE = "44444444-4444-4444-8444-444444444444";
    const TEAM = { company: "Example Company", managerGuid: "11111111-1111-4111-8111-111111111111" };

    /** The SQL of every raw condition inside one guid operator (an And holds several). */
    function rawSqlOf(operator: unknown): string[] {
      const found = operator as FindOperator<unknown>;
      if (found.type === "raw") return [(found.getSql as (alias: string) => string)("guid")];
      if (found.type === "and") return (found.value as unknown as unknown[]).flatMap(rawSqlOf);
      return [];
    }

    it("adds pending, applied or null to each listed employee from one grouped query", async () => {
      const rows = [PENDING, APPLIED, NONE].map((guid, index) => ({ id: String(index), guid, hrdotnetId: null }) as EmployeeDomain);
      vi.spyOn(repository, "findAndCount").mockResolvedValue([rows, 3]);
      vi.mocked(repository.query).mockImplementation(async (sql: string) =>
        sql.includes("bool_or") ? [{ employeeId: PENDING, isPending: true }, { employeeId: APPLIED, isPending: false }] : [],
      );

      const result = await service.findAll({ page: 1, pageSize: 20 }, SCOPE);

      const statusQueries = vi.mocked(repository.query).mock.calls.filter(([sql]) => String(sql).includes("bool_or"));
      expect(statusQueries).toHaveLength(1);
      const [[sql, parameters]] = statusQueries;
      // A pending row counts only while its effective date is still ahead: no scheduler applies a due one yet.
      expect(sql).toContain("effective_date > CURRENT_DATE");
      expect(sql).not.toContain("'blocked'");
      // A due pending row with no applied one is no assignment at all, the same as the applied filter says.
      expect(sql).toContain("status = 'applied' OR (status = 'pending' AND effective_date > CURRENT_DATE)");
      expect(parameters).toEqual([SCOPE.company, [PENDING, APPLIED, NONE]]);
      expect(result.items.map((item) => item.assignmentStatus)).toEqual(["pending", "applied", null]);
    });

    it.each(["pending", "applied"] as const)("keeps the team condition beside the %s filter in every search branch", async (assignmentStatus) => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20, search: "maria", assignmentStatus }, TEAM);

      const [{ where }] = vi.mocked(repository.findAndCount).mock.calls[0] as [{ where: { guid?: unknown }[] }];
      expect(where).toHaveLength(4);
      for (const item of where) {
        expect(item.guid).toBeInstanceOf(FindOperator);
        expect((item.guid as FindOperator<unknown>).type).toBe("and");
        const sql = rawSqlOf(item.guid);
        expect(sql).toHaveLength(2);
        expect(sql.some((text) => text.includes(":managerGuid"))).toBe(true);
        expect(sql.some((text) => text.includes("status = 'pending'") && text.includes("effective_date > CURRENT_DATE"))).toBe(true);
      }
    });

    it("filters an HR list by applied: an applied row and no pending one ahead", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20, assignmentStatus: "applied" }, SCOPE);

      const [{ where }] = vi.mocked(repository.findAndCount).mock.calls[0] as [{ where: { guid?: unknown }[] }];
      const [sql] = rawSqlOf(where[0].guid);
      expect(sql).toContain("status = 'applied'");
      expect(sql).toContain("NOT IN");
      expect(sql).toContain("effective_date > CURRENT_DATE");
      expect((where[0].guid as FindOperator<unknown>).objectLiteralParameters).toEqual({ company: SCOPE.company });
    });
  });

  describe("manager scope", () => {
    const TEAM = { company: "Example Company", managerGuid: "11111111-1111-4111-8111-111111111111" };

    function guidOperator(where: object) {
      const operator = (where as { guid?: unknown }).guid;
      expect(operator).toBeInstanceOf(FindOperator);
      return operator as FindOperator<string>;
    }

    it("lists only the employees whose latest applied assignment in the company names the manager", async () => {
      vi.spyOn(repository, "findAndCount").mockResolvedValue([[], 0]);

      await service.findAll({ page: 1, pageSize: 20, search: "maria" }, TEAM);

      const [{ where }] = vi.mocked(repository.findAndCount).mock.calls[0] as [{ where: object[] }];
      expect(where).toHaveLength(4);
      for (const item of where) {
        expect(item).toMatchObject({ company: "Example Company" });
        const operator = guidOperator(item);
        expect(operator.type).toBe("raw");
        expect(operator.objectLiteralParameters).toEqual({ company: TEAM.company, managerGuid: TEAM.managerGuid });
        const sql = (operator.getSql as (alias: string) => string)("guid");
        expect(sql).toContain("pms.manager_assignments");
        expect(sql).toContain("status = 'applied'");
        expect(sql).toContain(":managerGuid");
      }
    });

    it("opens a team member by guid and the team condition together", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue({ guid: "g" } as EmployeeDomain);

      await service.findById("22222222-2222-4222-8222-222222222222", TEAM);

      const [{ where }] = vi.mocked(repository.findOne).mock.calls[0] as [{ where: object }];
      expect(where).toMatchObject({ company: "Example Company" });
      expect(guidOperator(where).type).toBe("and");
    });

    it("answers 404 for an employee outside the team, without saying it exists", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      await expect(service.findById("22222222-2222-4222-8222-222222222222", TEAM)).rejects.toThrow(NotFoundException);
    });
  });

  describe("company scope", () => {
    it("refuses to create an employee in another company", async () => {
      const otherCompany: CreateEmployeeDto = {
        email: "a@example.com",
        employeeCode: "EMP-3",
        firstName: "A",
        lastName: "B",
        company: "Other Company",
        department: "Finance",
        position: "Analyst",
        branch: "Main",
        employmentStatus: "regular",
        managerId: "11111111-1111-4111-8111-111111111111",
        userType: "USER",
      };

      const error = await service.create(otherCompany, SCOPE).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(fieldErrorOf(error)).toEqual({
        field: "company",
        code: "FORBIDDEN",
        message: "You can only create employees in your own company",
      });
      expect(repository.insert).not.toHaveBeenCalled();
    });

    it("answers 404 when HR updates an employee of another company", async () => {
      vi.spyOn(repository, "findOne").mockResolvedValue(null);

      await expect(service.update("aaaa-bbbb-cccc-dddd-eeee", { email: "x@example.com" }, SCOPE)).rejects.toThrow(
        NotFoundException,
      );
      expect(repository.findOne).toHaveBeenCalledWith({
        where: { company: "Example Company", guid: "aaaa-bbbb-cccc-dddd-eeee" },
      });
      expect(repository.save).not.toHaveBeenCalled();
    });
  });
});
