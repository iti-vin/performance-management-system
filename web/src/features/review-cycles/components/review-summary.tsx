import type { ReviewDetailDto } from "@pms/shared-types";
import { BriefcaseBusinessIcon, CalendarIcon, ClipboardListIcon, RefreshCwIcon, UserRoundIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { StatusBadge } from "@/components/atoms/status-badge";
import { initialsOf } from "@/components/molecules/person-cell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  EVALUATION_STATUS_LABELS,
  EVALUATION_STATUS_TONES,
  EVALUATOR_TYPE_LABELS,
} from "@/constants/domain-labels";
import { formatWorkspaceDate } from "@/utils/workspace-date";

/** A cycle that ended says how it ended. One that has not started is "not active". */
function cycleWords(state: ReviewDetailDto["cycleState"]): string {
  return `The cycle is ${state === "completed" || state === "cancelled" ? state : "not active"}.`;
}

/** What holds the caller back now, or null when nothing does. The page shows it by the actions. */
export function readOnlyReason(review: ReviewDetailDto): string | null {
  const { canEdit, cycleState, state, waitingFor, response, perspective, isAssignedToCaller, isRestricted } = review;
  if (canEdit) {
    return waitingFor
      ? `Waiting for the ${EVALUATOR_TYPE_LABELS[waitingFor]} stage. You can save a draft, and submit after that stage is submitted.`
      : null;
  }
  // The facts card names the cycle alone: whatever holds the reader back, an ended cycle is said here.
  const ended = cycleState === "active" ? "" : ` ${cycleWords(cycleState)}`;
  if ((perspective === "peer" || perspective === "upward") && !isAssignedToCaller) {
    return `The answers of this perspective are anonymous. They show only in the results, pooled.${ended}`;
  }
  if (isRestricted) return `This response is restricted by the review confidentiality settings.${ended}`;
  if (cycleState !== "active") return `${cycleWords(cycleState)} This review cannot be changed.`;
  if (state === "locked") {
    return waitingFor ? `Waiting for the ${EVALUATOR_TYPE_LABELS[waitingFor]} stage.` : "Waiting for an earlier stage.";
  }
  if (state === "submitted" || state === "completed") return "This review is submitted. It cannot be changed.";
  return response?.status === "submitted"
    ? "Only the evaluator can change this review. These are the answers of the last submitted version."
    : "Only the evaluator can change this review. Answers show after it is submitted.";
}

interface Fact {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
}

/**
 * The five facts of a review with stage cards: one row with dividers from 42rem of card, which
 * the review column has at 1440 with the sidebar open. Each fact is as wide as its content plus an
 * equal share of what is left, and starts at the left of that width, one padding after its divider.
 * The row cancels the side padding of the card, so the first fact lines up with the card content.
 * Below that width, the employee stands over two columns.
 */
const ONE_ROW_CLASS =
  "@2xl:-mx-4 @2xl:flex @2xl:items-stretch @2xl:gap-0 @2xl:*:min-w-min @2xl:*:flex-auto @2xl:*:px-4 @2xl:*:not-first:border-s @2xl:*:not-first:border-border";

/** The reviewer and the review type show here only where no stage card names them. */
function factsOf(review: ReviewDetailDto): Fact[] {
  const facts: Fact[] = [
    { label: "Department", value: review.subjectDepartment ?? "Not set", icon: BriefcaseBusinessIcon },
    { label: "Review Cycle", value: review.cycleName, icon: RefreshCwIcon },
    { label: "Due Date", value: <span className="whitespace-nowrap">{formatWorkspaceDate(review.deadline)}</span>, icon: CalendarIcon },
    {
      label: "Status",
      value: review.isOverdue ? (
        <StatusBadge label="Overdue" tone="alert" />
      ) : (
        <StatusBadge label={EVALUATION_STATUS_LABELS[review.state]} tone={EVALUATION_STATUS_TONES[review.state]} />
      ),
    },
  ];
  if (review.stages.length > 0) return facts;
  return [
    ...facts,
    { label: "Reviewer", value: review.evaluatorName, icon: UserRoundIcon },
    { label: "Review Type", value: EVALUATOR_TYPE_LABELS[review.perspective], icon: ClipboardListIcon },
  ];
}

/** Who is reviewed, in which cycle, and where the review stands. */
export function ReviewSummary({ review }: { review: ReviewDetailDto }) {
  return (
    <section aria-label="Review summary" className="grid min-w-0 gap-3">
      <div className="@container min-w-0 rounded-pms-card border border-border bg-card p-4">
        <dl className={`grid min-w-0 grid-cols-1 gap-4 @sm:grid-cols-2 ${review.stages.length > 0 ? ONE_ROW_CLASS : "@xl:grid-cols-4"}`}>
          <div className="col-span-full flex min-w-0 items-center gap-2">
            <Avatar size="lg" aria-hidden="true">
              <AvatarFallback className="bg-(--pms-review-active-surface) font-semibold text-(color:--pms-review-active-ink)">
                {initialsOf(review.subjectName)}
              </AvatarFallback>
            </Avatar>
            <div className="grid min-w-0">
              <dt className="text-pms-label font-normal text-(color:--pms-subtitle)">Employee</dt>
              <dd className="grid min-w-0 wrap-break-word">
                <span className="text-pms-table font-semibold">{review.subjectName}</span>
                {review.subjectPosition && <span className="text-pms-label font-normal text-(color:--pms-subtitle)">{review.subjectPosition}</span>}
              </dd>
            </div>
          </div>
          {factsOf(review).map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex min-w-0 items-center gap-2">
              {Icon && (
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-pms-control bg-(--pms-review-active-surface) text-(color:--pms-review-active-ink)">
                  <Icon className="size-4" />
                </span>
              )}
              <div className="grid min-w-0 gap-0.5">
                <dt className="text-pms-label font-normal text-(color:--pms-subtitle)">{label}</dt>
                {/* A status reads as a pill here, as in the design. */}
                <dd className="text-pms-table font-semibold wrap-break-word *:data-[slot=badge]:rounded-full *:data-[slot=badge]:px-3">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
      {review.reopenReason && <p className="text-pms-body wrap-break-word">{`Reopened by HR: ${review.reopenReason}`}</p>}
    </section>
  );
}
