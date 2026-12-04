import { notFound, redirect } from "next/navigation";

import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { NoticeDraftForm } from "@/features/employee-files/components/notice-draft-form";
import { employeeHref } from "@/features/employee-files/services/employee-names";
import { updateNoticeDraft } from "@/features/employee-files/services/file-actions";
import { getNotice } from "@/features/employee-files/services/file-reader";
import { getHrTarget } from "@/features/employee-files/services/hr-target";
import { workspaceDay } from "@/utils/workspace-date";

export interface EditNoticeContentProps {
  params: Promise<{ "employee-id": string; "notice-id": string }>;
}

/** Only a draft can be edited: a notice that moved on shows in its view instead. */
export async function EditNoticeContent({ params }: EditNoticeContentProps) {
  const { "employee-id": employeeId, "notice-id": noticeId } = await params;
  const target = await getHrTarget(employeeId);
  if (target.kind !== "ok") return <FilesNotice kind={target.kind} />;

  const result = await getNotice(noticeId);
  if (result.kind === "not_found") notFound();
  if (result.kind !== "ok") return <FilesNotice kind={result.kind} />;
  if (result.data.employeeId !== employeeId) notFound();
  if (result.data.status !== "draft") redirect(`${employeeHref(employeeId)}?tab=nte&notice=${noticeId}`);

  return (
    <NoticeDraftForm
      employeeId={employeeId}
      today={workspaceDay(new Date())}
      draft={result.data}
      onSave={updateNoticeDraft.bind(null, noticeId)}
    />
  );
}
