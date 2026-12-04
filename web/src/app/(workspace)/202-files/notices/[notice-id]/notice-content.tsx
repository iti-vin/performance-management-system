import type { CurrentUserDto, NteNoticeForSubjectDto } from "@pms/shared-types";
import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/features/auth/services/current-user";
import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { NoticeDetail } from "@/features/employee-files/components/notice-detail";
import { employeeHref } from "@/features/employee-files/services/employee-names";
import { recordNoticeRead, respondToNotice } from "@/features/employee-files/services/file-actions";
import { getFileEmployees, getNotice } from "@/features/employee-files/services/file-reader";

export interface NoticeContentProps {
  params: Promise<{ "notice-id": string }>;
}

/**
 * Whether the account reads this notice as its employee. HR reads every other notice, and a manager
 * those of the team, over the file of that employee. A notice about the account itself is read and
 * answered like any employee, HR included.
 */
async function isOwnNotice(user: CurrentUserDto | null, notice: NteNoticeForSubjectDto): Promise<boolean> {
  if (user?.role !== "ADMIN" && user?.role !== "MANAGER") return true;
  const listed = await getFileEmployees();
  const subject = listed.kind === "ok" ? listed.data.find((row) => row.employeeId === notice.employeeId) : undefined;
  if (user.role === "ADMIN") return subject !== undefined && subject.code === user.employeeCode;
  return !subject;
}

export async function NoticeContent({ params }: NoticeContentProps) {
  const { "notice-id": noticeId } = await params;
  const [user, result] = await Promise.all([getCurrentUser(), getNotice(noticeId)]);
  if (result.kind === "not_found") notFound();
  if (result.kind !== "ok") return <FilesNotice kind={result.kind} />;

  const notice = result.data;
  if (!(await isOwnNotice(user, notice))) redirect(`${employeeHref(notice.employeeId)}?tab=nte&notice=${noticeId}`);

  return <NoticeDetail notice={notice} onRespond={respondToNotice.bind(null, noticeId)} onRead={recordNoticeRead.bind(null, noticeId)} />;
}
