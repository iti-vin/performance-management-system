/*
 * The five levels of the Scoring Criteria. They are the numeric threshold scale that scores
 * (matrix kind "scale", used for scoring), shown as five fixed rows with four borders between them.
 * The numbers are actual results in the unit of the indicator.
 */
import type { KpiDirection } from "@pms/shared-types";

import { noMatrix, type IndicatorMatrix } from "@/features/review-templates/services/indicator-matrix";

/** Best first, as the screen lists them. */
export const TIERS = [
  { score: 5, label: "Outstanding", note: "Exceeds Target" },
  { score: 4, label: "Above Target", note: "High Performer" },
  { score: 3, label: "On Target", note: "Meets Expectations" },
  { score: 2, label: "Approaching", note: "Needs Improvement" },
  { score: 1, label: "Unsatisfactory", note: "Underperforming" },
] as const;

/** The four numbers between the five levels, from the lowest to the highest. */
export type Borders = [string, string, string, string];

export interface ScoringBase {
  direction: KpiDirection;
  target: number;
}

const FACTORS = { higher_is_better: [0.9, 1, 1.1, 1.2], lower_is_better: [0.8, 0.9, 1, 1.1] } as const;
/** A target of zero has no multiples: the design's numbers, or a count of misses when lower is better. */
const AT_ZERO: Record<KpiDirection, Borders> = { higher_is_better: ["90", "100", "110", "120"], lower_is_better: ["0", "1", "2", "3"] };

const clean = (value: number) => String(Math.round(value * 1_000_000) / 1_000_000);

export function defaultBorders(direction: KpiDirection, target: number): Borders {
  if (!(target > 0)) return [...AT_ZERO[direction]];
  const [first, second, third, fourth] = FACTORS[direction];
  return [clean(target * first), clean(target * second), clean(target * third), clean(target * fourth)];
}

/** New borders for a new target or direction, unless a person already changed them. */
export function followBorders(borders: Borders, from: ScoringBase, to: ScoringBase): Borders {
  const untouched = defaultBorders(from.direction, from.target);
  const isDefault = borders.every((value, index) => value === untouched[index]);
  return isDefault ? defaultBorders(to.direction, to.target) : borders;
}

/** The scores of the rows of the stored scale, in threshold order. */
const scoresOf = (direction: KpiDirection) => (direction === "higher_is_better" ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1]);
const labelOf = (score: number) => TIERS.find((tier) => tier.score === score)!.label;

/**
 * The stored scale of the five levels. Higher is better keeps minimums that start at 0; lower is
 * better keeps maximums, and its last level has no limit.
 */
export function tiersToMatrix(direction: KpiDirection, borders: Borders): IndicatorMatrix {
  const isHigher = direction === "higher_is_better";
  const thresholds = isHigher ? ["0", ...borders] : [...borders, null];
  return {
    ...noMatrix(),
    kind: "scale",
    title: "Scoring criteria",
    bound: isHigher ? "minimum" : "maximum",
    scoring: true,
    scaleRows: scoresOf(direction).map((score, index) => ({
      threshold: thresholds[index] ?? null,
      label: labelOf(score),
      score: String(score),
    })),
  };
}

/** The borders of a stored five-level scale, or null when the indicator is scored another way. */
export function bordersOfMatrix(direction: KpiDirection, matrix: IndicatorMatrix): Borders | null {
  const isHigher = direction === "higher_is_better";
  const bound = isHigher ? "minimum" : "maximum";
  const scores = scoresOf(direction);
  const fits =
    matrix.kind === "scale" &&
    matrix.scoring &&
    matrix.bound === bound &&
    matrix.scaleRows.length === scores.length &&
    matrix.scaleRows.every((row, index) => Number(row.score) === scores[index] && row.label === labelOf(scores[index]!));
  if (!fits) return null;
  const rows = isHigher ? matrix.scaleRows.slice(1) : matrix.scaleRows.slice(0, 4);
  const [first, second, third, fourth] = rows.map((row) => clean(Number(row.threshold)));
  return [first!, second!, third!, fourth!];
}
