import { PERCENTAGE_UNIT, indicatorMatrixErrors } from "@pms/shared-types";

import {
  NUMBER_FIELDS,
  maxOf,
  type KpiGoalTemplate,
  type SaveIntent,
} from "@/features/review-templates/services/kpi-goal-template-model";
import { toMatrixInput } from "@/features/review-templates/services/indicator-matrix";
import { tiersToMatrix } from "@/features/review-templates/services/scoring-tiers";

export const POSITION_ID = "template-position";
export const DESCRIPTION_ID = "template-description";
export const ADD_INDICATOR_ID = "add-indicator";

/** The weights of the indicators, added. A weight left blank counts as zero. */
export function totalWeightOf(template: KpiGoalTemplate): number {
  return template.indicators.reduce(
    (sum, item) => sum + Number(item.weight),
    0,
  );
}

interface KpiTemplateErrorsInput {
  template: KpiGoalTemplate;
  positions: readonly { value: string; label: string }[];
  /** The indicators a published template already has: their unit and direction are fixed. */
  lockedIds: ReadonlySet<string>;
  intent: SaveIntent;
}

/**
 * The problems of a template by control id, in page order, so the first key is the first control
 * to focus. The API checks the same rules again.
 */
export function kpiTemplateErrors({ template, positions, lockedIds, intent }: KpiTemplateErrorsInput) {
  const totalWeight = totalWeightOf(template);
  const messages: Record<string, string> = {};
  // In page order, so the first message is the first control to focus.
  if (!template.name.trim()) {
    messages["template-name"] = "Enter a template name.";
  }
  if (!template.description.trim()) {
    messages[DESCRIPTION_ID] = "Enter a description.";
  }
  if (!positions.some((position) => position.value === template.position)) {
    messages[POSITION_ID] = "Choose an applicable position.";
  }
  // The API checks every indicator on a draft too, so the form does as well.
  if (!template.indicators.length) {
    messages[ADD_INDICATOR_ID] = "Add at least one KPI indicator.";
  }
  for (const [index, indicator] of template.indicators.entries()) {
    const label = `Indicator ${index + 1}`;
    if (!indicator.name.trim()) {
      messages[`${indicator.id}-name`] = `${label}: enter a name.`;
    }
    // A saved indicator of a published template cannot change its unit, so it cannot fix a blank one.
    if (!indicator.unit.trim() && !lockedIds.has(indicator.id)) {
      messages[`${indicator.id}-unit`] = `${label}: enter a unit.`;
    }
    for (const {
      field,
      label: fieldLabel,
      min,
      rule,
    } of NUMBER_FIELDS) {
      const value = Number(indicator[field]);
      const limit = maxOf(field, indicator);
      if (
        !indicator[field].trim() ||
        !Number.isFinite(value) ||
        value < min ||
        (limit !== undefined && value > limit) ||
        (field === "weight" && value === 0)
      ) {
        messages[`${indicator.id}-${field}`] =
          field === "target" && limit !== undefined
            ? `${label}: ${fieldLabel} must be from 0 to ${limit} when the unit is ${PERCENTAGE_UNIT}.`
            : `${label}: ${fieldLabel} must be ${rule}.`;
      }
    }
    // The rules of the scale are the API's, so levels the form accepts are levels the API accepts.
    const levels = toMatrixInput({ matrix: tiersToMatrix(indicator.direction, indicator.borders) });
    if (indicatorMatrixErrors(levels).length > 0) {
      messages[`${indicator.id}-tiers`] = `${label}: enter four different numbers that rise from level to level.`;
    }
  }
  if (
    template.indicators.length > 0 &&
    intent !== "draft" &&
    Math.abs(totalWeight - 100) > 0.01 &&
    !template.indicators.some((item) => messages[item.id + "-weight"])
  ) {
    const difference = Number(Math.abs(100 - totalWeight).toFixed(2));
    messages["total-weight"] =
      totalWeight < 100
        ? `Allocate the remaining ${difference}% before publishing.`
        : `Reduce the total by ${difference}% before publishing.`;
  }
  return messages;
}
