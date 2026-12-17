import { describe, expect, it } from "vitest";
import { improvementPlanDtoSchema, type ImprovementPlanDto } from "@pms/shared-types";

import { finalOutcomeOf } from "@/features/pip/services/final-outcome";
import { planListSchema, planViewSchema } from "@/features/pip/services/pip-reader";

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

const staffRow = {
  planId: guid(251),
  employeeId: guid(27),
  company: "Acme",
  origin: "manual",
  state: "active",
  title: "Quality plan",
  enrollmentReason: "Below target.",
  isReferralReviewRequired: false,
  completionNote: null,
  cancelReason: null,
  linkedEvaluationSnapshotId: null,
  createdBy: guid(25),
  createdAt: "2026-12-01T00:00:00.000Z",
  acknowledgedAt: null,
  closedAt: null,
};
/** The caller's own plan: the API leaves out the company and the author. */
const subjectRow = Object.fromEntries(Object.entries(staffRow).filter(([key]) => key !== "company" && key !== "createdBy"));
const assessment = {
  assessmentId: guid(291),
  weekId: guid(271),
  updateId: null,
  assessorId: guid(26),
  outcome: "met",
  verifiedActual: "1",
  remarks: "Checked.",
  missedReason: null,
  assessedAt: "2026-11-11T00:00:00.000Z",
};
const week = {
  weekId: guid(271),
  planId: guid(251),
  sourceId: null,
  focus: "Defect leakage",
  goalDescription: "Add a gate.",
  actions: null,
  support: null,
  targetValue: "1",
  unit: "defect",
  direction: "lower_is_better",
  startDate: "2026-11-04",
  endDate: "2026-11-10",
  status: "completed",
  followUpOfWeekId: null,
  followUpReason: null,
  assessmentReasonMissed: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  update: null,
};

describe("the PIP reader", () => {
  it("reads a list that mixes staff rows and the caller's own plan", () => {
    const metrics = { totalWeeks: 1, assessedWeeks: 1, periodStart: "2026-11-04",
      periodEnd: "2026-11-10", referralCount: 0, hasWeekAwaitingAssessment: false };
    const parsed = planListSchema.safeParse([{ ...staffRow, ...metrics }, { ...subjectRow, ...metrics }]);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.[0]).toMatchObject(metrics);
    expect(parsed.data?.[0]).not.toHaveProperty("createdBy");
    expect(parsed.data?.map((row) => row.planId)).toEqual([guid(251), guid(251)]);
  });

  it("chooses the staff view when the API sends the company, and the employee view when it does not", () => {
    const staff = planViewSchema.parse({ ...staffRow, sources: [], weeks: [{ ...week, assessment }] });
    const employee = planViewSchema.parse({
      ...subjectRow,
      sources: [],
      weeks: [{ ...week, assessment: { ...assessment, assessorId: undefined } }],
    });

    expect(staff.viewer).toBe("staff");
    expect(employee.viewer).toBe("employee");
  });

  it("refuses a staff body that breaks its contract, instead of showing it as the employee view", () => {
    // `createdBy` is staff only: the employee schema would drop it and accept the rest.
    const broken = { ...staffRow, createdBy: "not-a-guid", sources: [], weeks: [] };
    expect(planViewSchema.safeParse(broken).success).toBe(false);
  });

  it("parses only numeric summary fields for staff and drops summaries from the employee view", () => {
    const cycleId = guid(141);
    const summary = { goalsComponentScore: 3.15, indicatorCount: 3, belowTargetCount: 2 };
    const evaluationSummaries = { [cycleId]: { ...summary, evidenceJson: { private: true } } };
    const detail = { sources: [], weeks: [], evaluationSummaries };
    expect(planViewSchema.parse({ ...staffRow, ...detail }).plan).toHaveProperty("evaluationSummaries", { [cycleId]: summary });
    expect(planViewSchema.parse({ ...subjectRow, ...detail }).plan).not.toHaveProperty("evaluationSummaries");
  });
});

describe("finalOutcomeOf", () => {
  const ready = improvementPlanDtoSchema.parse({ ...staffRow, sources: [], weeks: [{ ...week, assessment }] });
  const assessed = ready.weeks[0]!;
  const source = {
    sourceId: guid(261), planId: ready.planId, cycleId: guid(141), indicatorId: guid(62),
    frozenActual: 3, frozenTarget: 2, direction: "lower_is_better", unit: "count",
    score: 2, matrixCriteriaJson: null, coveredByWeekId: null, exclusionReason: null, isReferralReviewed: true,
  };

  it.each<{ blocker: string; changes: Partial<ImprovementPlanDto> }>([
    { blocker: "non-active plan", changes: { state: "completed" } },
    { blocker: "no weeks", changes: { weeks: [] } },
    { blocker: "unassessed week", changes: { weeks: [{ ...assessed, assessment: null }] } },
    { blocker: "uncovered source", changes: { sources: [source] } },
    { blocker: "pending referral review", changes: { isReferralReviewRequired: true } },
  ])("returns no outcome for $blocker", ({ changes }) => {
    expect(finalOutcomeOf({ ...ready, ...changes })).toBeNull();
  });

  it("accepts covered and excluded sources without relying on the list's week counts", () => {
    expect(finalOutcomeOf({
      ...ready, sources: [
        { ...source, coveredByWeekId: assessed.weekId },
        { ...source, sourceId: guid(262), exclusionReason: "Role changed." },
      ],
    })).toEqual({ hasUnmetLatestWeek: false });
  });

  it.each([
    { direction: "higher_is_better", actual: 2, target: 2, unmet: false },
    { direction: "higher_is_better", actual: 1, target: 2, unmet: true },
    { direction: "lower_is_better", actual: 0, target: 2, unmet: false },
    { direction: "lower_is_better", actual: 3, target: 2, unmet: true },
    { direction: "lower_is_better", actual: null, target: 2, unmet: true },
    { direction: "lower_is_better", actual: 0, target: null, unmet: true },
    { direction: null, actual: 0, target: 2, unmet: true },
  ])("checks a missed assessment with $direction, actual $actual, target $target", ({ direction, actual, target, unmet }) => {
    const missed = { ...assessed, direction, targetValue: target,
      assessment: { ...assessed.assessment!, outcome: "missed" as const, verifiedActual: actual } };
    expect(finalOutcomeOf({ ...ready, weeks: [missed] })).toEqual({ hasUnmetLatestWeek: unmet });
  });
});
