"use client";

import { useState } from "react";
import { XIcon } from "lucide-react";

import {
  DIALOG_BOX_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_DESTRUCTIVE_CLASS,
  DIALOG_FOOTER_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_TITLE_CLASS,
  DIALOG_WORDS_CLASS,
} from "@/components/molecules/dialog-layout";
import { FormField } from "@/components/molecules/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface ReasonDialogProps {
  open: boolean;
  title: string;
  description: string;
  reasonLabel?: string;
  confirmLabel: string;
  /** The words of the button that changes nothing. */
  cancelLabel?: string;
  placeholder?: string;
  /** True when confirming throws a record away: the button is red. */
  isDestructive?: boolean;
  /** Smallest reason length after trimming. Defaults to 1. */
  minLength?: number;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/** Confirmation that needs a written reason, for example reopen, exclude, or early closure. */
export function ReasonDialog({
  open,
  title,
  description,
  reasonLabel = "Reason",
  confirmLabel,
  cancelLabel = "Cancel",
  minLength = 1,
  placeholder,
  isDestructive = false,
  onClose,
  onConfirm,
}: ReasonDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent showCloseButton={false} className={`${DIALOG_BOX_CLASS} sm:max-w-md`}>
        {/* Remounts on each open, so the draft never leaks between uses. */}
        {open && (
          <ReasonForm
            title={title}
            description={description}
            reasonLabel={reasonLabel}
            confirmLabel={confirmLabel}
            cancelLabel={cancelLabel}
            minLength={minLength}
            placeholder={placeholder}
            isDestructive={isDestructive}
            onClose={onClose}
            onConfirm={onConfirm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReasonForm({
  title,
  description,
  reasonLabel,
  confirmLabel,
  cancelLabel,
  minLength,
  placeholder,
  isDestructive,
  onClose,
  onConfirm,
}: Omit<ReasonDialogProps, "open"> & {
  reasonLabel: string;
  cancelLabel: string;
  minLength: number;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  function submit() {
    const trimmed = reason.trim();
    if (trimmed.length < minLength) {
      setError(
        minLength <= 1
          ? `${reasonLabel} is required.`
          : `${reasonLabel} needs at least ${minLength} characters.`,
      );
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <form
      className="grid min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div data-slot="dialog-head" className={DIALOG_HEAD_CLASS}>
        <DialogTitle className={DIALOG_TITLE_CLASS}>{title}</DialogTitle>
        <DialogClose render={<Button type="button" variant="ghost" size="icon" aria-label="Close" className={DIALOG_CLOSE_CLASS} />}>
          <XIcon aria-hidden="true" />
        </DialogClose>
      </div>
      <DialogDescription className={DIALOG_WORDS_CLASS}>{description}</DialogDescription>
      <div className="px-5 pb-5">
        <FormField label={reasonLabel} required error={error}>
          {(control) => (
            <Textarea
              {...control}
              placeholder={placeholder}
              value={reason}
              onChange={(event) => {
                setReason(event.currentTarget.value);
                setError(undefined);
              }}
            />
          )}
        </FormField>
      </div>
      <DialogFooter className={DIALOG_FOOTER_CLASS}>
        <Button
          type="button"
          variant="outline"
          className="min-h-pms-touch"
          onClick={onClose}
        >
          {cancelLabel}
        </Button>
        <Button type="submit" variant={isDestructive ? "destructive" : "default"} className={`min-h-pms-touch ${isDestructive ? DIALOG_DESTRUCTIVE_CLASS : ""}`}>
          {confirmLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
