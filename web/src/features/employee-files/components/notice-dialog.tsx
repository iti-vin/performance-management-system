"use client";

import type { CancelNteRequestDto, CloseNteRequestDto, NteNoticeForSubjectDto, NteStatus, RespondToNteRequestDto } from "@pms/shared-types";
import { HistoryIcon, PencilIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useId, useRef, useState, useTransition } from "react";

import { StatusBadge } from "@/components/atoms/status-badge";
import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { DialogIconTooltip } from "@/components/molecules/dialog-icon-tooltip";
import { DIALOG_BOX_CLASS, DIALOG_CLOSE_CLASS, DIALOG_FOOTER_CLASS, DIALOG_TITLE_CLASS } from "@/components/molecules/dialog-layout";
import { ReasonDialog } from "@/components/molecules/reason-dialog";
import { toastSaved } from "@/components/molecules/saved-toast";
import { HistoryPanel } from "@/components/organisms/history-panel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { NTE_STATUS_LABELS, NTE_STATUS_TONES } from "@/constants/domain-labels";
import { NoticeExplanation } from "@/features/employee-files/components/notice-explanation";
import { formatDay } from "@/features/employee-files/services/file-days";
import type { NoticeRecord } from "@/features/employee-files/services/notice-record";
import { cn } from "@/lib/utils";
import type { FormActionResult } from "@/types/form-action";
import { formatWorkspaceDateTime } from "@/utils/workspace-date";

const SUBTITLES: Record<NteStatus, string> = {
  draft: "HR confidential draft. Review details before issuing to the employee.",
  issued: "Issued notice · Contents are locked while awaiting employee explanation",
  responded: "The employee sent an explanation.",
  closed: "Closed notice.",
  cancelled: "Cancelled notice.",
};

type Step = "view" | "issue" | "close" | "close_early" | "cancel" | "cancelling";

interface StaffActions {
  /** Today in Manila, "YYYY-MM-DD": the close before the deadline day passes needs a reason. */
  today: string;
  editHref: string;
  onIssue: () => Promise<FormActionResult>;
  onClose: (input: CloseNteRequestDto) => Promise<FormActionResult>;
  onCancel: (input: CancelNteRequestDto) => Promise<FormActionResult>;
}

interface SubjectActions {
  onRead: () => Promise<FormActionResult>;
  onRespond: (input: RespondToNteRequestDto) => Promise<FormActionResult>;
}

export interface NoticeDialogProps {
  notice: NteNoticeForSubjectDto;
  record?: NoticeRecord;
  staffActions?: StaffActions;
  subjectActions?: SubjectActions;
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

function NoticeSheet({ notice, record, subjectActions }: NoticeDialogProps) {
  return (
    <>
      <section className="grid gap-4">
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
          {subjectActions && notice.issuedAt && <Fact label="Issued On" value={formatWorkspaceDateTime(notice.issuedAt)} />}
          {subjectActions && notice.closedAt && <Fact label="Closed On" value={formatWorkspaceDateTime(notice.closedAt)} />}
        </dl>
        <div className="grid gap-4 border-t border-border pt-4">
          <Words title="Notice Body" text={notice.body} />
          {notice.explanationText !== null && (
            <div className="grid gap-1">
              <Words title="Explanation" text={notice.explanationText} />
              {subjectActions && notice.explanationSubmittedAt && (
                <p className="text-pms-label text-muted-foreground">Submitted {formatWorkspaceDateTime(notice.explanationSubmittedAt)}</p>
              )}
            </div>
          )}
          {notice.earlyCloseReason && <Words title="Early Closure Reason" text={notice.earlyCloseReason} />}
          {notice.cancelReason && <Words title="Cancellation Reason" text={notice.cancelReason} />}
        </div>
      </section>
      {subjectActions && notice.status === "issued" && <NoticeExplanation onRespond={subjectActions.onRespond} />}
    </>
  );
}

/**
 * One notice over the file of its employee, open while the address names it. An action replaces
 * the view with its question; a refusal brings the view back with the reason.
 */
export function NoticeDialog({ notice, record, staffActions, subjectActions }: NoticeDialogProps) {
  const isNamed = useSearchParams().get("notice") === notice.noticeId;
  const [step, setStep] = useState<Step>("view");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isHistoryOpen, setHistoryOpen] = useState(false);
  const historyId = useId();
  const popup = useRef<HTMLDivElement>(null);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const isVisibleToSubject = notice.status !== "draft" && notice.status !== "cancelled";
  const openedNoticeId = isNamed && isVisibleToSubject && subjectActions ? notice.noticeId : null;
  const recordRead = useEffectEvent(() => { void subjectActions?.onRead(); });

  useEffect(() => {
    if (openedNoticeId) recordRead();
  }, [openedNoticeId]);

  if (subjectActions && !isVisibleToSubject) return null;
  const isDraft = notice.status === "draft";
  // Before the deadline day has passed, a close is an exception with its own reason (Doc-006).
  const isEarly = notice.status === "issued" && !!staffActions && notice.explanationDeadline >= staffActions.today;
  const canCancel = staffActions && (isDraft || notice.status === "issued");
  const canClose = staffActions && (notice.status === "issued" || notice.status === "responded");
  const cancelTitle = isDraft ? "Cancel Draft" : "Cancel NTE";

  function leave() {
    setStep("view");
    setMessage("");
    setHistoryOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.get("notice") !== notice.noticeId) return;
    url.searchParams.delete("notice");
    window.history.replaceState(null, "", url);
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
        onOpenChange={(next, event) => {
          if (!next && isHistoryOpen && event.reason === "escape-key") {
            event.cancel();
            setHistoryOpen(false);
            historyTrigger.current?.focus();
            return;
          }
          if (!next) leave();
        }}
      >
        <DialogContent
          ref={popup}
          initialFocus={popup}
          showCloseButton={false}
          overlayClassName="supports-backdrop-filter:backdrop-blur-none"
          className={`${DIALOG_BOX_CLASS} inset-x-4 mx-auto flex w-auto max-h-[calc(100dvh-2rem)] min-h-[min(70dvh,var(--container-pms-form))] translate-x-0 flex-col sm:max-w-(--container-pms-form)`}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border py-4 pr-3 pl-5">
            <div className="grid min-w-0 gap-1">
              <DialogTitle className={`${DIALOG_TITLE_CLASS} wrap-break-word`}>{notice.subject}</DialogTitle>
              <DialogDescription className="text-pms-label font-normal">{SUBTITLES[notice.status]}</DialogDescription>
            </div>
            <div className="flex shrink-0">
              {record && (
                <DialogIconTooltip
                  label="History"
                  container={popup}
                  render={
                    <Button
                      ref={historyTrigger}
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-expanded={isHistoryOpen}
                      aria-controls={isHistoryOpen ? historyId : undefined}
                      className={cn(DIALOG_CLOSE_CLASS, isHistoryOpen && "text-primary")}
                      onClick={() => setHistoryOpen((open) => !open)}
                    >
                      <HistoryIcon aria-hidden="true" />
                    </Button>
                  }
                />
              )}
              {staffActions && isDraft && (
                <DialogIconTooltip
                  label="Edit draft"
                  container={popup}
                  render={
                    <Link href={staffActions.editHref} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), DIALOG_CLOSE_CLASS, "text-primary")}>
                      <PencilIcon aria-hidden="true" />
                    </Link>
                  }
                />
              )}
              <DialogIconTooltip
                label="Close"
                container={popup}
                render={
                  <DialogClose render={<Button type="button" variant="ghost" size="icon" className={DIALOG_CLOSE_CLASS} />}>
                    <XIcon aria-hidden="true" />
                  </DialogClose>
                }
              />
            </div>
          </div>
          <div className="flex min-h-0 flex-1">
            <div role="region" aria-label="Notice to Explain" tabIndex={0}
              className="grid min-w-0 flex-1 content-start gap-4 overflow-y-auto overscroll-contain p-5 focus-visible:-outline-offset-2">
              {message && (
                <Alert variant="destructive" role="alert">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              )}
              <NoticeSheet notice={notice} record={record} subjectActions={subjectActions} />
            </div>
            {record && (
              <HistoryPanel id={historyId} title="Record History" groups={record.groups} open={isHistoryOpen}
                emptyMessage="No history yet." onClose={() => setHistoryOpen(false)} triggerRef={historyTrigger} />
            )}
          </div>
          {(canCancel || canClose) && (
            <DialogFooter className={cn(DIALOG_FOOTER_CLASS, "shrink-0")}>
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
              {staffActions && isDraft && (
                <Button type="button" className="min-h-pms-touch" disabled={isPending} onClick={() => setStep("issue")}>
                  Issue NTE
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {staffActions && (
        <>
          <ConfirmationDialog
            open={isNamed && step === "issue"}
            title="Issue Notice to Explain?"
            description="The employee will be notified, and you can't edit the notice anymore. This can't be undone."
            confirmLabel="Issue NTE"
            cancelLabel="Keep Editing"
            showCloseTooltip
            onClose={() => setStep((current) => (current === "issue" ? "view" : current))}
            onConfirm={() => run(staffActions.onIssue, "view")}
          />
          <ConfirmationDialog
            open={isNamed && step === "close"}
            title="Close this notice?"
            description="You won't be able to make changes after closing it."
            confirmLabel="Close NTE"
            showCloseTooltip
            onClose={() => setStep((current) => (current === "close" ? "view" : current))}
            onConfirm={() => run(() => staffActions.onClose({}), "view")}
          />
          <ReasonDialog
            open={isNamed && step === "close_early"}
            title="Close this notice early?"
            description="The employee hasn't sent an explanation, and the deadline hasn't passed. Your reason will be kept on record."
            reasonLabel="Reason for early closure"
            confirmLabel="Close Early"
            showCloseTooltip
            onClose={() => setStep("view")}
            onConfirm={(reason) => run(() => staffActions.onClose({ earlyCloseReason: reason }), "view")}
          />
          <ReasonDialog
            open={isNamed && step === "cancel"}
            title={cancelTitle}
            description="Are you sure you want to cancel this record? This action cannot be undone."
            reasonLabel="Cancellation Reason"
            placeholder="Enter description"
            confirmLabel="Confirm"
            cancelLabel="Close"
            showCloseTooltip
            isDestructive
            onClose={leave}
            onConfirm={(reason) =>
              run(() => staffActions.onCancel({ cancelReason: reason }), "cancelling", () => {
                leave();
                toastSaved("Successfully Cancelled!", "The notice has been cancelled.");
              })
            }
          />
        </>
      )}
    </>
  );
}
