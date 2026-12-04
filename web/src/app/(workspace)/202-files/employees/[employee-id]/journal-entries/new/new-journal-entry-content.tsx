import { FilesNotice } from "@/features/employee-files/components/files-notice";
import { JournalEntryForm } from "@/features/employee-files/components/journal-entry-form";
import { addJournalEntry } from "@/features/employee-files/services/file-actions";
import { getHrTarget } from "@/features/employee-files/services/hr-target";
import { getReviewCycles } from "@/features/review-cycles/services/review-cycle-reader";

export interface NewJournalEntryContentProps {
  params: Promise<{ "employee-id": string }>;
}

export async function NewJournalEntryContent({ params }: NewJournalEntryContentProps) {
  const { "employee-id": employeeId } = await params;
  const target = await getHrTarget(employeeId);
  if (target.kind !== "ok") return <FilesNotice kind={target.kind} />;
  const cycles = await getReviewCycles();
  const { firstName, lastName, username } = target.user;

  return (
    <JournalEntryForm
      employeeId={employeeId}
      // Shown only: the API takes the author from the account.
      recordedBy={[firstName, lastName].filter(Boolean).join(" ") || (username ?? "")}
      // The related cycle is optional: a failed read leaves the entry writable without one.
      cycles={cycles.kind === "ok" ? cycles.data.map(({ cycleId, name }) => ({ cycleId, name })) : null}
      onAdd={addJournalEntry}
    />
  );
}
