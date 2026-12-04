import { getCurrentUser } from "@/features/auth/services/current-user";
import { NoticeTable } from "@/features/employee-files/components/file-tables";
import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { FilesMasterlist } from "@/features/employee-files/components/files-masterlist";
import { getFileEmployees, getJournalEntries, getNotices } from "@/features/employee-files/services/file-reader";
import { masterlistRows } from "@/features/employee-files/services/masterlist";

/**
 * The body of 202 Files. An employee reads their own issued notices only; HR and managers get the
 * list of employees, and open a file from it. The API decides what each one reads.
 */
export async function FilesContent() {
  const user = await getCurrentUser();
  if (user?.role === "USER") {
    const notices = await getNotices();
    if (notices.kind !== "ok") return <FilesNotice kind={notices.kind} />;
    return (
      <section className="grid min-w-0 gap-4" aria-labelledby="my-notices">
        <h2 id="my-notices" className="text-pms-section-title">
          My Notices
        </h2>
        <NoticeTable caption="My notices to explain" rows={notices.data} />
      </section>
    );
  }

  const [employees, entries, notices] = await Promise.all([getFileEmployees(), getJournalEntries(), getNotices()]);
  if (employees.kind !== "ok") return <FilesNotice kind={employees.kind} />;
  if (entries.kind !== "ok") return <FilesNotice kind={entries.kind} />;
  if (notices.kind !== "ok") return <FilesNotice kind={notices.kind} />;
  return <FilesMasterlist rows={masterlistRows(employees.data, entries.data, notices.data)} />;
}
