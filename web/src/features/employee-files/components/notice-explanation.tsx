"use client";

import type { RespondToNteRequestDto } from "@pms/shared-types";
import { useRef, useState, useTransition } from "react";

import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { FormField } from "@/components/molecules/form-field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { FormActionResult } from "@/types/form-action";

interface NoticeExplanationProps {
  onRespond: (input: RespondToNteRequestDto) => Promise<FormActionResult>;
}

export function NoticeExplanation({ onRespond }: NoticeExplanationProps) {
  const [isAsking, setIsAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [explanation, setExplanation] = useState("");
  const [explanationError, setExplanationError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const submitRef = useRef<HTMLButtonElement>(null);

  function send() {
    setIsAsking(false);
    setMessage("");
    startTransition(async () => {
      const result = await onRespond({ explanationText: explanation.trim() });
      if (result.message) setMessage(result.message);
      setExplanationError(result.fieldErrors.explanationText);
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
    <section className="grid max-w-pms-copy gap-4" aria-label="Your explanation">
      {message && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <FormField label="Your explanation" required error={explanationError}>
        {(control) => (
          <Textarea {...control} rows={6} value={explanation} onChange={(event) => { setExplanation(event.currentTarget.value); setExplanationError(undefined); }} />
        )}
      </FormField>
      <p className="text-pms-label text-muted-foreground">You can send one explanation. It cannot be changed after you send it.</p>
      <div>
        <Button ref={submitRef} type="button" className="min-h-pms-touch" disabled={isPending} onClick={askToRespond}>
          Submit Explanation
        </Button>
      </div>

      <ConfirmationDialog
        open={isAsking}
        title="Send your explanation?"
        description="You can only send it once, and you can't change it afterwards."
        confirmLabel="Submit"
        showCloseTooltip
        finalFocus={submitRef}
        onClose={() => setIsAsking(false)}
        onConfirm={send}
      />
    </section>
  );
}
