import type { ImprovementPlanDto, ImprovementPlanWeekDto } from "@pms/shared-types";

function isWeekMet({ assessment, direction, targetValue }: ImprovementPlanWeekDto): boolean {
  if (!assessment) return false;
  const { outcome, verifiedActual } = assessment;
  if (outcome === "met") return true;
  if (outcome !== "missed" || targetValue === null || verifiedActual === null) return false;
  if (direction === "higher_is_better") return verifiedActual >= targetValue;
  return direction === "lower_is_better" && verifiedActual <= targetValue;
}

/** Mirrors the close gate for the staff header. The API rechecks it under the plan lock. */
export function finalOutcomeOf({ state, weeks, sources, isReferralReviewRequired }: ImprovementPlanDto) {
  if (state !== "active" || weeks.length === 0 || weeks.some((week) => week.assessment === null)) return null;
  if (isReferralReviewRequired || sources.some((source) => !source.coveredByWeekId && !source.exclusionReason)) return null;

  // Only the last week of each follow-up chain decides whether that target was met.
  const followedWeeks = new Set(weeks.map((week) => week.followUpOfWeekId));
  return { hasUnmetLatestWeek: weeks.some((week) => !followedWeeks.has(week.weekId) && !isWeekMet(week)) };
}
