import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { NoticeDraftForm } from "@/features/employee-files/components/notice-draft-form";
import { saveNoticeDraft } from "@/features/employee-files/services/file-actions";
import { getHrTarget } from "@/features/employee-files/services/hr-target";
import { workspaceDay } from "@/utils/workspace-date";

export interface NewNoticeContentProps {
  params: Promise<{ "employee-id": string }>;
}

export async function NewNoticeContent({ params }: NewNoticeContentProps) {
  const { "employee-id": employeeId } = await params;
  const target = await getHrTarget(employeeId);
  if (target.kind !== "ok") return <FilesNotice kind={target.kind} />;

  return <NoticeDraftForm employeeId={employeeId} today={workspaceDay(new Date())} onSave={saveNoticeDraft} />;
}
