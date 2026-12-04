import { notFound } from "next/navigation";

import { SavedToast } from "@/components/molecules/saved-toast";
import { getCurrentUser } from "@/features/auth/services/current-user";
import { EmployeeFileView } from "@/features/employee-files/components/employee-file-view";
import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { NoticeDialog } from "@/features/employee-files/components/notice-dialog";
import { cancelNotice, closeNotice, issueNotice } from "@/features/employee-files/services/file-actions";
import {
  getFileEmployees,
  getJournalEntries,
  getNotice,
  getNoticeHistory,
  getNotices,
} from "@/features/employee-files/services/file-reader";
import { employeeHref } from "@/features/employee-files/services/employee-names";
import { noticeRecordOf } from "@/features/employee-files/services/notice-record";
import { workspaceDay } from "@/utils/workspace-date";

export interface EmployeeFileContentProps {
  params: Promise<{ "employee-id": string }>;
  searchParams: Promise<{ notice?: string | string[]; saved?: string | string[] }>;
}

/** What the save before this page did, by its `?saved=` flag. */
const SAVED: Record<string, { title: string; description: string }> = {
  entry: { title: "Successfully Added!", description: "The journal entry has been successfully added." },
  draft: { title: "Successfully Saved!", description: "The notice has been successfully saved as a draft." },
  updated: { title: "Successfully Updated!", description: "The notice draft has been successfully updated." },
};

/**
 * The file of one employee: their journal entries and notices, and the notice that the address
 * names over them. HR also gets the buttons. The employee must be in the masterlist that the API
 * gives the account, so a manager reads only a team member.
 */
export async function EmployeeFileContent({ params, searchParams }: EmployeeFileContentProps) {
  const [{ "employee-id": employeeId }, { notice: noticeId, saved }] = await Promise.all([params, searchParams]);
  const [user, employees] = await Promise.all([getCurrentUser(), getFileEmployees()]);
  if (employees.kind !== "ok") return <FilesNotice kind={employees.kind} />;
  const person = employees.data.find((row) => row.employeeId === employeeId);
  if (!person) notFound();

  const [notices, entries] = await Promise.all([getNotices(employeeId), getJournalEntries(employeeId)]);
  if (notices.kind !== "ok") return <FilesNotice kind={notices.kind} />;
  if (entries.kind !== "ok") return <FilesNotice kind={entries.kind} />;
  const isAdmin = user?.role === "ADMIN";
  // HR never writes in their own file, and answers their own notice on its page.
  const isOwnFile = person.code === user?.employeeCode;
  const canAct = isAdmin && !isOwnFile;
  const today = workspaceDay(new Date());
  const flag = typeof saved === "string" && Object.hasOwn(SAVED, saved) ? saved : null;

  const read = typeof noticeId === "string" && !isOwnFile ? await getNotice(noticeId) : null;
  // A notice of another employee never shows over the facts of this one.
  const open = read?.kind === "ok" && read.data.employeeId === employeeId ? read.data : null;
  const history = open && isAdmin ? await getNoticeHistory(open.noticeId) : null;

  return (
    <>
      {flag && <SavedToast flag={flag} type="success" {...SAVED[flag]!} />}
      <EmployeeFileView
        person={person}
        entries={entries.data}
        notices={notices.data}
        canAdd={canAct}
        showsDrafts={isAdmin}
        isOwnFile={isOwnFile}
        today={today}
      />
      {open && (
        <NoticeDialog
          key={open.noticeId}
          notice={open}
          canAct={canAct}
          record={history?.kind === "ok" ? noticeRecordOf(open.issuedBy, history.data, employees.data) : null}
          today={today}
          editHref={`${employeeHref(employeeId)}/notices/${open.noticeId}/edit`}
          onIssue={issueNotice.bind(null, open.noticeId)}
          onClose={closeNotice.bind(null, open.noticeId)}
          onCancel={cancelNotice.bind(null, open.noticeId)}
        />
      )}
    </>
  );
}
