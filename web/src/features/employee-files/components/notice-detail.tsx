"use client";

import type { NteNoticeForSubjectDto, RespondToNteRequestDto } from "@pms/shared-types";
import { useEffect, useState, useTransition } from "react";

import { StatusBadge } from "@/components/atoms/status-badge";
import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { DefinitionGrid } from "@/components/molecules/definition-grid";
import { FormField } from "@/components/molecules/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NTE_STATUS_LABELS, NTE_STATUS_TONES } from "@/constants/domain-labels";
import { formatDay } from "@/features/employee-files/services/file-days";
import type { FormActionResult } from "@/types/form-action";
import { formatWorkspaceDateTime } from "@/utils/workspace-date";

export interface NoticeDetailProps {
  notice: NteNoticeForSubjectDto;
  onRespond: (input: RespondToNteRequestDto) => Promise<FormActionResult>;
  onRead: () => Promise<FormActionResult>;
}

/** A notice as its employee reads it: its content, and their one explanation. */
export function NoticeDetail({ notice, onRespond, onRead }: NoticeDetailProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [explanation, setExplanation] = useState("");
  const [explanationError, setExplanationError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    // The first opening by the employee is a read receipt (Doc-004). The API keeps only the first.
    void onRead();
  }, [onRead]);

  function send() {
    setIsAsking(false);
    setMessage("");
    startTransition(async () => {
      const result = await onRespond({ explanationText: explanation.trim() });
      if (result.message) setMessage(result.message);
    });
  }

  function askToRespond() {
    if (explanation.trim() === "") {
      setExplanationError("Write your explanation.");
      return;
    }
    setExplanationError(undefined);
    setIsAsking(true);
  }

  return (
    <article className="grid min-w-0 gap-pms-section">
      <header className="grid gap-2">
        <h2 className="text-pms-section-title text-balance">{notice.subject}</h2>
        <div>
          <StatusBadge label={NTE_STATUS_LABELS[notice.status]} tone={NTE_STATUS_TONES[notice.status]} />
        </div>
      </header>

      {message && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 rounded-pms-card border border-border bg-card p-4" aria-label="Notice">
        <DefinitionGrid
          items={[
            { label: "Category", value: notice.category },
            { label: "Explanation Deadline", value: formatDay(notice.explanationDeadline) },
            { label: "Incident Date", value: formatDay(notice.incidentDate) },
            { label: "Incident Reference", value: notice.incidentReference },
            { label: "Issued On", value: formatWorkspaceDateTime(notice.issuedAt) },
            { label: "Closed On", value: formatWorkspaceDateTime(notice.closedAt) },
          ]}
        />
        <p className="max-w-pms-copy text-pms-body whitespace-pre-line">{notice.body}</p>
      </section>

      {notice.explanationText !== null && (
        <section className="grid gap-2" aria-label="Explanation">
          <h3 className="text-pms-section-title">Explanation</h3>
          <p className="max-w-pms-copy text-pms-body whitespace-pre-line">{notice.explanationText}</p>
          <p className="text-pms-label text-muted-foreground">Submitted {formatWorkspaceDateTime(notice.explanationSubmittedAt)}</p>
        </section>
      )}

      {notice.earlyCloseReason && (
        <section className="grid gap-2" aria-label="Early closure">
          <h3 className="text-pms-section-title">Early Closure Reason</h3>
          <p className="max-w-pms-copy text-pms-body">{notice.earlyCloseReason}</p>
        </section>
      )}

      {notice.status === "issued" && (
        <section className="grid max-w-pms-copy gap-4" aria-label="Your explanation">
          <FormField label="Your explanation" required error={explanationError}>
            {(control) => (
              <Textarea {...control} rows={6} value={explanation} onChange={(event) => setExplanation(event.currentTarget.value)} />
            )}
          </FormField>
          <p className="text-pms-label text-muted-foreground">You can send one explanation. It cannot be changed after you send it.</p>
          <div>
            <Button type="button" className="min-h-pms-touch" disabled={isPending} onClick={askToRespond}>
              Submit Explanation
            </Button>
          </div>
        </section>
      )}

      <ConfirmationDialog
        open={isAsking}
        title="Send your explanation?"
        description="You can only send it once, and you can't change it afterwards."
        confirmLabel="Submit"
        onClose={() => setIsAsking(false)}
        onConfirm={send}
      />
    </article>
  );
}
