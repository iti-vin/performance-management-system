import { indicatorMatrixErrors } from "@pms/shared-types";
import { describe, expect, it } from "vitest";
import { noMatrix, toMatrixInput, type IndicatorMatrix } from "@/features/review-templates/services/indicator-matrix";

const scale = (bound: "minimum" | "maximum", thresholds: (string | null)[]): IndicatorMatrix => ({
  ...noMatrix(),
  kind: "scale",
  title: "Scale",
  bound,
  scaleRows: thresholds.map((threshold, index) => ({ threshold, label: `Level ${index + 1}`, score: String(index + 1) })),
});

describe("toMatrixInput", () => {
  it("flattens a minimum scale: the threshold is the lower bound", () => {
    const input = toMatrixInput({ matrix: scale("minimum", ["0", "90"]) });

    expect(input).toMatchObject({ matrixKind: "scale", scaleBound: "minimum", useForScoring: false });
    expect(input.scales).toEqual([
      { lowerBound: 0, upperBound: null, label: "Level 1", score: 1 },
      { lowerBound: 90, upperBound: null, label: "Level 2", score: 2 },
    ]);
    expect(indicatorMatrixErrors(input)).toEqual([]);
  });

  it("flattens a maximum scale: the threshold is the upper bound, and the final row has none", () => {
    const input = toMatrixInput({ matrix: scale("maximum", ["10", null]) });

    expect(input.scales).toEqual([
      { lowerBound: null, upperBound: 10, label: "Level 1", score: 1 },
      { lowerBound: null, upperBound: null, label: "Level 2", score: 2 },
    ]);
    expect(indicatorMatrixErrors(input)).toEqual([]);
  });

  it("flattens a reference table, and never scores from it", () => {
    const matrix: IndicatorMatrix = { ...noMatrix(), kind: "table", title: "Table", columns: ["Criteria"], rows: [[""]], scoring: true };

    expect(toMatrixInput({ matrix })).toMatchObject({
      matrixKind: "table",
      useForScoring: false,
      matrixColumns: [{ label: "Criteria" }],
      matrixRows: [{ cells: [""] }],
    });
  });

  it("keeps a half-typed threshold as an invalid number, so the rules reject it", () => {
    expect(indicatorMatrixErrors(toMatrixInput({ matrix: scale("minimum", ["0", ""]) })).length).toBeGreaterThan(0);
  });
});
