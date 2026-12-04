"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode, type RefObject } from "react";

import { LeaveGuardProvider } from "@/components/molecules/guarded-link";
import { PageHeader } from "@/components/molecules/page-header";
import { UnsavedChangesDialog } from "@/components/molecules/unsaved-changes-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { BackLink } from "@/features/employee-files/components/back-link";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";

interface RecordFormShellProps {
  formRef: RefObject<HTMLFormElement | null>;
  title: string;
  description: string;
  submitLabel: string;
  /** Where "Back to 202 Files" goes: the tab of the employee file that the record belongs to. */
  backHref: string;
  /** Unsaved words: a move away asks first. */
  isDirty: boolean;
  isPending: boolean;
  message: string;
  onSubmit: () => void;
  children: ReactNode;
}

/** The page of a new or edited record of 202 Files: back link, header with the save, one card. */
export function RecordFormShell({ formRef, title, description, submitLabel, backHref, isDirty, isPending, message, onSubmit, children }: RecordFormShellProps) {
  const router = useRouter();
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  useUnsavedChangesWarning(isDirty);

  return (
    <LeaveGuardProvider
      value={(href) => {
        if (!isDirty) return false;
        setLeaveTo(href);
        return true;
      }}
    >
      <form
        ref={formRef}
        noValidate
        className="grid min-w-0 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <BackLink href={backHref} />
        <PageHeader
          title={title}
          description={description}
          actions={
            <Button type="submit" className="min-h-pms-touch rounded-pms-control" disabled={isPending}>
              {submitLabel}
            </Button>
          }
        />
        {message && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}
        <section aria-label="General Information" className="grid min-w-0 gap-4 rounded-pms-card border border-border bg-card p-4">
          <h2 className="text-pms-card-title">General Information</h2>
          <div className="grid min-w-0 items-start gap-4 md:grid-cols-2">{children}</div>
        </section>
      </form>
      <UnsavedChangesDialog
        open={leaveTo !== null}
        onStay={() => setLeaveTo(null)}
        onLeave={() => {
          if (leaveTo) router.push(leaveTo);
          setLeaveTo(null);
        }}
      />
    </LeaveGuardProvider>
  );
}
