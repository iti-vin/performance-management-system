import "server-only";

import type { CurrentUserDto, NteEmployeeSummaryDto } from "@pms/shared-types";
import { notFound } from "next/navigation";

import { getCurrentUser } from "@/features/auth/services/current-user";
import type { FilesNoticeKind } from "@/features/employee-files/components/files-notice";
import { getFileEmployees } from "@/features/employee-files/services/file-reader";

type HrTarget = { kind: "ok"; user: CurrentUserDto; person: NteEmployeeSummaryDto } | { kind: FilesNoticeKind };

/**
 * The employee whom HR writes about. Anyone but HR, HR in their own file, and an employee outside
 * the company get "not found". The API refuses the write too: this only keeps the form away.
 */
export async function getHrTarget(employeeId: string): Promise<HrTarget> {
  const [user, employees] = await Promise.all([getCurrentUser(), getFileEmployees()]);
  if (employees.kind !== "ok") return { kind: employees.kind };
  const person = employees.data.find((row) => row.employeeId === employeeId);
  if (user?.role !== "ADMIN" || !person || person.code === user.employeeCode) notFound();
  return { kind: "ok", user, person };
}
