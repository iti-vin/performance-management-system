/** Who reads a notice to explain. The notice service and the reports follow the same rules. */
import type { NteStatus } from '@pms/shared-types';
import type { NteNotice } from '../entities/nte-notice.entity.js';
import type { FileScope } from './file-scope.js';

/** What an employee or a manager may see: never a draft, never a cancelled notice (PRD 11.3). */
export const SUBJECT_STATUSES: readonly NteStatus[] = ['issued', 'responded', 'closed'];

/** HR reads every notice of the company, except a draft or a cancelled notice about themselves. */
export function isReadableByHr({ actorId }: Pick<FileScope, 'actorId'>, notice: NteNotice): boolean {
  return notice.employeeId !== actorId || SUBJECT_STATUSES.includes(notice.status);
}

/** The employee, or their current manager. */
export function isVisibleTo({ actorId, team }: Pick<FileScope, 'actorId' | 'team'>, notice: NteNotice): boolean {
  if (!SUBJECT_STATUSES.includes(notice.status)) return false;
  return notice.employeeId === actorId || team.has(notice.employeeId);
}
