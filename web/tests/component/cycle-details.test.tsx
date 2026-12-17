import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResultRowDto, ReviewCycleDetailDto, ReviewCycleParticipantDto } from "@pms/shared-types";

import CycleDetailsPage from "@/app/(workspace)/review-cycles/[cycle-id]/page";
import { DetailsContent } from "@/app/(workspace)/review-cycles/[cycle-id]/details-content";
import { CycleDetails } from "@/features/review-cycles/components/cycle-details";

const { replace, notFound, redirect, getReviewCycle, getReviewCycleParticipants, cancelReviewCycle, extendReviewCycle, reopenReview, finalizeReviewCycle, getCycleResults, getReviewCycleReadiness, unscheduleReviewCycle, getCycleHistory } = vi.hoisted(() => ({
  replace: vi.fn(),
  notFound: vi.fn(),
  redirect: vi.fn(),
  getReviewCycle: vi.fn(),
  getReviewCycleParticipants: vi.fn(),
  cancelReviewCycle: vi.fn(),
  extendReviewCycle: vi.fn(),
  reopenReview: vi.fn(),
  finalizeReviewCycle: vi.fn(),
  getCycleResults: vi.fn(),
  getReviewCycleReadiness: vi.fn(),
  unscheduleReviewCycle: vi.fn(),
  getCycleHistory: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), notFound, redirect }));
vi.mock("next/server", () => ({ connection: async () => {} }));
const { getGoalTemplates, getBehavioralTemplates } = vi.hoisted(() => ({ getGoalTemplates: vi.fn(), getBehavioralTemplates: vi.fn() }));
vi.mock("@/features/review-templates/services/goal-template-reader", () => ({ getGoalTemplates }));
vi.mock("@/features/review-templates/services/behavioral-template-reader", () => ({ getBehavioralTemplates }));
vi.mock("@/features/review-cycles/services/result-reader", () => ({ getCycleResults }));
vi.mock("@/features/review-cycles/services/review-cycle-reader", () => ({ getReviewCycle, getReviewCycleParticipants, getReviewCycleReadiness, getCycleHistory }));
vi.mock("@/features/review-cycles/services/manage-review-cycle", () => ({
  cancelReviewCycle: async (...args: unknown[]) => cancelReviewCycle(...args),
  extendReviewCycle: async (...args: unknown[]) => extendReviewCycle(...args),
  reopenReview: async (...args: unknown[]) => reopenReview(...args),
  finalizeReviewCycle: async (...args: unknown[]) => finalizeReviewCycle(...args),
  releaseResults: async () => ({ message: "" }),
  unscheduleReviewCycle: async (...args: unknown[]) => unscheduleReviewCycle(...args),
}));

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const ID = guid(141);
const stage = (perspective: "self" | "manager", sortOrder: number, deadline: string) => ({
  stageId: guid(110 + sortOrder),
  cycleId: ID,
  perspective,
  evaluatorRole: perspective,
  evaluatorId: null,
  sortOrder,
  deadline,
});

const cycle = (change: Partial<ReviewCycleDetailDto> = {}): ReviewCycleDetailDto => ({
  cycleId: ID,
  company: "Mayon Consolidated Inc.",
  name: "ZZ demo",
  reviewType: "standard",
  state: "active",
  evaluationStart: "2026-10-01",
  evaluationEnd: "2026-11-25",
  assessmentStart: "2026-11-25T16:00:00.000Z",
  verificationDeadline: "2026-12-31T15:59:59.000Z",
  activationDate: null,
  goalsWeight: 0.5,
  behavioralWeight: 0.5,
  anonymityThreshold: null,
  cancelledReason: null,
  finalizedAt: null,
  releasedAt: null,
  description: null,
  accomplishmentDeadline: null,
  idempotencyKey: null,
  employeeVisible: true,
  managerVisible: true,
  earlierAnswersVisible: true,
  createdAt: "2026-11-26T00:00:00.000Z",
  updatedAt: "2026-11-26T00:00:00.000Z",
  stages: [stage("manager", 2, "2026-12-18T15:59:59.000Z"), stage("self", 1, "2026-12-04T15:59:59.000Z")],
  participants: [],
  ...change,
});

type Work = ReviewCycleParticipantDto["assignments"][number];
const work = (n: number, perspective: Work["perspective"], evaluatorName: string, state: Work["state"], isOverdue = false): Work => ({
  assignmentId: guid(n),
  perspective,
  evaluatorName,
  state,
  isOverdue,
  deadline: "2026-12-04T15:59:59.000Z",
});
const PEOPLE: ReviewCycleParticipantDto[] = [
  {
    participantId: guid(151),
    name: "Ana Done",
    position: "Software Engineer",
    department: "Engineering",
    assignments: [work(201, "self", "Ana Done", "submitted"), work(202, "manager", "Maria Santos", "not_started", true)],
  },
  {
    participantId: guid(152),
    name: "Ben Waiting",
    position: null,
    department: "Sales",
    assignments: [work(203, "self", "Ben Waiting", "not_started"), work(204, "manager", "Maria Santos", "locked")],
  },
];

const onCancel = vi.fn();
const onExtend = vi.fn();
const onReopen = vi.fn();
const onFinalize = vi.fn();
const onRelease = vi.fn();
const onUnschedule = vi.fn();
let problems: string[] = [];
let templateNames: Record<string, string> | null = {};
function renderDetails(tab = "overview", change: Partial<ReviewCycleDetailDto> = {}, participants = PEOPLE) {
  render(<CycleDetails cycle={cycle(change)} participants={participants} tab={tab} today="2026-12-04" templateNames={templateNames} onCancel={onCancel} onExtend={onExtend} onReopen={onReopen} results={[]} onFinalize={onFinalize} onRelease={onRelease} onUnschedule={onUnschedule} problems={problems} />);
  return userEvent.setup();
}
const rows = () => screen.getAllByRole("row").slice(1);
const headings = () => screen.getAllByRole("columnheader").map((cell) => cell.textContent?.trim());
const choose = async (user: ReturnType<typeof userEvent.setup>, filter: RegExp, option: string) => {
  await user.click(screen.getByRole("combobox", { name: filter }));
  await user.click(await screen.findByRole("option", { name: option }));
};

beforeEach(() => {
  for (const mock of [replace, notFound, redirect, getReviewCycle, getReviewCycleParticipants, cancelReviewCycle, onCancel]) mock.mockReset();
  for (const mock of [onExtend, onReopen, extendReviewCycle, reopenReview]) mock.mockReset().mockResolvedValue({ message: "" });
  onCancel.mockResolvedValue({ message: "" });
  onUnschedule.mockReset().mockResolvedValue({ message: "" });
  problems = [];
  templateNames = {};
  getReviewCycleReadiness.mockReset().mockResolvedValue({ kind: "ok", data: [] });
});

const summary = () => within(screen.getByRole("region", { name: "Cycle summary" }));
const information = () => within(screen.getByRole("region", { name: "Cycle Information" }));
const facts = () => information().getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent]);

describe("the header of a cycle", () => {
  it("names the page, with the way back over it and a line under it", () => {
    renderDetails();

    expect(screen.getByRole("heading", { level: 1, name: "Cycle Details" })).toBeTruthy();
    expect(screen.getByText("Configure position-based performance indicators, behavioral assessments, and the assessment sequence.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Cycles" })).toHaveAttribute("href", "/review-cycles");
  });

  it("sums the cycle up: its name, type, period, people, days left, and where it stands", () => {
    renderDetails();

    expect(summary().getByRole("heading", { level: 2, name: "ZZ demo" })).toBeTruthy();
    for (const words of ["Standard Performance Review", "Oct 1 - Nov 25, 2026", "2 Reviewees", "14 Days Remaining", "Active"]) {
      expect(summary().getByText(words)).toBeTruthy();
    }
  });

  it("shows how many assessments are handed in", () => {
    renderDetails();

    expect(summary().getByText("1 of 4 assessments submitted")).toBeTruthy();
    expect(summary().getByText("25.0%")).toBeTruthy();
    expect(summary().getByRole("progressbar", { name: "Assessments submitted" })).toHaveAttribute("aria-valuenow", "25");
    expect(summary().getByText("Submission progress across all employees")).toBeTruthy();
  });

  it.each([
    ["scheduled", "Assessments open when the cycle launches."],
    ["cancelled", "No assessments were made."],
  ] as const)("says why a %s cycle with no assessment has no bar", (state, words) => {
    renderDetails("overview", { state }, PEOPLE.map((one) => ({ ...one, assignments: [] })));

    expect(summary().getByText(words)).toBeTruthy();
    expect(summary().queryByRole("progressbar")).toBeNull();
  });

  it.each(["active", "scheduled"] as const)("offers to cancel a %s cycle", (state) => {
    renderDetails("overview", { state });

    expect(screen.getByRole("button", { name: "Cancel Cycle" })).toBeTruthy();
  });

  it.each(["completed", "cancelled"] as const)("offers no cancellation of a %s cycle", (state) => {
    renderDetails("overview", { state });

    expect(screen.queryByRole("button", { name: "Cancel Cycle" })).toBeNull();
  });

  it("cancels only with a reason, and shows why when it cannot", async () => {
    onCancel.mockResolvedValue({ message: "This cycle can no longer be cancelled. Reload the register." });
    const user = renderDetails();

    await user.click(screen.getByRole("button", { name: "Cancel Cycle" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/can't be undone/)).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Cancel Cycle" }));
    expect(onCancel).not.toHaveBeenCalled();

    await user.type(dialog.getByRole("textbox"), "Budget freeze");
    await user.click(dialog.getByRole("button", { name: "Cancel Cycle" }));

    expect(onCancel).toHaveBeenCalledWith({ reason: "Budget freeze" });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("This cycle can no longer be cancelled."));
  });
});

describe("the description and the accomplishment deadline", () => {
  const SET = { description: "Yearly review of delivery.", accomplishmentDeadline: "2026-12-15T15:59:59.000Z" };

  it("shows the description and the deadline in the cycle information", () => {
    renderDetails("overview", SET);

    expect(facts()).toContainEqual(["Description", "Yearly review of delivery."]);
    expect(facts()).toContainEqual(["Accomplishment Deadline", "Dec 15, 2026"]);
  });

  it("extends the accomplishment deadline when the cycle has one", async () => {
    const user = renderDetails("overview", SET);
    await user.click(screen.getByRole("button", { name: "Extend Deadlines" }));
    const dialog = within(await screen.findByRole("dialog"));
    const field = dialog.getByLabelText(/^Accomplishment Deadline/) as HTMLInputElement;
    expect(field.value).toBe("2026-12-15");

    fireEvent.change(field, { target: { value: "2026-12-20" } });
    await user.type(dialog.getByLabelText(/^Reason/), "Late proof");
    await user.click(dialog.getByRole("button", { name: "Extend Deadlines" }));

    expect(onExtend).toHaveBeenCalledWith({ reason: "Late proof", accomplishmentDeadline: "2026-12-20T23:59:59+08:00", stages: [] });
  });

  it("offers no accomplishment deadline for a cycle that has none", async () => {
    const user = renderDetails();
    await user.click(screen.getByRole("button", { name: "Extend Deadlines" }));

    expect(within(await screen.findByRole("dialog")).queryByLabelText(/^Accomplishment Deadline/)).toBeNull();
  });
});

describe("the components", () => {
  it.each([
    [{}, "Goals Performance 50%, Behavioral Performance 50%"],
    [{ goalsWeight: 0, behavioralWeight: 1 }, "Behavioral Performance 100%"],
  ])("says which apply in the overview", (change, words) => {
    renderDetails("overview", change);

    expect(facts()).toContainEqual(["Components", words]);
  });
});

describe("a scheduled cycle", () => {
  const SCHEDULED = { state: "scheduled", activationDate: "2027-01-05" } as const;

  it("says the day it starts, and returns to draft after a confirmation", async () => {
    const user = renderDetails("overview", SCHEDULED);
    expect(screen.getByText("Starts on Jan 5, 2027.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Back to Draft" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Back to Draft" }));

    expect(onUnschedule).toHaveBeenCalledTimes(1);
  });

  it("lists what blocks its activation", () => {
    problems = ["The deadline of stage 1 has passed."];
    renderDetails("overview", SCHEDULED);

    expect(screen.getByRole("alert")).toHaveTextContent("This cycle cannot activate yet");
    expect(screen.getByRole("alert")).toHaveTextContent("The deadline of stage 1 has passed.");
  });

  it("offers no way back to draft in another state", () => {
    renderDetails();

    expect(screen.queryByRole("button", { name: "Back to Draft" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the tabs", () => {
  it("opens the tab of the address, and puts a chosen tab in the address", async () => {
    const user = renderDetails();

    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Overview", "Reviewees", "Progress", "Results", "History"]);
    await user.click(screen.getByRole("tab", { name: "Progress" }));

    expect(replace).toHaveBeenCalledWith(`/review-cycles/${ID}?tab=progress`, { scroll: false });
  });

  it("falls back to the overview for an unknown tab", () => {
    renderDetails("nonsense");

    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("the overview", () => {
  it("counts the reviewees and their assessments", () => {
    renderDetails();

    const count = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling?.textContent;
    expect(["Total Reviewees", "Total Assessments", "Submitted Assessments", "Pending Assessments"].map(count)).toEqual(["2", "4", "1", "3"]);
  });

  it("lists the dates of the cycle, what it measures, and what happens with its results", () => {
    renderDetails("overview", { anonymityThreshold: 3 });

    expect(information().getByText("Key dates, release status, and anonymity configuration")).toBeTruthy();
    expect(facts()).toEqual([
      ["Evaluation Start Date", "Oct 1, 2026"],
      ["Evaluation End Date", "Nov 25, 2026"],
      ["Assessment Start Date", "Nov 26, 2026"],
      ["Final Submission Deadline", "Dec 18, 2026"],
      ["Components", "Goals Performance 50%, Behavioral Performance 50%"],
      ["Accomplishment Deadline", "Not set"],
      ["Verification Deadline", "Dec 31, 2026"],
      ["Results", "Not released"],
      ["Anonymous Minimum", "3 responses per group"],
      ["Description", "Not set"],
    ]);
  });

  it("says why a cycle was cancelled", () => {
    renderDetails("overview", { state: "cancelled", cancelledReason: "Budget freeze" });

    expect(facts()).toContainEqual(["Cancellation Reason", "Budget freeze"]);
  });
});

/** The cells of one row of a table, by their place. */
const cellOf = (row: number, column: number) => within(rows()[row]!).getAllByRole("cell")[column]!;
/** What a cell shows, without the heading that it repeats on a phone. */
const shownIn = (cell: HTMLElement) => {
  const copy = cell.cloneNode(true) as HTMLElement;
  copy.querySelector('[data-slot="cell-label"]')?.remove();
  return copy.textContent;
};

describe("the reviewees", () => {
  const FROZEN = { participants: [{ participantId: guid(151), kpiTemplateId: guid(301), behavioralTemplateId: guid(302) }] as never };
  const NAMES = { [guid(301)]: "Engineer goals", [guid(302)]: "Quarterly review" };

  it("shows each person with their templates and how many people assess them", () => {
    templateNames = NAMES;
    renderDetails("participants", FROZEN);

    expect(headings()).toEqual(["Reviewee", "Department", "Position", "KPI Goal Template", "Behavioral Template", "Evaluators"]);
    expect([0, 1, 2, 3, 4, 5].map((column) => shownIn(cellOf(0, column)))).toEqual(["Ana Done", "Engineering", "Software Engineer", "Engineer goals", "Quarterly review", "2"]);
    expect([2, 3, 4].map((column) => shownIn(cellOf(1, column)))).toEqual(["No position", "Not set", "Not set"]);
  });

  it("says that a person with no assessment has no evaluator yet", () => {
    renderDetails("participants", {}, [{ ...PEOPLE[0]!, assignments: [] }]);

    expect(shownIn(cellOf(0, 5))).toBe("Not assigned yet");
  });

  it("says when the names of the templates could not be read", () => {
    templateNames = null;
    renderDetails("participants", FROZEN);

    expect(shownIn(cellOf(0, 3))).toBe("Could not be loaded");
  });

  it.each([
    ["the search", async (user: ReturnType<typeof userEvent.setup>) => user.type(screen.getByRole("searchbox"), "ben"), "Ben Waiting"],
    ["the department", async (user: ReturnType<typeof userEvent.setup>) => choose(user, /department/i, "Engineering"), "Ana Done"],
    ["the position", async (user: ReturnType<typeof userEvent.setup>) => choose(user, /position/i, "Software Engineer"), "Ana Done"],
  ])("filters by %s", async (_what, act, name) => {
    const user = renderDetails("participants");

    await act(user);

    expect(rows()).toHaveLength(1);
    expect(within(rows()[0]!).getByText(name)).toBeTruthy();
  });

  it("says when no reviewee matches", async () => {
    const user = renderDetails("participants");

    await user.type(screen.getByRole("searchbox"), "nobody");

    expect(screen.getByText("No reviewees match these filters.")).toBeTruthy();
  });
});

const stageNamed = (perspective: "self" | "manager" | "peer" | "upward" | "hr", sortOrder: number) => ({
  ...stage("self", sortOrder, "2026-12-18T15:59:59.000Z"),
  perspective,
});
const stagesOf = (...perspectives: ("self" | "manager" | "peer" | "upward" | "hr")[]) => ({
  stages: perspectives.map((perspective, index) => stageNamed(perspective, index + 1)),
});
type User = ReturnType<typeof userEvent.setup>;
/** Opens the menu of one stage of one reviewee. */
async function menuOf(user: User, stageName: string, person: string) {
  await user.click(screen.getByRole("button", { name: `Actions for the ${stageName} of ${person}` }));
  return within(await screen.findByRole("menu"));
}
const itemsOf = (menu: ReturnType<typeof within>) => menu.getAllByRole("menuitem").map((item: HTMLElement) => item.textContent);
async function reopenFrom(user: User, stageName: string, person: string, item = "Reopen review") {
  const menu = await menuOf(user, stageName, person);
  await user.click(menu.getByRole("menuitem", { name: item }));
  return within(await screen.findByRole("dialog"));
}

describe("the progress", () => {
  it("has a column for each stage of the cycle, and the overall status", () => {
    renderDetails("progress");

    expect(headings()).toEqual(["Reviewee", "Department", "Position", "Self-Assessment", "Manager Assessment", "Overall Status"]);
  });

  it("says where each stage stands, and counts the reviews of every stage but the self one", () => {
    renderDetails("progress");

    expect(within(cellOf(0, 3)).getByText("Submitted")).toBeTruthy();
    expect(within(cellOf(0, 3)).queryByText(/of 1 submitted/)).toBeNull();
    expect(within(cellOf(0, 4)).getByText("Overdue")).toBeTruthy();
    expect(within(cellOf(0, 4)).getByText("0 of 1 submitted")).toBeTruthy();
    expect(within(cellOf(0, 5)).getByText("In Progress")).toBeTruthy();
    expect(within(cellOf(1, 3)).getByText("Not Started")).toBeTruthy();
    expect(within(cellOf(1, 4)).getByText("Locked")).toBeTruthy();
    expect(within(cellOf(1, 5)).getByText("Not Started")).toBeTruthy();
  });

  it("lets the name, department, and position wrap, so the stages fit beside them", () => {
    renderDetails("progress");

    for (const words of ["Ana Done", "Engineering", "Software Engineer"]) {
      expect(screen.getByText(words)).toHaveClass("whitespace-normal");
    }
  });

  it("says that a stage with no review for a person does not apply to them", () => {
    renderDetails("progress", stagesOf("self", "manager", "upward"));

    expect(shownIn(cellOf(0, 5))).toBe("Not applicable");
  });

  it("names a reviewer only where the review is not anonymous", () => {
    renderDetails("progress");

    expect(within(cellOf(0, 4)).getByText("Reviewer: Maria Santos")).toBeTruthy();
  });

  it.each([
    ["scheduled", "Assessments open when the cycle launches."],
    ["cancelled", "No assessments were made."],
  ] as const)("shows no empty grid for a %s cycle with no assessment", (state, words) => {
    renderDetails("progress", { state }, PEOPLE.map((one) => ({ ...one, assignments: [] })));

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByText(words).length).toBeGreaterThan(0);
  });

  it("opens a menu with the way to the response of a review", async () => {
    const user = renderDetails("progress", {}, [{
      ...PEOPLE[0]!,
      assignments: [work(202, "manager", "Maria Santos", "completed")],
    }]);

    const pill = screen.getByRole("button", { name: "Actions for the Manager Assessment of Ana Done" });
    expect(pill).toHaveTextContent("Completed");
    await user.click(within(pill).getByText("Completed"));
    const menu = within(await screen.findByRole("menu"));

    expect(menu.getByText("Maria Santos")).toBeTruthy();
    expect(itemsOf(menu)).toEqual(["View response"]);
    expect(menu.getByRole("menuitem", { name: "View response" })).toHaveAttribute("href", `/reviews/${guid(202)}?from=cycle`);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(pill).toHaveFocus());
  });

  it("keeps an unsubmitted stage pill plain and names its reviewer for screen readers", async () => {
    const user = renderDetails("progress");
    const cell = within(cellOf(0, 4));

    expect(cell.queryByRole("button")).toBeNull();
    expect(cell.getByText("Reviewer: Maria Santos")).toHaveClass("sr-only");
    await user.click(cell.getByText("Overdue"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it.each([
    ["the search", async (user: User) => user.type(screen.getByRole("searchbox"), "ben"), "Ben Waiting"],
    ["the department", async (user: User) => choose(user, /department/i, "Engineering"), "Ana Done"],
    ["the position", async (user: User) => choose(user, /position/i, "Software Engineer"), "Ana Done"],
  ])("filters by %s", async (_what, act, name) => {
    const user = renderDetails("progress");

    await act(user);

    expect(rows()).toHaveLength(1);
    expect(within(rows()[0]!).getByText(name)).toBeTruthy();
  });
});

describe("the results", () => {
  it("finalizes after a confirmation, and shows why it cannot above the cycle", async () => {
    onFinalize.mockResolvedValue({ message: "The cycle cannot be finalized yet. Ana Done: the Manager review is not submitted." });
    const user = renderDetails("results");

    await user.click(screen.getByRole("button", { name: "Finalize Results" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finalize Results" }));

    expect(onFinalize).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("the Manager review is not submitted."));
  });
});

/** A cycle that is no longer open to changes: each reason on its own. */
const CLOSED = [
  ["a scheduled", { state: "scheduled" }],
  ["a completed", { state: "completed" }],
  ["a cancelled", { state: "cancelled" }],
  ["a finalized", { finalizedAt: "2026-12-20T00:00:00.000Z" }],
  ["a released", { releasedAt: "2026-12-20T00:00:00.000Z" }],
] as const satisfies readonly (readonly [string, Partial<ReviewCycleDetailDto>])[];

describe("the deadline extension", () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "Extend Deadlines" }));
    return within(await screen.findByRole("dialog"));
  };
  const field = (dialog: ReturnType<typeof within>, name: string) => dialog.getByLabelText(new RegExp(`^${name}`)) as HTMLInputElement;
  const send = (user: ReturnType<typeof userEvent.setup>, dialog: ReturnType<typeof within>) =>
    user.click(dialog.getByRole("button", { name: "Extend Deadlines" }));

  it.each(CLOSED)("is not offered for %s cycle", (_what, change) => {
    renderDetails("overview", change);

    expect(screen.queryByRole("button", { name: "Extend Deadlines" })).toBeNull();
  });

  it("starts from the dates of the cycle, in stage order, as Manila days", async () => {
    const dialog = await open(renderDetails());

    expect(field(dialog, "Self Stage Deadline").value).toBe("2026-12-04");
    expect(field(dialog, "Manager Stage Deadline").value).toBe("2026-12-18");
    expect(field(dialog, "Verification Deadline").value).toBe("2026-12-31");
    const labels = dialog.getAllByText(/Deadline$/, { selector: "label" }).map((label) => label.textContent);
    expect(labels).toEqual(["Self Stage Deadline", "Manager Stage Deadline", "Verification Deadline"]);
  });

  it("sends only the changed dates, as the end of the day, with the reason, and closes", async () => {
    const user = renderDetails();
    const dialog = await open(user);

    fireEvent.change(field(dialog, "Manager Stage Deadline"), { target: { value: "2026-12-22" } });
    await user.type(dialog.getByLabelText(/^Reason/), "  Holiday week  ");
    await send(user, dialog);

    expect(onExtend).toHaveBeenCalledWith({
      reason: "Holiday week",
      stages: [{ stageId: guid(112), deadline: "2026-12-22T23:59:59+08:00" }],
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("sends a new verification deadline alone", async () => {
    const user = renderDetails();
    const dialog = await open(user);

    fireEvent.change(field(dialog, "Verification Deadline"), { target: { value: "2027-01-08" } });
    await user.type(dialog.getByLabelText(/^Reason/), "Late proof");
    await send(user, dialog);

    expect(onExtend).toHaveBeenCalledWith({ reason: "Late proof", verificationDeadline: "2027-01-08T23:59:59+08:00", stages: [] });
  });

  it("asks for a reason before it sends", async () => {
    const user = renderDetails();
    const dialog = await open(user);

    await send(user, dialog);

    expect(dialog.getByText("Reason is required.")).toBeTruthy();
    expect(onExtend).not.toHaveBeenCalled();
  });

  it("stays open with the reason of a refusal, and keeps what was typed", async () => {
    onExtend.mockResolvedValue({ message: "Move at least one deadline later." });
    const user = renderDetails();
    const dialog = await open(user);

    await user.type(dialog.getByLabelText(/^Reason/), "Holiday week");
    await send(user, dialog);

    await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Move at least one deadline later."));
    expect((dialog.getByLabelText(/^Reason/) as HTMLTextAreaElement).value).toBe("Holiday week");
  });
});

describe("the reopening", () => {
  const SUBMITTED: ReviewCycleParticipantDto[] = [
    {
      ...PEOPLE[0]!,
      assignments: [
        work(201, "self", "Ana Done", "submitted"),
        work(202, "manager", "Maria Santos", "submitted"),
        work(205, "hr", "Hana Reyes", "not_started"),
      ],
    },
  ];
  const WITH_HR = stagesOf("self", "manager", "hr");

  it("is offered on a submitted review only", async () => {
    const user = renderDetails("progress", WITH_HR, SUBMITTED);

    expect(itemsOf(await menuOf(user, "Self-Assessment", "Ana Done"))).toEqual(["View response", "Reopen review"]);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(screen.queryByRole("button", { name: "Actions for the HR Assessment of Ana Done" })).toBeNull();
  });

  it.each(CLOSED)("is not offered for %s cycle", async (_what, change) => {
    const user = renderDetails("progress", { ...WITH_HR, ...change }, SUBMITTED);

    expect(itemsOf(await menuOf(user, "Self-Assessment", "Ana Done"))).toEqual(["View response"]);
  });

  it("is not offered on a review about the signed-in person", async () => {
    const user = renderDetails("progress", WITH_HR, SUBMITTED.map((person) => ({ ...person, isCaller: true })));

    expect(itemsOf(await menuOf(user, "Self-Assessment", "Ana Done"))).toEqual(["View response"]);
  });

  it("says which later reviews it affects, needs a reason, and sends it", async () => {
    const user = renderDetails("progress", WITH_HR, SUBMITTED);

    const dialog = await reopenFrom(user, "Self-Assessment", "Ana Done");
    expect(dialog.getByText(/The Self review of Ana Done opens again/)).toBeTruthy();
    expect(dialog.getByText(/Manager review \(Maria Santos\) also opens again/)).toBeTruthy();
    expect(dialog.getByText(/HR review \(Hana Reyes\) is locked again/)).toBeTruthy();
    await user.click(dialog.getByRole("button", { name: "Reopen Review" }));
    expect(onReopen).not.toHaveBeenCalled();

    await user.type(dialog.getByRole("textbox"), "Wrong ratings");
    await user.click(dialog.getByRole("button", { name: "Reopen Review" }));

    expect(onReopen).toHaveBeenCalledWith({ assignmentId: guid(201), reason: "Wrong ratings" });
  });

  it("names no other review when the last stage opens again, and shows why a reopening failed", async () => {
    onReopen.mockResolvedValue({ message: "This review can no longer be reopened. Reload the page." });
    const user = renderDetails("progress", WITH_HR, SUBMITTED);

    const dialog = await reopenFrom(user, "Manager Assessment", "Ana Done");
    expect(dialog.queryByText(/Self review/)).toBeNull();
    await user.type(dialog.getByRole("textbox"), "Wrong ratings");
    await user.click(dialog.getByRole("button", { name: "Reopen Review" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("This review can no longer be reopened."));
  });
});

describe("DetailsContent, the template names", () => {
  beforeEach(() => {
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle({ participants: [{ participantId: guid(151), kpiTemplateId: guid(301), behavioralTemplateId: null }] as never }) });
    getReviewCycleParticipants.mockResolvedValue({ kind: "ok", data: PEOPLE });
    getCycleResults.mockResolvedValue({ kind: "ok", data: [] });
    getGoalTemplates.mockReset().mockResolvedValue({ kind: "ok", data: [{ templateId: guid(301), name: "Engineer goals" }] });
    getBehavioralTemplates.mockReset().mockResolvedValue({ kind: "ok", data: [] });
  });
  const open = async (tab: string) =>
    render(<>{await DetailsContent({ params: Promise.resolve({ "cycle-id": ID }), searchParams: Promise.resolve({ tab }) })}</>);

  it("reads the two template lists for the Reviewees tab only", async () => {
    await open("progress");
    expect(getGoalTemplates).not.toHaveBeenCalled();
    expect(getBehavioralTemplates).not.toHaveBeenCalled();

    await open("participants");
    expect(screen.getByText("Engineer goals")).toBeTruthy();
  });

  it("says that the names could not be read, and keeps the page", async () => {
    getBehavioralTemplates.mockResolvedValue({ kind: "unavailable" });

    await open("participants");

    expect(screen.getAllByText("Could not be loaded").length).toBeGreaterThan(0);
  });
});

describe("DetailsContent", () => {
  const read = (search: Record<string, string> = {}) =>
    DetailsContent({ params: Promise.resolve({ "cycle-id": ID }), searchParams: Promise.resolve(search) });

  beforeEach(() => {
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle() });
    getReviewCycleParticipants.mockResolvedValue({ kind: "ok", data: PEOPLE });
    getCycleResults.mockResolvedValue({ kind: "ok", data: [] });
  });

  it("reads the cycle of the route, opens the tab of the address, and cancels that cycle", async () => {
    render(<>{await read({ tab: "participants" })}</>);
    const user = userEvent.setup();

    expect(getReviewCycle).toHaveBeenCalledWith(ID);
    expect(getReviewCycleParticipants).toHaveBeenCalledWith(ID);
    expect(screen.getByRole("tab", { name: "Reviewees" })).toHaveAttribute("aria-selected", "true");

    cancelReviewCycle.mockResolvedValue({ message: "" });
    await user.click(screen.getByRole("button", { name: "Cancel Cycle" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByRole("textbox"), "Budget freeze");
    await user.click(dialog.getByRole("button", { name: "Cancel Cycle" }));

    await waitFor(() => expect(cancelReviewCycle).toHaveBeenCalledWith(ID, { reason: "Budget freeze" }));
  });

  it("links to the result from both the reviewee name and the Action column", async () => {
    const finalizedAt = "2026-11-26T00:00:00.000Z";
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle({ state: "completed", finalizedAt }) });
    const row: ResultRowDto = {
      participantId: guid(151), cycleId: ID, cycleName: "ZZ demo", employeeName: "Sample Reviewee",
      position: null, department: null, goalsScore: 4, behavioralScore: 4, overallScore: 4, finalizedAt, releasedAt: null,
    };
    getCycleResults.mockResolvedValue({ kind: "ok", data: [row] });

    render(<>{await read({ tab: "results" })}</>);

    const table = within(screen.getByRole("table", { name: "Results of the cycle" }));
    expect(table.getByRole("columnheader", { name: "Action" })).toBeVisible();
    const href = `/reviews/results/${row.participantId}?from=cycle`;
    expect(table.getByRole("link", { name: row.employeeName })).toHaveAttribute("href", href);
    expect(table.getByRole("link", { name: `View Results of ${row.employeeName}` })).toHaveAttribute("href", href);
  });

  it("reads the results of the route, and finalizes that cycle", async () => {
    finalizeReviewCycle.mockResolvedValue({ message: "" });
    render(<>{await read({ tab: "results" })}</>);
    const user = userEvent.setup();

    expect(getCycleResults).toHaveBeenCalledWith(ID);
    await user.click(screen.getByRole("button", { name: "Finalize Results" }));
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Finalize Results" }));

    await waitFor(() => expect(finalizeReviewCycle).toHaveBeenCalledWith(ID));
  });

  it("reads the problems of a scheduled cycle only", async () => {
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle({ state: "scheduled", activationDate: "2027-01-05" }) });
    getReviewCycleReadiness.mockResolvedValue({ kind: "ok", data: [{ step: "stages", field: "stages", message: "Add a stage." }] });
    render(<>{await read()}</>);

    expect(getReviewCycleReadiness).toHaveBeenCalledWith(ID);
    expect(screen.getByRole("alert")).toHaveTextContent("Add a stage.");

    getReviewCycleReadiness.mockClear();
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle() });
    await read();
    expect(getReviewCycleReadiness).not.toHaveBeenCalled();
  });

  it("extends and reopens the cycle of the route", async () => {
    render(<>{await read()}</>);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Extend Deadlines" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.type(dialog.getByLabelText(/^Reason/), "Holiday week");
    await user.click(dialog.getByRole("button", { name: "Extend Deadlines" }));

    await waitFor(() => expect(extendReviewCycle).toHaveBeenCalledWith(ID, { reason: "Holiday week", stages: [] }));
  });

  it("reopens a review of the cycle of the route", async () => {
    render(<>{await read({ tab: "progress" })}</>);
    const user = userEvent.setup();

    const dialog = await reopenFrom(user, "Self-Assessment", "Ana Done");
    await user.type(dialog.getByRole("textbox"), "Wrong ratings");
    await user.click(dialog.getByRole("button", { name: "Reopen Review" }));

    await waitFor(() => expect(reopenReview).toHaveBeenCalledWith(ID, { assignmentId: guid(201), reason: "Wrong ratings" }));
  });

  it("sends a draft to the wizard", async () => {
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle({ state: "draft" }) });
    redirect.mockImplementation(() => {
      throw new Error("NEXT_REDIRECT");
    });

    await expect(read()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith(`/review-cycles/${ID}/edit`);
  });

  it("is the not-found page for a cycle that the company does not have", async () => {
    getReviewCycle.mockResolvedValue({ kind: "not_found" });
    notFound.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });

    await expect(read()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("shows a notice when a read fails, under the heading of the page and its way back", async () => {
    getReviewCycleParticipants.mockResolvedValue({ kind: "unavailable" });

    render(<>{await read()}</>);

    expect(screen.getByRole("alert")).toHaveTextContent("Review cycles are unavailable");
    expect(screen.getByRole("heading", { level: 1, name: "Cycle Details" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Cycles" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel Cycle" })).toBeNull();
  });
});

describe("CycleDetailsPage", () => {
  it("names the page and shows a skeleton while it loads", () => {
    render(<CycleDetailsPage params={new Promise(() => {})} searchParams={new Promise(() => {})} />);

    expect(screen.getByRole("heading", { level: 1, name: "Cycle Details" })).toBeTruthy();
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveClass("skeleton-reveal");
  });
});

describe("the reopening of one of several peer reviews", () => {
  const PEERS: ReviewCycleParticipantDto[] = [
    {
      ...PEOPLE[0]!,
      assignments: [
        work(301, "peer", "Anonymous peer", "submitted"),
        work(302, "peer", "Anonymous peer", "submitted"),
        work(303, "hr", "Hana Reyes", "not_started"),
      ],
    },
  ];

  it("numbers the reviews of the stage and names no reviewer", async () => {
    const user = renderDetails("progress", stagesOf("peer", "hr"), PEERS);

    expect(within(cellOf(0, 3)).getByText("2 of 2 submitted")).toBeTruthy();
    expect(within(cellOf(0, 3)).queryByText(/Reviewer:/)).toBeNull();
    const menu = await menuOf(user, "Peer Assessment", "Ana Done");
    expect(itemsOf(menu)).toEqual(["View response 1", "Reopen review 1", "View response 2", "Reopen review 2"]);
    expect(screen.queryByText("Anonymous peer")).toBeNull();
  });

  it("omits unfinished responses and keeps the original peer numbering", async () => {
    const user = renderDetails("progress", stagesOf("peer"), [{
      ...PEERS[0]!,
      assignments: [
        work(301, "peer", "Anonymous peer", "in_progress"),
        work(302, "peer", "Anonymous peer", "submitted"),
        work(303, "peer", "Anonymous peer", "completed"),
      ],
    }]);

    expect(itemsOf(await menuOf(user, "Peer Assessment", "Ana Done"))).toEqual([
      "View response 2", "Reopen review 2", "View response 3",
    ]);
  });

  it("names no other review of the same stage: it does not change", async () => {
    const user = renderDetails("progress", stagesOf("peer", "hr"), PEERS);

    const dialog = await reopenFrom(user, "Peer Assessment", "Ana Done", "Reopen review 1");

    expect(dialog.queryByText(/Peer review \(Anonymous peer\)/)).toBeNull();
    expect(dialog.getByText(/HR review \(Hana Reyes\) is locked again/)).toBeTruthy();
  });
});

describe("DetailsContent, History", () => {
  beforeEach(() => {
    getReviewCycle.mockResolvedValue({ kind: "ok", data: cycle() });
    getReviewCycleParticipants.mockResolvedValue({ kind: "ok", data: PEOPLE });
    getCycleResults.mockResolvedValue({ kind: "ok", data: [] });
    getCycleHistory.mockReset().mockResolvedValue({ kind: "ok", data: [] });
  });
  const open = async (tab: string) =>
    render(<>{await DetailsContent({ params: Promise.resolve({ "cycle-id": ID }), searchParams: Promise.resolve({ tab }) })}</>);

  it("reads the history for its tab only", async () => {
    await open("progress");
    expect(getCycleHistory).not.toHaveBeenCalled();

    await open("history");
    expect(getCycleHistory).toHaveBeenCalledWith(ID);
    expect(screen.getByText("Nothing is recorded for this cycle yet.")).toBeTruthy();
  });

  it("keeps the page when the history cannot be read", async () => {
    getCycleHistory.mockResolvedValue({ kind: "unavailable" });

    await open("history");

    expect(screen.getByText("The history could not be loaded. Reload the page.")).toBeTruthy();
  });
});
