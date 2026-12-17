"use client";

import type { ReviewSectionDto, SubmitBehavioralAssessmentRequestDto } from "@pms/shared-types";
import { TargetIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";

import { BackLink } from "@/components/molecules/back-link";
import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { LeaveGuardProvider } from "@/components/molecules/guarded-link";
import { toastSaved } from "@/components/molecules/saved-toast";
import { SectionCard } from "@/components/molecules/section-card";
import { UnsavedChangesDialog } from "@/components/molecules/unsaved-changes-dialog";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { ReviewCompletion } from "@/features/evaluations/components/review-completion";
import { ReviewSections } from "@/features/evaluations/components/review-sections";
import { WrittenFeedback } from "@/features/evaluations/components/written-feedback";
import { toSubmitBehavioralAssessmentRequest } from "@/features/evaluations/services/assessment-request";
import { REQUIRED_MESSAGE, differs, missingRequired, requiredOf, type Values } from "@/features/evaluations/services/scoring-form-rules";
import { useProblemFocus } from "@/hooks/use-problem-focus";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import type { FormActionResult } from "@/types/form-action";
import { withoutProblems } from "@/utils/form-problems";

type Send = (body: SubmitBehavioralAssessmentRequestDto) => Promise<FormActionResult>;

/** A pending action stays focusable: the `disabled` attribute would drop the focus to the page body. */
const ACTION_CLASS = "min-h-pms-touch rounded-pms-control data-disabled:opacity-50";
const NO_PROBLEMS: FormActionResult = { message: null, fieldErrors: {} };

export interface EvaluatorScoringFormProps {
  sections: readonly ReviewSectionDto[];
  /** The saved answers, by question id, as the form holds them. */
  /** The saved written feedback. */
  initialFeedback?: string;
  initialAnswers: Values;
  isEditable: boolean;
  /** True when the saved answers reached the caller: they may be empty, but not withheld. */
  hasAnswers?: boolean;
  /** The caller may not read the review: the summary says why, and nothing else shows. */
  isRestricted?: boolean;
  /** True while the review may be saved but not yet submitted. */
  isSubmitBlocked?: boolean;
  /** The list that Back returns to, with its filters. */
  backHref: string;
  /** The words of the way back, when it is not the review list. */
  backLabel?: string;
  /** The heading of the page. It stays with the way back, over the part that scrolls. */
  header?: ReactNode;
  /** What the page says about the review, over the questions. */
  summary?: ReactNode;
  /** The earlier versions, under the review. */
  history?: ReactNode;
  /** The assessment that the progress counts. */
  progressTitle?: string;
  /** What holds the caller back: in the progress, or under the summary where no progress shows. */
  note?: string | null;
  onSave: Send;
  onSubmit: Send;
}

/**
 * One review. An evaluator saves a draft or submits it after a confirmation; a review that cannot
 * be changed shows its answers as words. On a wide screen only the review scrolls: the header and
 * the progress stay in place.
 */
export function EvaluatorScoringForm(props: EvaluatorScoringFormProps) {
  const { sections, initialAnswers, initialFeedback = "", isEditable, isSubmitBlocked = false, isRestricted = false, hasAnswers = false, backHref, backLabel = "Back to Reviews", onSave, onSubmit } = props;
  const { header, summary, history, progressTitle, note } = props;
  const [openSectionId, setOpenSectionId] = useState<string | null>(sections[0]?.sectionId ?? null);
  const router = useRouter();
  const [values, setValues] = useState<Values>(initialAnswers);
  const [problems, setProblems] = useState(NO_PROBLEMS);
  const [done, setDone] = useState("");
  const [dialog, setDialog] = useState<"submit" | "leave" | null>(null);
  /** Where the leave dialog goes on: the way back, or the review of another stage. */
  const [leaveTo, setLeaveTo] = useState(backHref);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState(initialFeedback);
  const isDirty = isEditable && (differs(sections, values, initialAnswers) || feedback.trim() !== initialFeedback.trim());
  useUnsavedChangesWarning(isDirty);

  const formRef = useRef<HTMLFormElement>(null);
  const showProblems = useProblemFocus(formRef, problems, setProblems);

  const resultRef = useRef<HTMLParagraphElement>(null);
  /** Shows what an action found. The section of the first problem opens, so its control can take the focus. */
  function show(found: FormActionResult) {
    const failed = sections.find((section) => section.questions.some((question) => found.fieldErrors[question.questionId]));
    if (failed) setOpenSectionId(failed.sectionId);
    showProblems(found);
  }

  // A submitted review has no more actions: the focus goes to what happened.
  useEffect(() => {
    if (!isEditable && done) resultRef.current?.focus();
  }, [isEditable, done]);

  function change(questionId: string, value: string) {
    setValues((current) => ({ ...current, [questionId]: value }));
    setProblems((current) => withoutProblems(current, [questionId], [REQUIRED_MESSAGE]));
    setDone("");
  }

  function send(action: Send, onTaken: () => void) {
    const body = toSubmitBehavioralAssessmentRequest(sections, values, feedback);
    if (!body.success) {
      setProblems({ message: "Check your answers and try again.", fieldErrors: {} });
      return;
    }
    setProblems(NO_PROBLEMS);
    setDone("");
    startTransition(async () => {
      try {
        const result = await action(body.data);
        show(result);
        if (result.message === null) onTaken();
      } catch {
        setProblems({ message: "Something went wrong. Try again.", fieldErrors: {} });
      }
    });
  }

  function askToSubmit() {
    const missing = missingRequired(sections, values);
    if (Object.keys(missing).length > 0) {
      show({ message: REQUIRED_MESSAGE, fieldErrors: missing });
      return;
    }
    setProblems(NO_PROBLEMS);
    setDialog("submit");
  }

  const required = requiredOf(sections).length;
  const answered = required - Object.keys(missingRequired(sections, isEditable ? values : initialAnswers)).length;
  // The panel stays in place for every review that the caller may read: the note in it says why nothing changes.
  const showsProgress = !isRestricted;

  /** Asks first while answers are unsaved. Answers true when the question is open: the move waits. */
  function askToLeave(href: string): boolean {
    if (!isDirty) return false;
    setLeaveTo(href);
    setDialog("leave");
    return true;
  }

  function leave() {
    setDialog(null);
    // Next keeps a page that the user left, hidden: a return must not show discarded edits.
    setValues(initialAnswers);
    setFeedback(initialFeedback);
    setProblems(NO_PROBLEMS);
    router.push(leaveTo);
  }

  return (
    <form ref={formRef} noValidate className="flex min-w-0 flex-col gap-4 split:min-h-0 split:flex-1" onSubmit={(event) => event.preventDefault()}>
      <div data-slot="sticky-page-header" className="grid min-w-0 gap-1 bg-background pinned:sticky pinned:top-0 pinned:z-10 pinned:py-3">
        <BackLink
          href={backHref}
          label={backLabel}
          onClick={(event) => {
            if (askToLeave(backHref)) event.preventDefault();
          }}
        />
        {header}
      </div>
      {/* The progress sits beside the review on a wide screen, and under it on a narrow one. */}
      <div
        className={`grid min-w-0 gap-4 split:min-h-0 split:flex-1 split:grid-rows-[minmax(0,1fr)] ${showsProgress ? "split:grid-cols-[minmax(0,1fr)_18rem]" : ""}`}
      >
        {/* The padding leaves room for a focus outline. `relative` keeps the hidden labels inside the box. */}
        <div
          role="region"
          aria-label="Assessment"
          tabIndex={0}
          className="relative min-w-0 rounded-pms-control focus-visible:-outline-offset-3 split:-mx-1.5 split:overflow-y-auto split:px-1.5 split:pt-1.5 split:pb-6"
        >
          <div className="grid min-w-0 gap-4">
            {/* A link in the summary, such as a stage card, asks first while answers are unsaved. */}
            <LeaveGuardProvider value={askToLeave}>{summary}</LeaveGuardProvider>
            {!showsProgress && note && <p className="text-pms-body text-muted-foreground">{note}</p>}
            {!isRestricted && (
              <SectionCard title="Behavioral Performance" icon={TargetIcon}>
                {sections.length === 0 ? (
                  <p className="text-pms-body">This review has no questions.</p>
                ) : (
                  <ReviewSections
                    sections={sections}
                    openSectionId={openSectionId}
                    onOpenChange={setOpenSectionId}
                    values={isEditable ? values : initialAnswers}
                    errors={problems.fieldErrors}
                    onChange={isEditable ? change : undefined}
                  />
                )}
              </SectionCard>
            )}
            <WrittenFeedback
              isEditable={isEditable}
              hasAnswers={hasAnswers}
              value={isEditable ? feedback : initialFeedback}
              onChange={(next) => {
                setFeedback(next);
                setDone("");
              }}
            />
            {history}
          </div>
        </div>
        <div className="relative grid min-w-0 content-start gap-4 split:overflow-y-auto split:pt-1.5 split:pb-6">
          {showsProgress && (
            <ReviewCompletion answered={answered} required={required} title={progressTitle} note={note}>
              {isEditable && (
                <div className="grid gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className={ACTION_CLASS}
                    disabled={isPending}
                    focusableWhenDisabled
                    onClick={() => send(onSave, () => toastSaved("Successfully Saved!", "The review has been successfully saved as a draft."))}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    type="button"
                    className={ACTION_CLASS}
                    disabled={isPending || isSubmitBlocked}
                    focusableWhenDisabled
                    onClick={askToSubmit}
                  >
                    Submit Review
                  </Button>
                </div>
              )}
            </ReviewCompletion>
          )}
          <FieldError>{problems.message}</FieldError>
          <p ref={resultRef} role="status" tabIndex={-1} className="rounded-pms-control text-pms-body">
            {done}
          </p>
        </div>
      </div>
      <ConfirmationDialog
        open={dialog === "submit"}
        title="Submit this review?"
        description="You won't be able to change your answers after submitting."
        confirmLabel="Submit"
        onClose={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          send(onSubmit, () => setDone("Review submitted."));
        }}
      />
      <UnsavedChangesDialog open={dialog === "leave"} onStay={() => setDialog(null)} onLeave={leave} />
    </form>
  );
}
