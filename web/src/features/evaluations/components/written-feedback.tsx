import { REVIEW_TEXT_MAX_LENGTH } from "@pms/shared-types";
import { MessageSquareTextIcon } from "lucide-react";

import { SectionCard } from "@/components/molecules/section-card";
import { Textarea } from "@/components/ui/textarea";
import { ANSWER_BOX_CLASS } from "@/features/evaluations/components/review-question-field";

interface WrittenFeedbackProps {
  isEditable: boolean;
  /** The caller holds the saved answers, so an empty text means that none was written. */
  hasAnswers: boolean;
  value: string;
  onChange: (value: string) => void;
}

/** The free text of the review (the sample calls it Written Feedback). Withheld answers show no card. */
export function WrittenFeedback({ isEditable, hasAnswers, value, onChange }: WrittenFeedbackProps) {
  if (!isEditable && !value && !hasAnswers) return null;
  return (
    <SectionCard title="Written Feedback" icon={MessageSquareTextIcon} description={isEditable ? "Optional" : undefined}>
      {isEditable ? (
        <div className="grid min-w-0">
          <label htmlFor="written-feedback" className="sr-only">
            Written Feedback (optional)
          </label>
          <Textarea
            id="written-feedback"
            maxLength={REVIEW_TEXT_MAX_LENGTH}
            className="min-h-24 rounded-pms-control bg-muted"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      ) : value ? (
        <p className={ANSWER_BOX_CLASS}>{value}</p>
      ) : (
        <p className="text-pms-body text-muted-foreground">No written feedback.</p>
      )}
    </SectionCard>
  );
}
