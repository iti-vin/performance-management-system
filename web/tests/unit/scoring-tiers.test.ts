import { indicatorMatrixErrors, scaleScore } from "@pms/shared-types";
import { describe, expect, it } from "vitest";

import { noMatrix, toMatrixInput } from "@/features/review-templates/services/indicator-matrix";
import {
  bordersOfMatrix,
  defaultBorders,
  followBorders,
  tiersToMatrix,
  type Borders,
} from "@/features/review-templates/services/scoring-tiers";

const scoreAt = (direction: "higher_is_better" | "lower_is_better", borders: Borders, actual: number) => {
  const input = toMatrixInput({ matrix: tiersToMatrix(direction, borders) });
  return scaleScore({ scaleBound: input.scaleBound, scales: input.scales }, actual);
};

describe("scoring tiers", () => {
  it("starts from multiples of the target, with no floating point noise", () => {
    expect(defaultBorders("higher_is_better", 100)).toEqual(["90", "100", "110", "120"]);
    expect(defaultBorders("higher_is_better", 3)).toEqual(["2.7", "3", "3.3", "3.6"]);
    expect(defaultBorders("lower_is_better", 10)).toEqual(["8", "9", "10", "11"]);
  });

  it("gives a target of zero numbers of its own in each direction", () => {
    expect(defaultBorders("higher_is_better", 0)).toEqual(["90", "100", "110", "120"]);
    expect(defaultBorders("lower_is_better", 0)).toEqual(["0", "1", "2", "3"]);
  });

  it("follows a new target or direction only while the borders are the defaults", () => {
    const before = { direction: "higher_is_better" as const, target: 0 };
    const after = { direction: "higher_is_better" as const, target: 50 };

    expect(followBorders(["90", "100", "110", "120"], before, after)).toEqual(["45", "50", "55", "60"]);
    expect(followBorders(["80", "100", "110", "120"], before, after)).toEqual(["80", "100", "110", "120"]);
    expect(followBorders(["45", "50", "55", "60"], after, { direction: "lower_is_better", target: 50 })).toEqual(["40", "45", "50", "55"]);
  });

  it("scores a higher-is-better result as the five levels say", () => {
    const borders: Borders = ["90", "100", "110", "120"];

    expect([125, 120, 110, 100, 90, 89, 0].map((actual) => scoreAt("higher_is_better", borders, actual))).toEqual([5, 5, 4, 3, 2, 1, 1]);
  });

  it("turns the levels around when lower is better", () => {
    const borders: Borders = ["0", "1", "2", "3"];

    expect([0, 1, 2, 3, 4].map((actual) => scoreAt("lower_is_better", borders, actual))).toEqual([5, 4, 3, 2, 1]);
  });

  it("saves a matrix that the shared rules accept", () => {
    for (const direction of ["higher_is_better", "lower_is_better"] as const) {
      const input = toMatrixInput({ matrix: tiersToMatrix(direction, defaultBorders(direction, 100)) });
      expect(indicatorMatrixErrors(input)).toEqual([]);
      expect(input).toMatchObject({ matrixKind: "scale", useForScoring: true });
    }
  });

  it("reads the borders back from its own matrix", () => {
    const borders: Borders = ["45", "50", "55", "60"];

    expect(bordersOfMatrix("higher_is_better", tiersToMatrix("higher_is_better", borders))).toEqual(borders);
    expect(bordersOfMatrix("lower_is_better", tiersToMatrix("lower_is_better", borders))).toEqual(borders);
  });

  it("knows any other scoring setup", () => {
    const tiers = tiersToMatrix("higher_is_better", defaultBorders("higher_is_better", 100));

    const twoRows = { ...tiers, scaleRows: tiers.scaleRows.slice(0, 2) };

    expect(bordersOfMatrix("higher_is_better", noMatrix())).toBeNull();
    expect(bordersOfMatrix("higher_is_better", { ...noMatrix(), kind: "table", columns: ["Criteria"], rows: [[""]] })).toBeNull();
    expect(bordersOfMatrix("higher_is_better", twoRows)).toBeNull();
    expect(bordersOfMatrix("higher_is_better", { ...tiers, scoring: false })).toBeNull();
    expect(bordersOfMatrix("lower_is_better", tiers)).toBeNull();
  });
});
