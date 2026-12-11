import { describe, expect, it } from "vitest";
import {
  clampToMax,
  maxOf,
  newIndicator,
  targetOf,
} from "@/features/review-templates/services/kpi-goal-template-model";

describe("targetOf", () => {
  it("reads the target as a number", () => {
    expect(targetOf({ target: "12.5" })).toBe(12.5);
    expect(targetOf({ target: "0" })).toBe(0);
  });

  it("treats a blank, negative, or non-numeric target as zero", () => {
    expect(targetOf({ target: "" })).toBe(0);
    expect(targetOf({ target: "-3" })).toBe(0);
    expect(targetOf({ target: "abc" })).toBe(0);
    expect(targetOf({ target: "Infinity" })).toBe(0);
  });
});

describe("maxOf", () => {
  it("stops a percentage target at 100 and leaves another unit without a limit", () => {
    expect(maxOf("target", { ...newIndicator("i"), unit: "Percentage" })).toBe(100);
    expect(maxOf("target", { ...newIndicator("i"), unit: "Count" })).toBeUndefined();
  });

  it("gives the fixed limit of the weight, whatever the unit", () => {
    expect(maxOf("weight", { ...newIndicator("i"), unit: "Count" })).toBe(100);
  });
});

describe("clampToMax", () => {
  it("turns a number above the maximum into the maximum", () => {
    expect(clampToMax("150", 100)).toBe("100");
  });

  it("keeps a number at or below the maximum, as typed", () => {
    expect(clampToMax("100", 100)).toBe("100");
    expect(clampToMax("12.50", 100)).toBe("12.50");
  });

  it("keeps the text when there is no maximum", () => {
    expect(clampToMax("5000", undefined)).toBe("5000");
  });
});
