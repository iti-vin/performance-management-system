import {
  idSchema,
  saveBehavioralTemplateRequestSchema,
  saveGoalTemplateRequestSchema,
} from "@pms/shared-types";

import { hasChoices, type BehavioralTemplate } from "@/features/review-templates/services/behavioral-template-state";
import type { KpiGoalTemplate } from "@/features/review-templates/services/kpi-goal-template-model";
import { toMatrixInput } from "@/features/review-templates/services/indicator-matrix";
import { tiersToMatrix } from "@/features/review-templates/services/scoring-tiers";

/**
 * Editor drafts to API request bodies. Use `safeParse` results: a draft can be
 * incomplete, and the caller decides what to show.
 */

export function toSaveBehavioralTemplateRequest(template: BehavioralTemplate) {
  return saveBehavioralTemplateRequestSchema.safeParse({
    name: template.name,
    description: template.description,
    category: template.category,
    reviewType: template.reviewType,
    sections: template.sections.map((section) => ({
      title: section.name,
      questions: section.questions.map((question) => ({
        prompt: question.title,
        description: question.description,
        questionType: question.type,
        isRequired: question.required,
        allowNotObserved: question.type === "rating_scale" ? question.notObserved : null,
        choiceOptions:
          hasChoices(question.type)
            ? question.choices
                .map((choice) => choice.trim())
                .filter(Boolean)
                .map((label) => ({ label }))
            : [],
      })),
    })),
  });
}

/** `template.position` is the position name from the select. An empty value is company-wide. */
export function toSaveGoalTemplateRequest(
  template: KpiGoalTemplate,
  options: { keepIds?: boolean } = {},
) {
  return saveGoalTemplateRequestSchema.safeParse({
    name: template.name,
    description: template.description,
    position: template.position.trim() === "" ? null : template.position.trim(),
    indicators: template.indicators.map((indicator) => ({
      // Only an indicator that came from the server has a real id: a new one is "indicator-2".
      indicatorId:
        options.keepIds && idSchema.safeParse(indicator.id).success ? indicator.id : undefined,
      name: indicator.name,
      description: indicator.description,
      unit: indicator.unit,
      direction: indicator.direction,
      target: Number(indicator.target),
      weight: Number(indicator.weight),
      scoreTargetMet: Number(indicator.scoreMet),
      scoreBelowTarget: Number(indicator.scoreBelow),
      // The five levels as the scale that scores: the same shape the API checks.
      ...toMatrixInput({ matrix: tiersToMatrix(indicator.direction, indicator.borders) }),
    })),
  });
}
