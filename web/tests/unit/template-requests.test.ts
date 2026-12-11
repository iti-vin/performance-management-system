import { describe, expect, it } from "vitest";
import type { KpiGoalTemplate } from "@/features/review-templates/services/kpi-goal-template-model";
import { noMatrix } from "@/features/review-templates/services/indicator-matrix";
import { toSaveGoalTemplateRequest } from "@/features/review-templates/services/template-requests";

const TEMPLATE: KpiGoalTemplate = {
  name: "  Software Engineer Performance Goals ",
  description: " Position targets ",
  position: "Software Engineer",
  indicators: [
    {
      id: "indicator-1",
      name: "Delivery rate",
      description: "",
      unit: "Percentage",
      direction: "higher_is_better",
      target: "90",
      weight: "100",
      scoreMet: "5",
      scoreBelow: "3.5",
      matrix: noMatrix(),
      borders: ["81", "90", "99", "108"],
      isOtherScoring: true,
    },
  ],
};

describe("toSaveGoalTemplateRequest", () => {
  it("sends the template name and description with the position and indicators", () => {
    const result = toSaveGoalTemplateRequest(TEMPLATE);

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      name: "Software Engineer Performance Goals",
      description: "Position targets",
      position: "Software Engineer",
    });
    expect(result.data?.indicators[0]).toMatchObject({ scoreBelowTarget: 3.5 });
  });

  it("sends the five levels as the scale that scores, whatever setup the indicator had before", () => {
    const [indicator] = toSaveGoalTemplateRequest(TEMPLATE).data!.indicators;

    expect(indicator).toMatchObject({ matrixKind: "scale", matrixTitle: "Scoring criteria", scaleBound: "minimum", useForScoring: true });
    expect(indicator!.scales.map((row) => [row.lowerBound, row.score])).toEqual([[0, 1], [81, 2], [90, 3], [99, 4], [108, 5]]);
  });

  it("refuses levels out of order instead of sending them", () => {
    const [first] = TEMPLATE.indicators;
    const broken = { ...TEMPLATE, indicators: [{ ...first!, borders: ["90", "80", "99", "108"] as [string, string, string, string] }] };

    expect(toSaveGoalTemplateRequest(broken).success).toBe(false);
  });

  it("reports a missing name instead of sending the draft", () => {
    const result = toSaveGoalTemplateRequest({ ...TEMPLATE, name: "   " });

    expect(result.success).toBe(false);
  });
});
