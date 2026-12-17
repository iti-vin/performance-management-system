"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { XIcon } from "lucide-react";

import { DialogIconTooltip } from "@/components/molecules/dialog-icon-tooltip";
import {
  DIALOG_BOX_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_DESTRUCTIVE_CLASS,
  DIALOG_FOOTER_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_TITLE_CLASS,
  DIALOG_WORDS_CLASS,
} from "@/components/molecules/dialog-layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ConfirmationDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  children?: ReactNode;
  /** The words of the button that changes nothing. */
  cancelLabel?: string;
  /** True when confirming throws work away: the button is red. */
  isDestructive?: boolean;
  showCloseTooltip?: boolean;
  finalFocus?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  children,
  cancelLabel = "Cancel",
  isDestructive = false,
  showCloseTooltip = false,
  finalFocus,
  onClose,
  onConfirm,
}: ConfirmationDialogProps) {
  const popup = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const close = (
    <AlertDialogCancel variant="ghost" size="icon" aria-label="Close" className={DIALOG_CLOSE_CLASS}>
      <XIcon aria-hidden="true" />
    </AlertDialogCancel>
  );

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AlertDialogContent
        ref={popup}
        initialFocus={showCloseTooltip ? cancel : undefined}
        finalFocus={finalFocus}
        className={`${DIALOG_BOX_CLASS} data-[size=default]:sm:max-w-md ${children ? "max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)_auto]" : ""}`}
      >
        <div data-slot="dialog-head" className={DIALOG_HEAD_CLASS}>
          <AlertDialogTitle className={DIALOG_TITLE_CLASS}>{title}</AlertDialogTitle>
          {showCloseTooltip ? <DialogIconTooltip label="Close" render={close} container={popup} /> : close}
        </div>
        <AlertDialogDescription className={DIALOG_WORDS_CLASS}>{description}</AlertDialogDescription>
        {children && <div className="min-h-0 overflow-y-auto px-5 pb-5">{children}</div>}
        <AlertDialogFooter className={DIALOG_FOOTER_CLASS}>
          <AlertDialogCancel ref={cancel} className="min-h-pms-touch">
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={isDestructive ? "destructive" : "default"}
            className={`min-h-pms-touch ${isDestructive ? DIALOG_DESTRUCTIVE_CLASS : ""}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
