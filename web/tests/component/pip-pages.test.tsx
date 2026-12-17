import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PlanContent } from "@/app/(workspace)/pip/[plan-id]/plan-content";
import { EnrollmentContent } from "@/app/(workspace)/pip/enroll/page";
import { metadata as addWeekMetadata } from "@/app/(workspace)/pip/[plan-id]/weeks/new/page";
import { PlanningPageContent } from "@/features/pip/components/planning-page-content";
import { payloadOf } from "../utils/payload";
import { PlanDetail } from "@/features/pip/components/plan-detail";
import { PipContent } from "@/app/(workspace)/pip/pip-content";

const { redirect, notFound, replaceRoute, savePlanning, getCurrentUser, getPlans, getPlan, getPlanHistory, getScopedEmployees, activatePlan, closePlan, cancelPlan } = vi.hoisted(() => ({
  redirect: vi.fn((path: string) => { throw new Error(`REDIRECT ${path}`); }),
  closePlan: vi.fn(),
  savePlanning: vi.fn(),
  replaceRoute: vi.fn(),
  cancelPlan: vi.fn(),
  activatePlan: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  getCurrentUser: vi.fn(),
  getPlans: vi.fn(),
  getPlan: vi.fn(),
  getPlanHistory: vi.fn(),
  getScopedEmployees: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect, notFound, useRouter: () => ({ replace: replaceRoute, back: vi.fn() }) }));
vi.mock("@/features/auth/services/current-user", () => ({ getCurrentUser }));
vi.mock("@/features/pip/services/pip-reader", () => ({ getPlans, getPlan, getPlanHistory, getScopedEmployees }));
vi.mock("@/features/pip/services/pip-actions", () => ({
  enrollPlan: vi.fn(),
  getEnrollmentEvaluations: vi.fn(),
  savePlanning,
  planWeek: vi.fn(),
  updateWeek: vi.fn(),
  excludeSource: vi.fn(),
  restoreSource: vi.fn(),
  reviewReferral: vi.fn(),
  activatePlan,
  acknowledgePlan: vi.fn(),
  saveProgress: vi.fn(),
  returnUpdate: vi.fn(),
  assessWeek: vi.fn(),
  closePlan,
  cancelPlan,
}));

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [EMPLOYEE, OTHER] = [guid(27), guid(28)];
const account = (role: "ADMIN" | "MANAGER" | "USER", employeeCode: string | null = null) => ({ userId: "1", email: null, username: role.toLowerCase(), role, employeeCode });
const ok = <Data,>(data: Data) => ({ kind: "ok" as const, data });

const summary = (planId: string, state: string, extra: object = {}) => ({
  planId,
  employeeId: EMPLOYEE,
  origin: "manual" as const,
  state,
  title: `Plan ${planId.slice(-3)}`,
  enrollmentReason: "Below target.",
  isReferralReviewRequired: false,
  completionNote: null,
  cancelReason: null,
  linkedEvaluationSnapshotId: null,
  totalWeeks: 0, assessedWeeks: 0, periodStart: null, periodEnd: null,
  referralCount: 0, hasWeekAwaitingAssessment: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  acknowledgedAt: null,
  closedAt: null,
  ...extra,
});
const person = (employeeId: string, firstName: string) => ({
  employeeId,
  code: "ITI-003",
  firstName,
  lastName: "Cruz",
  department: "Engineering",
  position: "Engineer",
  status: "active" as const,
  activeCount: 0,
  pastCount: 0,
});
const week = (weekId: string, startDate: string, endDate: string, status: string, extra: object = {}) => ({
  weekId,
  planId: guid(251),
  sourceId: null,
  focus: `Focus ${weekId.slice(-3)}`,
  goalDescription: "Add a smoke test gate.",
  actions: "Write the gate.",
  support: "QA pairing.",
  targetValue: 1,
  unit: "defect",
  direction: "lower_is_better",
  startDate,
  endDate,
  status,
  followUpOfWeekId: null,
  followUpReason: null,
  assessmentReasonMissed: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  update: null,
  assessment: null,
  ...extra,
});
const assessment = {
  assessmentId: guid(291), weekId: guid(271), updateId: guid(281), outcome: "met", verifiedActual: 1,
  remarks: "Checked the log.", missedReason: null, assessedAt: "2026-11-11T00:00:00.000Z",
};
const assessedWeek = () => ({
  ...week(guid(271), "2026-11-04", "2026-11-10", "completed", {
    update: { updateId: guid(281), weekId: guid(271), employeeId: EMPLOYEE, status: "submitted", progressActual: 1, remarks: "Gate in place.", returnedReason: null, submittedAt: "2026-11-10T00:00:00.000Z", updatedAt: null },
  }),
  assessment,
});
const detail = (extra: object = {}) => ({
  ...summary(guid(251), "active"),
  sources: [
    {
      sourceId: guid(261),
      planId: guid(251),
      cycleId: guid(141),
      indicatorId: guid(62),
      frozenActual: 3,
      frozenTarget: 2,
      direction: "lower_is_better",
      unit: "count",
      score: 2,
      matrixCriteriaJson: null,
      coveredByWeekId: null,
      exclusionReason: "Role changed.",
      isReferralReviewed: true,
    },
  ],
  weeks: [
    assessedWeek(),
    week(guid(272), "2026-12-07", "2026-12-13", "pending"),
  ],
  ...extra,
});
const params = Promise.resolve({ "plan-id": guid(251) });

beforeEach(() => {
  getScopedEmployees.mockResolvedValue(ok([person(EMPLOYEE, "Ana"), person(OTHER, "Ben")]));
  getPlanHistory.mockResolvedValue(ok([]));
});

describe("PipContent", () => {
  it("routes staff to the manual enrollment page", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    render(await PipContent());
    expect(screen.getByRole("link", { name: "Manual Enrollment" })).toHaveAttribute("href", "/pip/enroll");
  });

  it("shows an employee their own plans, with no employee column and no masterlist read", async () => {
    getCurrentUser.mockResolvedValue(account("USER"));
    getPlans.mockResolvedValue(ok([summary(guid(251), "active")]));

    render(await PipContent());

    expect(screen.getByRole("heading", { name: "My Plans" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Plan 251" })).toHaveAttribute("href", `/pip/${guid(251)}`);
    expect(screen.getByText("Active")).toBeVisible();
    expect(screen.queryByRole("columnheader", { name: "Employee" })).toBeNull();
    expect(getScopedEmployees).not.toHaveBeenCalled();
  });

  it("shows the staff register with no count cards, and paginates it", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([
      summary(guid(251), "awaiting_planning", { origin: "automatic", referralCount: 2 }),
      summary(guid(252), "completed", { employeeId: OTHER }),
      summary(guid(253), "active", {
        totalWeeks: 3, assessedWeeks: 1, periodStart: "2026-12-01",
        periodEnd: "2026-12-21", hasWeekAwaitingAssessment: true,
      }),
      ...Array.from({ length: 9 }, (_, index) => summary(guid(260 + index), "draft")),
    ]));
    const user = userEvent.setup();
    render(await PipContent());

    expect(screen.queryAllByRole("term")).toHaveLength(0);
    for (const count of ["Active Plans", "Awaiting Assessment", "Closed Plans"]) expect(screen.queryByText(count)).toBeNull();
    expect(screen.getByText("Automatic (2 Referrals)")).toBeVisible();
    expect(screen.getByText("1 / 3 Assessed")).toBeVisible();
    expect(screen.getByText("Dec 1 - Dec 21, 2026")).toBeVisible();
    expect(screen.getAllByRole("row")).toHaveLength(11);
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  /** Three plans whose order differs by column, and whose real order differs from the order of the printed words. */
  async function renderSortable() {
    const THIRD = guid(29);
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getScopedEmployees.mockResolvedValue(ok([person(EMPLOYEE, "Ana"), person(OTHER, "Ben"), person(THIRD, "Carl")]));
    getPlans.mockResolvedValue(ok([
      summary(guid(253), "active", {
        employeeId: THIRD, title: "Bravo", origin: "automatic", referralCount: 1,
        totalWeeks: 12, assessedWeeks: 3, periodStart: "2026-11-20", periodEnd: "2026-12-03",
      }),
      summary(guid(251), "completed", {
        title: "Charlie", totalWeeks: 2, assessedWeeks: 2, periodStart: "2026-12-01", periodEnd: "2026-12-21",
      }),
      summary(guid(252), "awaiting_planning", { employeeId: OTHER, title: "Alpha", origin: "automatic", referralCount: 2 }),
    ]));
    render(await PipContent());
    return userEvent.setup();
  }

  const shownNames = () =>
    within(screen.getByRole("table", { name: "Performance improvement plans" }))
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getByRole("link").textContent!.replace(" Cruz", ""));

  it.each([
    ["Employee Name", ["Ana", "Ben", "Carl"], ["Carl", "Ben", "Ana"]],
    ["Plan", ["Ben", "Carl", "Ana"], ["Ana", "Carl", "Ben"]],
    ["Enrollment", ["Carl", "Ben", "Ana"], ["Ana", "Ben", "Carl"]],
    // By the assessed share: a plan with no week stays last both ways.
    ["Weekly Progress", ["Carl", "Ana", "Ben"], ["Ana", "Carl", "Ben"]],
    // By the start day: "Not Scheduled" stays last both ways.
    ["Period", ["Carl", "Ana", "Ben"], ["Ana", "Carl", "Ben"]],
    // By the life of a plan, not by the word of the status.
    ["Status", ["Ben", "Carl", "Ana"], ["Ana", "Carl", "Ben"]],
  ])("sorts the register by %s both ways", async (heading, ascending, descending) => {
    const user = await renderSortable();
    expect(shownNames()).toEqual(["Carl", "Ana", "Ben"]);

    await user.click(screen.getByRole("button", { name: heading }));
    expect(shownNames()).toEqual(ascending);
    await user.click(screen.getByRole("button", { name: heading }));
    expect(shownNames()).toEqual(descending);
  });

  it("searches the employee name and the plan title, filters by status, and says when nothing matches", async () => {
    const user = await renderSortable();
    const search = screen.getByRole("searchbox", { name: "Search" });

    await user.type(search, "ben");
    expect(shownNames()).toEqual(["Ben"]);
    expect(screen.getByRole("link", { name: "Ben Cruz" })).toHaveAttribute("href", "/pip/" + guid(252));
    await user.clear(search);
    await user.type(search, "charlie");
    expect(shownNames()).toEqual(["Ana"]);
    await user.clear(search);
    await user.click(screen.getByRole("combobox", { name: "Plan status" }));
    await user.click(screen.getByRole("option", { name: "Active" }));
    expect(shownNames()).toEqual(["Carl"]);
    await user.type(search, "nobody");
    expect(screen.getByText("No plans match these filters.")).toBeVisible();
  });

  it("is compact, and lets a long plan, enrollment, and period wrap", async () => {
    await renderSortable();

    expect(screen.getByRole("table", { name: "Performance improvement plans" })).toHaveClass("sm:[&_td]:px-3");
    for (const words of ["Bravo", "Automatic (1 Referral)", "Nov 20 - Dec 3, 2026"]) {
      expect(screen.getByText(words)).toHaveClass("whitespace-normal");
    }
  });

  it("says that there is no plan yet", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));

    render(await PipContent());

    expect(screen.getByText("No improvement plans yet.")).toBeVisible();
  });

  it("keeps the list when the masterlist is refused, with a plain name", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));
    getPlans.mockResolvedValue(ok([summary(guid(251), "active")]));
    getScopedEmployees.mockResolvedValue({ kind: "forbidden" });

    render(await PipContent());

    expect(screen.getByRole("link", { name: "Employee" })).toBeVisible();
  });

  it("shows the reason a read stopped, never a raw error", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue({ kind: "unavailable" });

    render(await PipContent());

    expect(screen.getByRole("alert")).toHaveTextContent("PIP is unavailable");
  });
});

describe("dedicated PIP page", () => {
  it("redirects legacy register links before reading plans", async () => {
    getCurrentUser.mockResolvedValue(account("USER"));
    getPlans.mockResolvedValue(ok([]));
    const path = `/pip/${guid(251)}`;
    await expect(PipContent({ searchParams: Promise.resolve({ plan: guid(251) }) })).rejects.toThrow(`REDIRECT ${path}`);
    expect(getPlans).not.toHaveBeenCalled();
    expect(getPlan).not.toHaveBeenCalled();
  });

  it.each([
    ["draft", ["Edit Plan", "Activate Plan"]],
    ["awaiting_planning", ["History", "Cancel Plan", "Configure Plan"]],
    ["active", ["History", "Cancel Plan", "Add Weekly Plan"]],
    ["completed", ["History"]],
    ["not_met", ["History"]],
    ["cancelled", ["History"]],
  ] as const)("shows the correct header actions for %s", async (state, expected) => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state }), company: "Acme", createdBy: guid(25) } }));
    render(await PlanContent({ params }));
    const header = screen.getByRole("heading", { level: 1, name: "Plan 251" }).closest("header")!;
    const actions = Array.from(header.querySelectorAll("button, a"));
    expect(actions.map((element) => element.textContent?.trim()).filter((name) => name !== "Back to PIP")).toEqual(expected);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Acknowledge Plan" })).toBeNull();
  });

  it("does not request history for a draft", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: detail({ state: "draft" }) }));
    await PlanContent({ params });
    expect(getPlanHistory).not.toHaveBeenCalled();
  });

  it.each([
    { blocker: "no weeks", changes: { weeks: [] } },
    { blocker: "unassessed week", changes: { weeks: detail().weeks } },
    { blocker: "uncovered source", changes: { sources: detail().sources.map((source) => ({ ...source, exclusionReason: null })) } },
    { blocker: "pending referral", changes: { isReferralReviewRequired: true } },
  ])("withholds final outcome with $blocker", async ({ changes }) => {
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: detail({ weeks: [assessedWeek()], ...changes }),
    }));
    render(await PlanContent({ params }));

    expect(screen.queryByRole("button", { name: /^(Close Plan|Review Final Outcome)$/ })).toBeNull();
  });

  it.each([
    { note: "all chains met", outcome: "met", actual: 1, keepsAdd: false },
    { note: "latest week not met", outcome: "not_met", actual: 2, keepsAdd: true },
    { note: "missed update but reached target", outcome: "missed", actual: 1, keepsAdd: false },
    { note: "missed update and fell short", outcome: "missed", actual: 2, keepsAdd: true },
  ])("shows Review Final Outcome when $note", async ({ outcome, actual, keepsAdd }) => {
    const first = assessedWeek();
    const latest = { ...first, assessment: { ...first.assessment, outcome, verifiedActual: actual } };
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ weeks: [latest] }), company: "Acme", createdBy: guid(25) } }));
    render(await PlanContent({ params }));

    const header = screen.getByRole("heading", { level: 1, name: "Plan 251" }).closest("header")!;
    expect(within(header).queryByRole("button", { name: "Close Plan" })).toBeNull();
    const review = within(header).getByRole("button", { name: "Review Final Outcome" });
    expect(review).toHaveClass("bg-(--pms-button)");
    const add = within(header).queryByRole("link", { name: "Add Weekly Plan" });
    if (keepsAdd) {
      expect(add).toHaveAttribute("href", `/pip/${guid(251)}/weeks/new`);
      expect(add).toHaveClass("border-border");
    } else {
      expect(add).toBeNull();
    }
  });

  it("replaces Add Weekly Plan after a met follow-up supersedes a shortfall", async () => {
    const first = assessedWeek();
    const shortfall = { ...first, assessment: { ...first.assessment, outcome: "not_met", verifiedActual: 2 } };
    const followUp = {
      ...week(guid(272), "2026-11-11", "2026-11-17", "completed"),
      followUpOfWeekId: first.weekId,
      assessment: { ...first.assessment, weekId: guid(272), outcome: "met", verifiedActual: 1 },
    };
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ weeks: [shortfall, followUp] }), company: "Acme", createdBy: guid(25) } }));
    render(await PlanContent({ params }));

    expect(screen.getByRole("button", { name: "Review Final Outcome" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Add Weekly Plan" })).toBeNull();
    expect(screen.getByRole("link", { name: "Add a Follow-up Week" })).toBeVisible();
  });

  it("lets an HR subject acknowledge without loading staff history", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlan.mockResolvedValue(ok({ viewer: "employee", plan: detail({ state: "awaiting_planning" }) }));
    render(await PlanContent({ params }));
    const header = screen.getByRole("heading", { level: 1, name: "Plan 251" }).closest("header")!;
    expect(within(header).getByRole("button", { name: "Acknowledge Plan" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
    expect(getPlanHistory).not.toHaveBeenCalled();
    expect(getScopedEmployees).not.toHaveBeenCalled();
  });

  it("keeps history hidden when the API denies the read", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail(), company: "Acme", createdBy: EMPLOYEE } }));
    getPlanHistory.mockResolvedValue({ kind: "forbidden" });
    render(await PlanContent({ params }));
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
  });

  it("opens history with scoped actors and restores focus", async () => {
    const user = userEvent.setup();
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail(), company: "Acme", createdBy: EMPLOYEE } }));
    getPlanHistory.mockResolvedValue(ok([EMPLOYEE, guid(81), null].map((actorId, index) => ({
      eventId: guid(821 + index), action: "activated", actorId, occurredAt: "2026-12-14T01:00:00Z", reason: null,
    }))));
    render(await PlanContent({ params }));
    const button = screen.getByRole("button", { name: "History" });
    await user.click(button);
    const history = screen.getByRole("complementary", { name: "Record History" });
    expect(within(history).getByText("Ana Cruz")).toBeVisible();
    expect(within(history).getByText("Not recorded")).toBeVisible();
    expect(within(history).getByText("System")).toBeVisible();
    await user.tab();
    expect(within(history).getByRole("region", { name: "Record History" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(history).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("shows a pending chip for a future week", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
      getPlan.mockResolvedValue(ok({ viewer: "employee", plan: detail() }));
      render(await PlanContent({ params }));
      expect(within(screen.getByRole("article", { name: "Week 2: Focus 272" })).getByText("Pending")).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows the existing evaluation name and failed indicator evidence", async () => {
    const plan = detail({ state: "awaiting_planning", weeks: [] });
    const sources = [{ ...plan.sources[0]!, evaluationName: "Annual Review", indicatorName: "Delivery rate" }];
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...plan, sources, company: "Acme", createdBy: guid(25) } }));
    const user = userEvent.setup();
    render(await PlanContent({ params }));
    const coverage = screen.getByRole("table", { name: "Failed KPI Coverage" });
    expect(within(coverage).getByText("Annual Review")).toBeVisible();
    const evidence = screen.getByRole("region", { name: "Source Evaluation Evidence" });
    await user.click(within(evidence).getByRole("button", { name: /Annual Review/ }));
    expect(within(evidence).getByText("Delivery rate")).toBeVisible();
  });

  it.each([["staff", "automatic", true], ["staff", "manual", false], ["employee", "automatic", false]])(
    "shows the summary for %s viewing %s enrollment only when eligible",
    async (viewer, origin, expected) => {
      const plan = detail({ origin });
      const source = { ...plan.sources[0]!, evaluationName: "Annual Review" };
      getPlan.mockResolvedValue(ok({ viewer, plan: {
        ...plan, sources: [source], company: "Acme", createdBy: guid(25),
        evaluationSummaries: { [source.cycleId]: { goalsComponentScore: 4.505, indicatorCount: 3, belowTargetCount: 2 } },
      } }));
      render(await PlanContent({ params }));
      const evidence = screen.getByRole("region", { name: "Source Evaluation Evidence" });
      const row = within(evidence).getByRole("button", { name: /Annual Review/ });
      expect(row).toHaveAttribute("aria-expanded", "false");
      if (expected) {
        expect(within(row).getByText("KPI 4.51 / 5")).toBeVisible();
        expect(within(row).getByText("3 indicators · 2 below target")).toBeVisible();
      } else {
        expect(within(row).queryByText(/KPI 4.51|below target/)).toBeNull();
      }
    },
  );
});

describe("PlanContent", () => {
  it("shows staff the plan, its excluded indicator, its weeks in order with the update and assessment, and the history", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail(), company: "Acme", createdBy: guid(25) } }));
    getPlanHistory.mockResolvedValue(
      ok([{ eventId: guid(901), entityType: "pip_plan", entityId: guid(251), action: "activated", actorId: guid(25), beforeJson: null, afterJson: null, reason: null, idempotencyKey: null, occurredAt: "2026-12-01T01:00:00.000Z" }]),
    );

    render(await PlanContent({ params }));

    expect(screen.getByRole("heading", { level: 1, name: "Plan 251" })).toBeVisible();
    expect(within(screen.getByRole("region", { name: "Plan Overview" })).getByText("Ana Cruz")).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Indicator 1" }));
    expect(screen.getByText("Excluded: Role changed.")).toBeVisible();
    const weeks = screen.getAllByRole("article");
    expect(within(weeks[0]!).getByRole("heading", { name: "Week 1: Focus 271" })).toBeVisible();
    expect(within(weeks[0]!).getByText("Target Met")).toBeVisible();
    expect(within(weeks[0]!).getByText("Gate in place.")).toBeVisible();
    expect(within(weeks[0]!).getByText("Checked the log.")).toBeVisible();
    expect(within(weeks[1]!).getByRole("heading", { name: "Week 2: Focus 272" })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "History" }));
    expect(screen.getByText("Plan started")).toBeVisible();
  });

  it("shows the employee the same plan with no history and no masterlist read", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "employee", plan: detail() }));

    render(await PlanContent({ params }));

    expect(screen.getByRole("heading", { level: 1, name: "Plan 251" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "History" })).toBeNull();
    expect(getPlanHistory).not.toHaveBeenCalled();
    expect(getScopedEmployees).not.toHaveBeenCalled();
  });

  it("answers 404 for a plan that the caller may not see", async () => {
    getPlan.mockResolvedValue({ kind: "not_found" });
    await expect(PlanContent({ params })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("plan page interactions", () => {

  it("expands and collapses source evidence with the shared accordion", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    const plan = detail();
    const first = { ...plan.sources[0]!, exclusionReason: null, coveredByWeekId: guid(271) };
    const second = { ...plan.sources[0]!, sourceId: guid(262), frozenActual: null };
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: { ...plan, sources: [first, second], company: "Acme", createdBy: guid(25) },
    }));
    const user = userEvent.setup();
    render(await PlanContent({ params }));

    const evidence = screen.getByRole("region", { name: "Source Evaluation Evidence" });
    const firstTrigger = within(evidence).getByRole("button", { name: "Indicator 1" });
    const secondTrigger = within(evidence).getByRole("button", { name: "Indicator 2" });
    expect(firstTrigger).toHaveAttribute("data-slot", "accordion-trigger");
    expect(firstTrigger).toHaveAttribute("aria-expanded", "false");
    firstTrigger.focus();
    expect(firstTrigger).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true");
    expect(within(evidence).getByText("Actual 3 count against target 2 count (Lower is better)")).toBeVisible();
    expect(within(evidence).getByText("Covered by a plan week.")).toBeVisible();

    await user.click(secondTrigger);
    expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
    expect(firstTrigger).toHaveAttribute("aria-expanded", "true");
    expect(within(evidence).getByText("Excluded: Role changed.")).toBeVisible();
    await user.click(firstTrigger);
    expect(firstTrigger).toHaveAttribute("aria-expanded", "false");
    expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
  });

  it("loads one plan and activates only after confirmation", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state: "draft" }), company: "Acme", createdBy: guid(25) } }));
    activatePlan.mockResolvedValue({ message: null, fieldErrors: {}, blockers: [] });
    const user = userEvent.setup();
    render(await PlanContent({ params }));
    expect(getPlan).toHaveBeenCalledExactlyOnceWith(guid(251));
    const header = screen.getByRole("heading", { level: 1, name: "Plan 251" }).closest("header")!;
    expect(within(header).getByText("Ana Cruz · Engineer")).toBeVisible();
    expect(within(header).getByRole("link", { name: "Edit Plan" })).toHaveAttribute("href", `/pip/${guid(251)}/planning`);
    const trigger = within(header).getByRole("button", { name: "Activate Plan" });
    await user.click(trigger);
    const dialog = await screen.findByRole("alertdialog", { name: "Activate Plan?" });
    expect(activatePlan).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Activate Plan" }));
    expect(activatePlan).toHaveBeenCalledExactlyOnceWith(guid(251));
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it.each([
    { state: "draft", action: "Activate Plan", title: "Activate Plan?", role: "alertdialog", dismiss: "Keep Editing" },
    { state: "active", action: "Cancel Plan", title: "Cancel Plan", role: "dialog", dismiss: "Close" },
    { state: "active", action: "Review Final Outcome", title: "Close Plan?", role: "dialog", dismiss: "Cancel" },
  ] as const)("preserves page scroll and focus when dismissing $title", async ({ state, action, title, role, dismiss }) => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: { ...detail({ state, weeks: [assessedWeek()] }), company: "Acme", createdBy: guid(25) },
    }));
    for (const mutate of [activatePlan, cancelPlan, closePlan]) mutate.mockClear();
    replaceRoute.mockClear();
    const user = userEvent.setup();
    render(await PlanContent({ params }));

    const body = screen.getByRole("region", { name: "Plan 251 content" });
    body.scrollTop = 120;
    const trigger = screen.getByRole("button", { name: action });
    await user.click(trigger);

    const confirmation = await screen.findByRole(role, { name: title });
    const footer = confirmation.querySelector<HTMLElement>('[data-slot$="dialog-footer"]')!;
    await user.click(within(footer).getByRole("button", { name: dismiss }));

    await waitFor(() => expect(trigger).toHaveFocus());
    expect(body.scrollTop).toBe(120);
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    await screen.findByRole(role, { name: title });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
    for (const mutate of [activatePlan, cancelPlan, closePlan]) expect(mutate).not.toHaveBeenCalled();
    expect(replaceRoute).not.toHaveBeenCalled();

  });

  it("focuses the title when activation removes the initiating button", async () => {
    const staffPlan = (state: string) => ok({ viewer: "staff", plan: { ...detail({ state }), company: "Acme", createdBy: guid(25) } });
    getPlan.mockResolvedValue(staffPlan("draft"));
    const user = userEvent.setup();
    const { rerender } = render(await PlanContent({ params }));
    const heading = screen.getByRole("heading", { level: 1, name: "Plan 251" });
    activatePlan.mockImplementation(async () => {
      getPlan.mockResolvedValue(staffPlan("active"));
      rerender(await PlanContent({ params }));
      return { message: null, blockers: [], fieldErrors: {} };
    });
    await user.click(screen.getByRole("button", { name: "Activate Plan" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Activate Plan" }));
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it("focuses the action blockers on the plan page", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: { ...detail({ state: "draft" }), company: "Acme", createdBy: guid(25) },
    }));
    activatePlan.mockResolvedValue({ message: "Cannot activate.", fieldErrors: {}, blockers: ["Cover every indicator."] });
    const user = userEvent.setup();
    render(await PlanContent({ params }));
    await user.click(screen.getByRole("button", { name: "Activate Plan" }));
    const confirmation = await screen.findByRole("alertdialog");
    await user.click(within(confirmation).getByRole("button", { name: "Activate Plan" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Cover every indicator.");
    await waitFor(() => expect(alert.parentElement).toHaveFocus());
  });

  it("shows coverage and configuration on Awaiting Planning without permitting activation", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: { ...detail({ state: "awaiting_planning", weeks: [] }), company: "Acme", createdBy: guid(25) },
    }));
    render(await PlanContent({ params }));
    expect(screen.getByRole("table", { name: "Failed KPI Coverage" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Activate Plan" })).toBeNull();
    expect(screen.getByRole("link", { name: "Configure Plan" })).toHaveAttribute("href", `/pip/${guid(251)}/planning`);
    expect(screen.getByRole("link", { name: "Configure Weekly Plan" })).toHaveAttribute("href", `/pip/${guid(251)}/planning`);
  });

  it("offers active planning and sends a trimmed cancellation reason while assessment is pending", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getPlans.mockResolvedValue(ok([]));
    getPlan.mockResolvedValue(ok({
      viewer: "staff", plan: { ...detail(), company: "Acme", createdBy: guid(25) },
    }));
    cancelPlan.mockReset().mockResolvedValue({ message: null, fieldErrors: {}, blockers: [] });
    const user = userEvent.setup();
    render(await PlanContent({ params }));
    const header = screen.getByRole("heading", { name: "Plan 251" }).closest("header")!;
    expect(within(header).queryByRole("button", { name: "Activate Plan" })).toBeNull();
    expect(within(header).getByRole("link", { name: "Add Weekly Plan" })).toHaveAttribute("href", `/pip/${guid(251)}/weeks/new`);
    expect(within(header).queryByRole("button", { name: "Close Plan" })).toBeNull();
    expect(within(header).queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
    await user.click(within(header).getByRole("button", { name: "Cancel Plan" }));
    const cancel = await screen.findByRole("dialog", { name: "Cancel Plan" });
    expect(cancelPlan).not.toHaveBeenCalled();
    await user.type(within(cancel).getByRole("textbox", { name: /^Cancellation Reason/ }), "  Entered incorrectly.  ");
    await user.click(within(cancel).getByRole("button", { name: "Confirm" }));
    expect(cancelPlan).toHaveBeenCalledExactlyOnceWith(guid(251), { cancelReason: "Entered incorrectly." });
  });


});

describe("the planning tools of staff", () => {
  it("offers enrollment of an active employee of the scope, never the caller", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-001"));
    getPlans.mockResolvedValue(ok([]));
    getScopedEmployees.mockResolvedValue(
      ok([
        { ...person(EMPLOYEE, "Ana"), code: "ITI-003" },
        { ...person(OTHER, "Ben"), code: "ITI-004", status: "inactive" },
        { ...person(guid(25), "Self"), code: "ITI-001" },
      ]),
    );
    const user = userEvent.setup();

    render(await EnrollmentContent());

    expect(screen.getByRole("heading", { name: "Manual PIP Enrollment" })).toBeVisible();
    await user.click(screen.getByRole("combobox", { name: /^Employee/ }));
    expect(within(await screen.findByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Ana Cruz"]);
  });

  it("gives an employee no enrollment form", async () => {
    getCurrentUser.mockResolvedValue(account("USER"));
    getPlans.mockResolvedValue(ok([]));

    render(await PipContent());

    expect(screen.queryByRole("link", { name: "Manual Enrollment" })).toBeNull();
  });

  // The coverage table and the week forms run in the browser, so their props travel in the page payload.
  it.each([
    ["draft", "planning"],
    ["active", "add-week"],
  ] as const)("sends no frozen evaluation data to the browser on a %s plan (%s)", async (state, mode) => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state }), company: "Acme", createdBy: guid(25) } }));

    const pages = [payloadOf(await PlanContent({ params }), [PlanDetail]), payloadOf(await PlanningPageContent({ planId: guid(251), mode }))];

    for (const sent of pages) {
      expect(sent).toContain("sourceId");
      for (const hidden of ["frozenActual", "frozenTarget", "matrixCriteriaJson", "score"]) expect(sent).not.toContain(`"${hidden}"`);
    }
  });

  it("opens a dedicated planning page with the saved plan and weeks", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state: "draft" }), company: "Acme", createdBy: guid(25) } }));

    render(await PlanContent({ params }));

    expect(screen.getByRole("heading", { name: "Failed KPI Coverage" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Activate Plan" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Edit Plan" })).toHaveAttribute("href", `/pip/${guid(251)}/planning`);
    const { unmount } = render(await PlanningPageContent({ planId: guid(251), mode: "planning" }));
    expect(screen.getByRole("heading", { name: "PIP Planning" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: /^Plan Title/ })).toHaveValue("Plan 251");
    expect(screen.getByRole("textbox", { name: /^Enrollment Reason/ })).toHaveValue("Below target.");
    expect(screen.getByRole("textbox", { name: /^Section Title/ })).toHaveValue("Focus 271");
    expect(screen.getByRole("button", { name: "Save Planning Draft" })).toBeVisible();
    unmount();
    expect(screen.queryByText("Add a Follow-up Week")).toBeNull();
  });

  it("keeps week expansion and removal separate and adds a weekly section from the planner", async () => {
    const plan = detail({ state: "draft" });
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...plan, weeks: plan.weeks.slice(0, 1), company: "Acme", createdBy: guid(25) } }));
    const user = userEvent.setup();
    render(await PlanningPageContent({ planId: guid(251), mode: "planning" }));
    const week = screen.getByRole("button", { name: "Week 1" });
    const add = screen.getByRole("button", { name: "Add Weekly Section" });
    const remove = screen.getByRole("button", { name: "Remove Week 1" });
    expect(week).toHaveAttribute("data-slot", "accordion-trigger");
    expect(week).not.toContainElement(remove);
    expect(add).toHaveClass("w-full");
    expect(add.querySelector("svg.lucide-plus")).toBeInTheDocument();
    expect(remove.querySelector("svg.lucide-trash-2")).toBeInTheDocument();
    await user.click(week);
    expect(week).toHaveAttribute("aria-expanded", "false");
    await user.click(add);
    const second = screen.getByRole("button", { name: "Week 2" });
    expect(second).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Remove Week 2" }));
    expect(second).not.toBeInTheDocument();
    expect(week).toHaveAttribute("aria-expanded", "false");
  });

  it("saves entered plan details and an edited week together before returning to the plan", async () => {
    replaceRoute.mockClear();
    savePlanning.mockReset().mockResolvedValue({ message: null, blockers: [], fieldErrors: {} });
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state: "draft" }), company: "Acme", createdBy: guid(25) } }));
    const user = userEvent.setup();
    render(await PlanningPageContent({ planId: guid(251), mode: "planning" }));
    const title = screen.getByRole("textbox", { name: /^Plan Title/ });
    await user.clear(title);
    await user.type(title, "Updated QA plan");
    const focus = screen.getByRole("textbox", { name: /^Section Title/ });
    await user.clear(focus);
    await user.type(focus, "Regression checklist");
    await user.click(screen.getByRole("button", { name: "Save Planning Draft" }));
    expect(savePlanning).toHaveBeenCalledExactlyOnceWith(guid(251), expect.objectContaining({
      title: "Updated QA plan",
      expected: expect.objectContaining({ title: "Plan 251", state: "draft" }),
      weeks: [expect.objectContaining({ weekId: guid(271), week: expect.objectContaining({ focus: "Regression checklist" }) }), expect.anything()],
    }));
    expect(replaceRoute).toHaveBeenCalledExactlyOnceWith(`/pip/${guid(251)}`);
  });

  it("uses Update Plan for awaiting planning and shows the linked evaluation and frozen coverage labels", async () => {
    const plan = detail({ state: "awaiting_planning", linkedEvaluationSnapshotId: guid(171), linkedEvaluationName: "Annual Review" });
    const sources = [{ ...plan.sources[0]!, indicatorName: "API Defect Resolution", evaluationName: "Annual Review" }];
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...plan, sources, company: "Acme", createdBy: guid(25) } }));
    render(await PlanningPageContent({ planId: guid(251), mode: "planning" }));
    expect(screen.getByRole("button", { name: "Update Plan" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: /^Section Title/ })).toBeVisible();
    expect(within(screen.getByRole("region", { name: "Plan Details" })).getByText("Annual Review")).toBeVisible();
    const coverage = screen.getByRole("table", { name: "Failed KPI Coverage" });
    expect(within(coverage).getByText("API Defect Resolution")).toBeVisible();
    expect(within(coverage).getByText("Annual Review")).toBeVisible();
  });

  it("keeps existing weeks off the add-week form and preselects the requested eligible follow-up", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail(), company: "Acme", createdBy: guid(25) } }));
    render(await PlanningPageContent({ planId: guid(251), mode: "add-week", followUpId: guid(272) }));
    expect(screen.getByRole("heading", { name: "Add Weekly Plan" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Add Weekly Plan" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: /^Section Title/ })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: /^Reason for Follow-up/ })).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("names the add-week route Add Weekly Plan in metadata", () => {
    expect(addWeekMetadata.title).toBe("Add Weekly Plan");
  });

  it("keeps the add-week title when the plan read fails", async () => {
    getPlan.mockResolvedValue({ kind: "unavailable" });
    render(await PlanningPageContent({ planId: guid(251), mode: "add-week" }));
    expect(screen.getByRole("heading", { name: "Add Weekly Plan" })).toBeVisible();
  });

  it("continues an active plan with a follow-up of each latest week, and edits no week", async () => {
    const weeks = detail().weeks;
    const chained = [weeks[0]!, { ...weeks[1]!, followUpOfWeekId: weeks[0]!.weekId }];
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ weeks: chained }), company: "Acme", createdBy: guid(25) } }));

    render(await PlanContent({ params }));

    expect(screen.getByRole("link", { name: "Add a Follow-up Week" })).toHaveAttribute("href", `/pip/${guid(251)}/weeks/new?followUp=${weeks[1]!.weekId}`);
    expect(screen.queryByText("Edit Week")).toBeNull();
    expect(screen.queryByRole("button", { name: "Activate Plan" })).toBeNull();
  });

  it("shows the employee no planning tool", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "employee", plan: detail({ state: "active" }) }));

    render(await PlanContent({ params }));

    expect(screen.queryByRole("heading", { name: "Planning" })).toBeNull();
    expect(screen.queryByText("Add a Follow-up Week")).toBeNull();
  });
});

describe("progress and outcomes on the detail", () => {
  const submitted = { updateId: guid(282), weekId: guid(273), employeeId: EMPLOYEE, status: "submitted", progressActual: 2, remarks: "Done.", returnedReason: null, submittedAt: "2026-11-30T00:00:00.000Z", updatedAt: null };
  // Today is 2026-12-05: week 273 has ended with a submitted update, week 274 runs until 12-07.
  const runningWeeks = () => [
    week(guid(273), "2026-11-24", "2026-11-30", "active", { update: submitted }),
    week(guid(274), "2026-12-01", "2026-12-07", "active"),
  ];

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T02:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("lets the employee acknowledge, and report on a started week that is not submitted", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "employee", plan: detail({ sources: [], weeks: runningWeeks() }) }));

    render(await PlanContent({ params }));

    expect(screen.getByRole("button", { name: "Acknowledge Plan" })).toBeVisible();
    expect(screen.getAllByText("Report Progress")).toHaveLength(1);
    expect(screen.queryByText("Assess Week")).toBeNull();
    expect(screen.queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
  });

  it("lets staff return and assess an ended week, with final outcome still unavailable", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ sources: [], weeks: runningWeeks() }), company: "Acme", createdBy: guid(25) } }));

    render(await PlanContent({ params }));

    expect(screen.getAllByRole("button", { name: "Return Update" })).toHaveLength(1);
    expect(screen.getAllByText("Assess Week", { selector: "summary" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
    expect(screen.getByRole("button", { name: "Cancel Plan" })).toBeVisible();
    expect(screen.queryByText("Report Progress")).toBeNull();
  });

  it("shows a closed plan with no action", async () => {
    getPlan.mockResolvedValue(ok({ viewer: "staff", plan: { ...detail({ state: "completed" }), company: "Acme", createdBy: guid(25) } }));

    render(await PlanContent({ params }));

    expect(screen.queryByRole("button", { name: /Acknowledge|Cancel Plan|Close Plan|Review Final Outcome/ })).toBeNull();
    expect(screen.queryByText(/Assess Week|Add a Follow-up Week|Edit Week/)).toBeNull();
  });
});

describe("the planning panel after a change", () => {
  const staffPlan = (extra: object) => ({ viewer: "staff", plan: { ...detail(extra), company: "Acme", createdBy: guid(25) } });

  it("drops an old blocker alert once the plan it was about has changed", async () => {
    activatePlan.mockResolvedValue({ message: "The plan cannot start yet.", fieldErrors: {}, blockers: ["Plan at least one week."] });
    getPlan.mockResolvedValue(ok(staffPlan({ state: "draft", weeks: [] })));
    const user = userEvent.setup();
    const { rerender } = render(await PlanContent({ params }));

    await user.click(screen.getByRole("button", { name: "Activate Plan" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Activate Plan" }));
    expect(await screen.findByText("Plan at least one week.")).toBeVisible();

    // The week form saved a week, and the page read the plan again.
    getPlan.mockResolvedValue(ok(staffPlan({ state: "draft" })));
    rerender(await PlanContent({ params }));

    expect(screen.queryByText("Plan at least one week.")).toBeNull();
  });

  it("shows no empty planning section on an active plan with no indicator", async () => {
    getPlan.mockResolvedValue(ok(staffPlan({ sources: [] })));

    render(await PlanContent({ params }));

    expect(screen.queryByRole("heading", { name: "Planning" })).toBeNull();
    expect(screen.getByRole("link", { name: "Add Weekly Plan" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
  });
});

describe("the outcome panel after a change", () => {
  it("drops a stale server close blocker after a newer plan read", async () => {
    const assessment = { assessmentId: guid(292), weekId: guid(272), updateId: null, assessorId: guid(26), outcome: "met", verifiedActual: 2, remarks: "Checked.", missedReason: null, assessedAt: "2026-12-14T00:00:00.000Z" };
    const staffPlan = (secondAssessment: object | null) => {
      const weeks = detail().weeks;
      return { viewer: "staff", plan: { ...detail({ sources: [], weeks: [weeks[0]!, { ...weeks[1]!, assessment: secondAssessment }] }), company: "Acme", createdBy: guid(25) } };
    };
    closePlan.mockResolvedValue({ message: "The plan cannot close yet.", fieldErrors: {}, blockers: ["Assess the week of 2026-12-07 to 2026-12-13."] });
    getPlan.mockResolvedValue(ok(staffPlan(assessment)));
    const user = userEvent.setup();
    const { rerender } = render(await PlanContent({ params }));

    await user.click(screen.getByRole("button", { name: "Review Final Outcome" }));
    await user.type(within(await screen.findByRole("dialog")).getByRole("textbox"), "Done.");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close Plan" }));
    expect(closePlan).toHaveBeenCalledExactlyOnceWith(guid(251), { completionNote: "Done." });
    expect(await screen.findByText("Assess the week of 2026-12-07 to 2026-12-13.")).toBeVisible();

    getPlan.mockResolvedValue(ok(staffPlan(null)));
    rerender(await PlanContent({ params }));

    expect(screen.queryByText("Assess the week of 2026-12-07 to 2026-12-13.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
  });
});
