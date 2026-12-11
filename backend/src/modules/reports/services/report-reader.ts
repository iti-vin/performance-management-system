/** Who reads a report, and the employees it may be about. */
import { ForbiddenException } from '@nestjs/common';
import { roleCodeSchema } from '@pms/shared-types';
import { In, type DataSource } from 'typeorm';
import { scopeOf, type FileScope } from '../../202-files/services/file-scope.js';
import { UserRole } from '../../auth/entities/user-role.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import type { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';

/** Only the columns a report writes: the rest of an employee record stays in the database. */
const PERSON_COLUMNS = {
  guid: true,
  firstName: true,
  lastName: true,
  employeeCode: true,
  department: true,
  position: true,
  status: true,
} as const;

/** HR reads the company. A manager reads the current team. Nobody else reads reports. */
export async function readerOf(db: DataSource, companies: CompanyResolver, userId: string): Promise<FileScope> {
  const users = db.getRepository(User);
  const scope = await scopeOf(
    { users, companies, employees: db.getRepository(EmployeeDomain), managers: db.getRepository(ManagerAssignment) },
    userId,
  );
  if (scope.isAdmin) return scope;
  const user = await users.findOne({ where: { id: userId } });
  const role = user && (await db.getRepository(UserRole).findOne({ where: { id: user.userRoleId } }));
  if (roleCodeSchema.safeParse(role?.code).data !== 'MANAGER') throw new ForbiddenException('Only HR and managers read reports.');
  return scope;
}

export async function subjectsOf(db: DataSource, scope: FileScope): Promise<Map<string, EmployeeDomain>> {
  if (!scope.isAdmin && scope.team.size === 0) return new Map();
  const where = scope.isAdmin ? { company: scope.company } : { company: scope.company, guid: In([...scope.team]) };
  const people = await db.getRepository(EmployeeDomain).find({ where, select: PERSON_COLUMNS });
  return new Map(people.flatMap((person) => (person.guid ? [[person.guid, person] as const] : [])));
}
