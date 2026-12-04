import type { NteEmployeeSummaryDto } from "@pms/shared-types";

export type MasterlistRow = NteEmployeeSummaryDto & {
  journalCount: number;
  /** The latest journal entry or notice change, as an ISO instant in UTC, or null for neither. */
  lastUpdated: string | null;
};

/** The rows of 202 Files: the employees with what their journal and notices add. */
export function masterlistRows(
  employees: readonly NteEmployeeSummaryDto[],
  entries: readonly { employeeId: string; createdAt: string }[],
  notices: readonly { employeeId: string; updatedAt: string }[],
): MasterlistRow[] {
  const counts = new Map<string, number>();
  const latest = new Map<string, number>();
  const note = (employeeId: string, instant: string) =>
    latest.set(employeeId, Math.max(latest.get(employeeId) ?? 0, Date.parse(instant)));

  for (const entry of entries) {
    counts.set(entry.employeeId, (counts.get(entry.employeeId) ?? 0) + 1);
    note(entry.employeeId, entry.createdAt);
  }
  for (const notice of notices) note(notice.employeeId, notice.updatedAt);

  return employees.map((person) => {
    const at = latest.get(person.employeeId);
    return {
      ...person,
      journalCount: counts.get(person.employeeId) ?? 0,
      lastUpdated: at === undefined ? null : new Date(at).toISOString(),
    };
  });
}
