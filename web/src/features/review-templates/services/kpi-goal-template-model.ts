import {
  PERCENTAGE_TARGET_MAX,
  PERCENTAGE_UNIT,
  type KpiDirection,
} from "@pms/shared-types";

import {
  noMatrix,
  type IndicatorMatrix,
} from "@/features/review-templates/services/indicator-matrix";
import { defaultBorders, followBorders, type Borders, type ScoringBase } from "@/features/review-templates/services/scoring-tiers";

export interface Indicator {
  id: string;
  name: string;
  description: string;
  unit: string;
  direction: KpiDirection;
  target: string;
  weight: string;
  scoreMet: string;
  scoreBelow: string;
  /** The stored matrix: the read-only pages show an older scoring setup from it. */
  matrix: IndicatorMatrix;
  /** The numbers between the five levels of the Scoring Criteria. */
  borders: Borders;
  /** The stored setup is not the five levels: saving replaces it. */
  isOtherScoring: boolean;
}

export interface KpiGoalTemplate {
  name: string;
  position: string;
  description: string;
  indicators: Indicator[];
}

/** What a save asks for. "update" is a published template: it publishes the next version. */
export type SaveIntent = "draft" | "publish" | "update";

export const NUMBER_FIELDS = [
  {
    field: "target",
    label: "Target Value",
    min: 0,
    max: undefined,
    rule: "0 or more",
  },
  {
    field: "weight",
    label: "Weight (%)",
    min: 0,
    max: 100,
    rule: "more than 0 and up to 100",
  },
] as const;

export type NumberFieldSpec = (typeof NUMBER_FIELDS)[number];
export const [TARGET, WEIGHT] = NUMBER_FIELDS;

/** The two scores of an older setup, shown on the read-only pages. */
export const SCORE_MET_LABEL = "Score When Target Is Met";
export const SCORE_BELOW_LABEL = "Score When Target Is Missed";

/** The most a field accepts for this indicator: a percentage target stops at 100. */
export function maxOf(field: NumberFieldSpec["field"], indicator: Indicator): number | undefined {
  if (field === "target" && indicator.unit === PERCENTAGE_UNIT) return PERCENTAGE_TARGET_MAX;
  return NUMBER_FIELDS.find((spec) => spec.field === field)?.max;
}

/** A typed number above the maximum becomes the maximum. */
export function clampToMax(value: string, max: number | undefined): string {
  return max !== undefined && Number(value) > max ? String(max) : value;
}

/** A target the user has not typed yet is treated as zero. */
export function targetOf(indicator: Pick<Indicator, "target">): number {
  const target = Number(indicator.target);
  return Number.isFinite(target) && target >= 0 ? target : 0;
}

/** A new indicator as the design opens it. The two older scores are stored but not used. */
export function newIndicator(id: string): Indicator {
  return {
    id,
    name: "",
    description: "",
    unit: "Percentage",
    direction: "higher_is_better",
    target: "0",
    weight: "0",
    scoreMet: "5",
    scoreBelow: "2",
    matrix: noMatrix(),
    borders: defaultBorders("higher_is_better", 0),
    isOtherScoring: false,
  };
}

const baseOf = (indicator: Indicator): ScoringBase => ({ direction: indicator.direction, target: targetOf(indicator) });

/** The changed indicator. Levels that nobody edited follow a new target or direction. */
export function applyChanges(indicator: Indicator, changes: Partial<Indicator>): Indicator {
  const next = { ...indicator, ...changes };
  if (next.target === indicator.target && next.direction === indicator.direction) return next;
  return { ...next, borders: followBorders(next.borders, baseOf(indicator), baseOf(next)) };
}

/** A copy under its own id: never the saved id, so it is a new indicator that nothing locks. */
export function copyIndicator(indicator: Indicator, id: string): Indicator {
  return { ...indicator, id, isOtherScoring: false };
}
