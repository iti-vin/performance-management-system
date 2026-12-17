import type { AccomplishmentDetailDto, ResultDetailDto } from "@pms/shared-types";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/molecules/page-header";
import { buttonVariants } from "@/components/ui/button";

import { getCurrentUser } from "@/features/auth/services/current-user";
import { EvaluatorScoringForm } from "@/features/evaluations/components/evaluator-scoring-form";
import { ReviewHistory } from "@/features/evaluations/components/review-history";
import { fromReviewAnswers } from "@/features/evaluations/services/assessment-request";
import { GoalAchievementTable } from "@/features/position-goals/components/goal-achievement-table";
import { getAccomplishment } from "@/features/position-goals/services/accomplishment-reader";
import { ReviewAssessmentHeader } from "@/features/review-cycles/components/review-assessment-header";
import { ReviewListNotice } from "@/features/review-cycles/components/review-list-notice";
import { readOnlyReason, ReviewSummary } from "@/features/review-cycles/components/review-summary";
import { getResult } from "@/features/review-cycles/services/result-reader";
import { formatScore } from "@/features/review-cycles/services/result-words";
import { getReview } from "@/features/review-cycles/services/review-cycle-reader";
import {
  buildReviewListHref,
  parseReviewListParams,
  scopeReviewParams,
  type RawSearchParams,
} from "@/features/review-cycles/services/review-list-params";
import { saveReviewDraft, submitReview } from "@/features/review-cycles/services/review-response";
import { ASSESSMENT_LABELS } from "@/constants/domain-labels";
import type { ApiReadResult } from "@/services/api-read";

export const REVIEW_TITLE = "Review Details";

export interface ReviewContentProps {
  params: Promise<{ "assignment-id": string }>;
  searchParams: Promise<RawSearchParams>;
}

/**
 * The scores of the indicators, from the result of the participant. The result API decides who
 * reads it: before that it answers "not found", which reads as a score still to come.
 */
function scoresOf(result: ApiReadResult<ResultDetailDto> | null) {
  if (result?.kind !== "ok") {
    return { scores: new Map<string, string>(), noScore: result?.kind === "not_found" ? "Pending" : "Unavailable" };
  }
  const scored = result.data.goals?.indicators.flatMap(({ indicatorId, score }) =>
    score === null ? [] : [[indicatorId, formatScore(score)] as const],
  );
  return { scores: new Map(scored), noScore: formatScore(null) };
}

interface GoalsReportProps {
  report: ApiReadResult<AccomplishmentDetailDto>;
  result: ApiReadResult<ResultDetailDto> | null;
}

/** The KPI template of the report and what each indicator reached, or why they are not here. */
function GoalsReport({ report, result }: GoalsReportProps) {
  if (report.kind !== "ok") {
    return <p className="text-pms-body text-muted-foreground">The goals table could not be loaded. Open Goals to see the report.</p>;
  }
  const { kpiTemplateName, kpiTemplateDescription } = report.data;
  return (
    <>
      <div className="grid min-w-0 gap-1">
        <h3 className="text-pms-table font-semibold wrap-break-word">{kpiTemplateName ?? "KPI goals"}</h3>
        {kpiTemplateDescription && (
          <p className="max-w-pms-copy text-pms-table wrap-break-word text-(color:--pms-subtitle)">{kpiTemplateDescription}</p>
        )}
      </div>
      <GoalAchievementTable detail={report.data} {...scoresOf(result)} />
    </>
  );
}

/**
 * One review: its summary from the cycles feature, its form from the evaluations feature, and the
 * goals from the position goals feature, joined here because a feature does not import another one. The API decides what the caller
 * may read and change.
 */
export async function ReviewContent({ params, searchParams }: ReviewContentProps) {
  const [{ "assignment-id": assignmentId }, raw, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  const result = await getReview(assignmentId);
  if (result.kind === "not_found") notFound();
  if (result.kind !== "ok") {
    return (
      <>
        <PageHeader title={REVIEW_TITLE} />
        <ReviewListNotice kind={result.kind} />
      </>
    );
  }

  const review = result.data;
  // The way back is rebuilt from the list filters, never taken from the URL as an address.
  const isAdmin = user?.role === "ADMIN";
  const cameFromCycle = isAdmin && raw.from === "cycle";
  const backHref = cameFromCycle
    ? `/review-cycles/${review.cycleId}?tab=progress`
    : buildReviewListHref(scopeReviewParams(parseReviewListParams(raw), user?.role));
  // The review names the report that the caller may open; the report API decides what it shows.
  const report = review.goals ? await getAccomplishment(review.goals.accomplishmentId) : null;
  // The review of another stage keeps the list state of this one, so that Back returns to it.
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) for (const one of [value ?? []].flat()) query.append(key, one);
  const stageHref = (id: string) => `/reviews/${id}${query.size > 0 ? `?${query}` : ""}`;
  // The report names the participant, whose result holds the scores.
  const scored = report?.kind === "ok" ? await getResult(report.data.participantId) : null;

  return (
    <EvaluatorScoringForm
      key={assignmentId}
      sections={review.sections}
      initialAnswers={fromReviewAnswers(review.response?.answers ?? [])}
      isEditable={review.canEdit}
      isRestricted={review.isRestricted}
      isSubmitBlocked={review.waitingFor !== null}
      backHref={backHref}
      backLabel={cameFromCycle ? "Back to Cycle" : undefined}
      header={
        // The header stays while the review scrolls: it says which assessment this is, and of whom.
        <PageHeader
          title={REVIEW_TITLE}
          description={`${ASSESSMENT_LABELS[review.perspective]} · ${review.subjectName}`}
          actions={review.resultId && (
            <Link
              href={`/reviews/results/${review.resultId}`}
              prefetch={false}
              className={buttonVariants({ className: "min-h-pms-touch rounded-pms-control" })}
            >
              View Results
            </Link>
          )}
        />
      }
      summary={
        <>
          <ReviewSummary review={review} />
          <ReviewAssessmentHeader review={review} hrefOf={stageHref} goalsContent={report && <GoalsReport report={report} result={scored} />} />
        </>
      }
      history={<ReviewHistory sections={review.sections} history={review.history} />}
      progressTitle={ASSESSMENT_LABELS[review.perspective]}
      note={readOnlyReason(review)}
      initialFeedback={review.response?.writtenFeedback ?? ""}
      hasAnswers={review.response !== null}
      onSave={saveReviewDraft.bind(null, assignmentId)}
      onSubmit={submitReview.bind(null, assignmentId)}
    />
  );
}
