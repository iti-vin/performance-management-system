"use client";

import type { CancelNteRequestDto, CloseNteRequestDto, NteNoticeForSubjectDto, NteStatus } from "@pms/shared-types";
import { PencilIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { StatusBadge } from "@/components/atoms/status-badge";
import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { DIALOG_BOX_CLASS, DIALOG_CLOSE_CLASS, DIALOG_FOOTER_CLASS, DIALOG_TITLE_CLASS } from "@/components/molecules/dialog-layout";
import { ReasonDialog } from "@/components/molecules/reason-dialog";
import { toastSaved } from "@/components/molecules/saved-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { NTE_STATUS_LABELS, NTE_STATUS_TONES } from "@/constants/domain-labels";
import { formatDay } from "@/features/employee-files/services/file-days";
import type { NoticeRecord } from "@/features/employee-files/services/notice-record";
import { cn } from "@/lib/utils";
import type { FormActionResult } from "@/types/form-action";

const SUBTITLES: Record<NteStatus, string> = {
  draft: "HR confidential draft. Review details before issuing to the employee.",
  issued: "Issued notice · Contents are locked while awaiting employee explanation",
  responded: "The employee sent an explanation.",
  closed: "Closed notice.",
  cancelled: "Cancelled notice.",
};

type Step = "view" | "issue" | "close" | "close_early" | "cancel" | "cancelling";

export interface NoticeDialogProps {
  notice: NteNoticeForSubjectDto;
  /** HR may act. A manager reads. */
  canAct: boolean;
  /** Null for anyone but HR. */
  record: NoticeRecord | null;
  /** Today in Manila, "YYYY-MM-DD": the close before the deadline day passes needs a reason. */
  today: string;
  editHref: string;
  onIssue: () => Promise<FormActionResult>;
  onClose: (input: CloseNteRequestDto) => Promise<FormActionResult>;
  onCancel: (input: CancelNteRequestDto) => Promise<FormActionResult>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-pms-label font-normal text-(color:--pms-subtitle)">{label}</dt>
      <dd className="text-pms-table font-semibold wrap-break-word">{value}</dd>
    </div>
  );
}

function Words({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid gap-1">
      <h4 className="text-pms-table font-semibold">{title}</h4>
      <p className="text-pms-table wrap-break-word whitespace-pre-line text-(color:--pms-subtitle)">{text}</p>
    </div>
  );
}

function NoticeSheet({ notice, record }: { notice: NteNoticeForSubjectDto; record: NoticeRecord | null }) {
  return (
    <div className="grid min-h-0 content-start gap-4 overflow-y-auto bg-background p-5">
      <section aria-label="Notice to Explain" className="grid gap-4 rounded-pms-card border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-pms-card-title">Notice to Explain</h3>
          <StatusBadge label={NTE_STATUS_LABELS[notice.status]} tone={NTE_STATUS_TONES[notice.status]} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label="Category" value={notice.category} />
          <Fact label="Explanation Deadline" value={formatDay(notice.explanationDeadline)} />
          <Fact label="Incident Date" value={formatDay(notice.incidentDate)} />
          <Fact label="Reference" value={notice.incidentReference ?? "Not set"} />
          {record && <Fact label="Issued By" value={record.issuedBy} />}
          {record && <Fact label="Employee Read Receipt" value={record.readReceipt} />}
        </dl>
        <div className="grid gap-4 border-t border-border pt-4">
          <Words title="Notice Body" text={notice.body} />
          {notice.explanationText !== null && <Words title="Explanation" text={notice.explanationText} />}
          {notice.earlyCloseReason && <Words title="Early Closure Reason" text={notice.earlyCloseReason} />}
          {notice.cancelReason && <Words title="Cancellation Reason" text={notice.cancelReason} />}
        </div>
      </section>
      {record && record.entries.length > 0 && (
        <section aria-label="Record History" className="rounded-pms-card border border-border bg-card">
          <h3 className="border-b border-border p-4 text-pms-card-title">Record History</h3>
          <ol className="divide-y divide-border">
            {record.entries.map((entry) => (
              <li key={entry.id} className="grid gap-1 p-4">
                <span className="text-pms-table font-semibold">{entry.title}</span>
                <span className="text-pms-label font-normal text-(color:--pms-subtitle)">{entry.line}</span>
                {entry.reason && <span className="text-pms-label font-normal wrap-break-word">{entry.reason}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/**
 * One notice over the file of its employee, open while the address names it. An action replaces
 * the view with its question; a refusal brings the view back with the reason.
 */
export function NoticeDialog({ notice, canAct, record, today, editHref, onIssue, onClose, onCancel }: NoticeDialogProps) {
  const isNamed = useSearchParams().get("notice") === notice.noticeId;
  const [step, setStep] = useState<Step>("view");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const isDraft = notice.status === "draft";
  // Before the deadline day has passed, a close is an exception with its own reason (Doc-006).
  const isEarly = notice.status === "issued" && notice.explanationDeadline >= today;
  const canCancel = canAct && (isDraft || notice.status === "issued");
  const canClose = canAct && (notice.status === "issued" || notice.status === "responded");
  const canIssue = canAct && isDraft;
  const cancelTitle = isDraft ? "Cancel Draft" : "Cancel NTE";

  function leave() {
    setStep("view");
    setMessage("");
    window.history.replaceState(null, "", "?tab=nte");
  }

  function run(action: () => Promise<FormActionResult>, then: Step, done?: () => void) {
    setStep(then);
    setMessage("");
    startTransition(async () => {
      const result = await action();
      if (result.message) {
        setMessage(result.message);
        setStep("view");
        return;
      }
      done?.();
    });
  }

  return (
    <>
      <Dialog
        open={isNamed && step === "view"}
        onOpenChange={(next) => {
          if (!next) leave();
        }}
      >
        <DialogContent showCloseButton={false} className={`${DIALOG_BOX_CLASS} flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-3xl`}>
          <div className="flex items-start justify-between gap-3 border-b border-border py-3 pr-2 pl-5">
            <div className="grid min-w-0 gap-1">
              <DialogTitle className={`${DIALOG_TITLE_CLASS} wrap-break-word`}>{notice.subject}</DialogTitle>
              <DialogDescription className="text-pms-label font-normal">{SUBTITLES[notice.status]}</DialogDescription>
            </div>
            <div className="flex shrink-0">
              {canIssue && (
                <Link href={editHref} aria-label="Edit draft" className={cn(buttonVariants({ variant: "ghost", size: "icon" }), DIALOG_CLOSE_CLASS, "text-primary")}>
                  <PencilIcon aria-hidden="true" />
                </Link>
              )}
              <DialogClose render={<Button type="button" variant="ghost" size="icon" aria-label="Close" className={DIALOG_CLOSE_CLASS} />}>
                <XIcon aria-hidden="true" />
              </DialogClose>
            </div>
          </div>
          {message && (
            <Alert variant="destructive" role="alert" className="mx-5 mt-4 w-auto">
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          <NoticeSheet notice={notice} record={record} />
          {(canCancel || canClose || canIssue) && (
            <DialogFooter className={DIALOG_FOOTER_CLASS}>
              {canCancel && (
                <Button type="button" variant="outline" className="min-h-pms-touch" disabled={isPending} onClick={() => setStep("cancel")}>
                  Cancel NTE
                </Button>
              )}
              {canClose && (
                <Button type="button" className="min-h-pms-touch" disabled={isPending} onClick={() => setStep(isEarly ? "close_early" : "close")}>
                  {isEarly ? "Close Early With Exception" : "Close NTE"}
                </Button>
              )}
              {canIssue && (
                <Button type="button" className="min-h-pms-touch" disabled={isPending} onClick={() => setStep("issue")}>
                  Issue NTE
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={isNamed && step === "issue"}
        title="Issue this notice?"
        description="The employee will be notified, and you can't edit the notice anymore. This can't be undone."
        confirmLabel="Issue"
        onClose={() => setStep((current) => (current === "issue" ? "view" : current))}
        onConfirm={() => run(onIssue, "view")}
      />
      <ConfirmationDialog
        open={isNamed && step === "close"}
        title="Close this notice?"
        description="You won't be able to make changes after closing it."
        confirmLabel="Close NTE"
        onClose={() => setStep((current) => (current === "close" ? "view" : current))}
        onConfirm={() => run(() => onClose({}), "view")}
      />
      <ReasonDialog
        open={isNamed && step === "close_early"}
        title="Close this notice early?"
        description="The employee hasn't sent an explanation, and the deadline hasn't passed. Your reason will be kept on record."
        reasonLabel="Reason for early closure"
        confirmLabel="Close Early"
        onClose={() => setStep("view")}
        onConfirm={(reason) => run(() => onClose({ earlyCloseReason: reason }), "view")}
      />
      <ReasonDialog
        open={isNamed && step === "cancel"}
        title={cancelTitle}
        description="Are you sure you want to cancel this record? This action cannot be undone."
        reasonLabel="Cancellation Reason"
        placeholder="Enter description"
        confirmLabel="Confirm"
        cancelLabel="Close"
        isDestructive
        onClose={leave}
        onConfirm={(reason) =>
          run(() => onCancel({ cancelReason: reason }), "cancelling", () => {
            leave();
            toastSaved("Successfully Cancelled!", "The notice has been cancelled.");
          })
        }
      />
    </>
  );
}
