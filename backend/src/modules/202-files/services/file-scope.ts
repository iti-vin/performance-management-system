import { ForbiddenException } from '@nestjs/common';
import { In, type Repository } from 'typeorm';
import type { User } from '../../auth/entities/user.entity.js';
import type { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import type { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import type { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';
import { currentTeamOf, dayOf } from '../../review-cycles/services/cycle-facts.js';
import { viewerOf, type Viewer } from '../../review-cycles/services/viewer.js';

/** What the 202 Files services read a caller through. */
export interface ScopeReaders {
  users: Repository<User>;
  employees: Repository<EmployeeDomain>;
  managers: Repository<ManagerAssignment>;
  companies: CompanyResolver;
}

/** Who asks, and the employees of their current team. HR has no team here: HR sees the company. */
export interface FileScope extends Viewer {
  team: ReadonlySet<string>;
}

export const HR_ONLY = 'Only HR can do this.';

export async function scopeOf(readers: ScopeReaders, userId: string): Promise<FileScope> {
  const viewer = await viewerOf(readers.users, readers.companies, userId);
  const team =
    viewer.isAdmin || viewer.actorId === null
      ? new Set<string>()
      : await currentTeamOf(readers, viewer.company, viewer.actorId, dayOf(new Date()));
  return { ...viewer, team };
}

/** The full names of employees of the company, by GUID, in one query. */
export async function employeeNamesOf(
  employees: Repository<EmployeeDomain>,
  company: string,
  guids: Iterable<string>,
): Promise<Map<string, string>> {
  const wanted = [...new Set(guids)];
  if (wanted.length === 0) return new Map();
  const people = await employees.find({ where: { company, guid: In(wanted) } });
  return new Map(people.flatMap((person) => (person.guid ? [[person.guid, `${person.firstName} ${person.lastName}`] as const] : [])));
}

/** The company and GUID of an HR account. An HR account with no employee record cannot sign a change. */
export async function hrActorOf(
  readers: Pick<ScopeReaders, 'users' | 'companies'>,
  userId: string,
): Promise<{ company: string; actorId: string }> {
  const viewer = await viewerOf(readers.users, readers.companies, userId);
  if (!viewer.isAdmin || viewer.actorId === null) throw new ForbiddenException(HR_ONLY);
  return { company: viewer.company, actorId: viewer.actorId };
}
