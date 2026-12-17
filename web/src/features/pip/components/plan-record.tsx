"use client";

import type { PipStatus } from "@pms/shared-types";
import { HistoryIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";

import { StatusBadge } from "@/components/atoms/status-badge";
import { BackLink } from "@/components/molecules/back-link";
import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { ReasonDialog } from "@/components/molecules/reason-dialog";
import { HistoryPanel } from "@/components/organisms/history-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { PIP_STATUS_LABELS, PIP_STATUS_TONES } from "@/constants/domain-labels";
import { PIP_FORM_BODY_CLASS } from "@/features/pip/components/pip-form-page";
import { ResultAlert } from "@/features/pip/components/result-alert";
import type { PipActionResult } from "@/features/pip/services/pip-actions";
import { groupHistoryEntries, type HistoryEntry } from "@/utils/history-groups";

type Confirmation = "activate" | "cancel" | "close";

interface PlanRecordProps {
  title: string;
  subtitle?: string;
  state: PipStatus;
  version?: string;
  history?: readonly HistoryEntry[];
  planning?: { label: string; href: string };
  subjectAction?: ReactNode;
  actions?: {
    activate?: () => Promise<PipActionResult>;
    cancel?: (input: { cancelReason: string }) => Promise<PipActionResult>;
    close?: (input: { completionNote: string }) => Promise<PipActionResult>;
  };
  children: ReactNode;
}

export function PlanRecord({ title, subtitle, state, version, history, planning, subjectAction, actions, children }: PlanRecordProps) {
  const historyId = useId();
  const historyTrigger = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const feedbackTarget = useRef<HTMLDivElement>(null);
  const [historyOpenedAt, setHistoryOpenedAt] = useState<Date>();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [result, setResult] = useState<{ version?: string; feedback: PipActionResult }>();
  const [isPending, startTransition] = useTransition();
  const closeHistory = useCallback(() => setHistoryOpenedAt(undefined), []);
  const feedback = result?.version === version ? result?.feedback : undefined;

  useEffect(() => {
    if (!result || isPending) return;
    if (feedback?.message) feedbackTarget.current?.focus();
    else (actionTrigger.current?.isConnected ? actionTrigger.current : titleRef.current)?.focus();
  }, [feedback, isPending, result]);

  function confirm(next: Confirmation, trigger: HTMLButtonElement) {
    actionTrigger.current = trigger;
    setConfirmation(next);
  }

  function run(action: () => Promise<PipActionResult>) {
    setConfirmation(null);
    setResult(undefined);
    startTransition(async () => setResult({ version, feedback: await action() }));
  }

  const historyOpen = historyOpenedAt !== undefined;
  const activate = actions?.activate;
  const cancel = actions?.cancel;
  const close = actions?.close;
  const planningLink = planning && (
    <Link href={planning.href} prefetch={false} className={buttonVariants({
      variant: activate || close ? "outline" : "default",
      className: "min-h-pms-touch",
    })}>{planning.label}</Link>
  );

  // The header stays put only where there is room (`pinned`). Elsewhere the page scrolls as one box.
  return (
    <div className="fade-reveal flex min-w-0 flex-col pinned:h-full pinned:min-h-0">
      <header className="grid shrink-0 gap-1 border-b border-border px-pms-gutter pt-3 pb-4 sm:pt-5">
        <BackLink href="/pip" label="Back to PIP" prefetch={false} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 tabIndex={-1} ref={titleRef} className="min-w-0 wrap-anywhere text-pms-page-title">{title}</h1>
              {state !== "awaiting_planning" && <StatusBadge label={PIP_STATUS_LABELS[state]} tone={PIP_STATUS_TONES[state]} />}
            </div>
            {subtitle && <p className="text-pms-label text-(color:--pms-subtitle)">{subtitle}</p>}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {history && (
              <Button variant="ghost" ref={historyTrigger} className={`min-h-pms-touch ${historyOpen ? "text-primary hover:text-primary" : ""}`}
                aria-expanded={historyOpen} aria-controls={historyOpen ? historyId : undefined}
                onClick={() => setHistoryOpenedAt(historyOpen ? undefined : new Date())}>
                <HistoryIcon aria-hidden="true" /> History
              </Button>
            )}
            {subjectAction}
            {cancel && <Button variant="outline" className="min-h-pms-touch" disabled={isPending} onClick={(event) => confirm("cancel", event.currentTarget)}>Cancel Plan</Button>}
            {planningLink}
            {activate && <Button className="min-h-pms-touch" disabled={isPending} onClick={(event) => confirm("activate", event.currentTarget)}>Activate Plan</Button>}
            {close && <Button className="min-h-pms-touch" disabled={isPending} onClick={(event) => confirm("close", event.currentTarget)}>Review Final Outcome</Button>}
          </div>
        </div>
      </header>
      <div className="flex min-w-0 flex-1 pinned:min-h-0">
        <div role="region" aria-label={`${title} content`} tabIndex={0} className={`${PIP_FORM_BODY_CLASS} px-pms-gutter pt-4`}>
          {feedback?.message && <div className="mb-4" tabIndex={-1} ref={feedbackTarget}><ResultAlert result={feedback} /></div>}
          {children}
        </div>
        {history && (
          <HistoryPanel id={historyId} title="Record History" open={historyOpen} triggerRef={historyTrigger}
            groups={historyOpenedAt ? groupHistoryEntries(history, historyOpenedAt) : []}
            onClose={closeHistory}
            emptyMessage="No history yet." />
        )}
      </div>
      {activate && (
        <ConfirmationDialog open={confirmation === "activate"} title="Activate Plan?"
          description="The employee will be notified. Weekly goals, dates, support, and targets will be locked. You can add follow-up weeks later with a reason."
          confirmLabel="Activate Plan" cancelLabel="Keep Editing"
          finalFocus={actionTrigger} onClose={() => setConfirmation(null)} onConfirm={() => run(activate)} />
      )}
      {cancel && (
        <ReasonDialog open={confirmation === "cancel"} title="Cancel Plan"
          description="Cancel this plan? This action cannot be undone."
          reasonLabel="Cancellation Reason" placeholder="Enter description" cancelLabel="Close"
          confirmLabel="Confirm" isDestructive finalFocus={actionTrigger} onClose={() => setConfirmation(null)}
          onConfirm={(cancelReason) => run(() => cancel({ cancelReason }))} />
      )}
      {close && (
        <ReasonDialog open={confirmation === "close"} title="Close Plan?"
          description="Every week must be assessed. The outcome follows the latest week of each chain."
          reasonLabel="Completion Note" confirmLabel="Close Plan" finalFocus={actionTrigger} onClose={() => setConfirmation(null)}
          onConfirm={(completionNote) => run(() => close({ completionNote }))} />
      )}
    </div>
  );
}
