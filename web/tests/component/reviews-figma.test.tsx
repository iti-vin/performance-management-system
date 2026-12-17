import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewListQueryDto, ReviewListRowDto } from "@pms/shared-types";

import ReviewsPage from "@/app/(workspace)/reviews/(list)/page";
import { ReviewList } from "@/features/review-cycles/components/review-list";
import { scopeReviewParams } from "@/features/review-cycles/services/review-list-params";
import { cellText } from "../helpers/cell-text";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/features/review-cycles/components/reviews-content", () => ({ ReviewsContent: () => null }));
beforeEach(() => replace.mockReset());

const CYCLE_ID = "00000000-0000-0000-0000-000000000141";
const ROW: ReviewListRowDto = {
  assignmentId: "17d1d193-0fc3-41e1-a13f-a45217488d5d",
  cycleId: CYCLE_ID,
  cycleName: "CY2026-Q4",
  cycleState: "cancelled",
  subjectName: "Ana Reyes",
  subjectPosition: "Software Engineer",
  subjectDepartment: "IT",
  isAssignedToCaller: true,
  evaluatorName: "Maria Santos",
  perspective: "manager",
  evaluationType: "both",
  state: "in_progress",
  deadline: "2026-12-04T16:00:00.000Z",
  isOverdue: false,
};

function renderList(params: Partial<ReviewListQueryDto> = {}, rows: ReviewListRowDto[] = [ROW]) {
  render(
    <ReviewList
      page={{ items: rows, page: 1, pageSize: 10, totalItems: rows.length, cycles: [{ cycleId: CYCLE_ID, name: "CY2026-Q4" }], departments: ["IT"] }}
      params={{ page: 1, pageSize: 10, ...params }}
      isAdmin
      isManager
    />,
  );
}

const headings = () => screen.getAllByRole("columnheader").map((cell) => cell.textContent);
const cells = () => within(screen.getAllByRole("row")[1]!).getAllByRole("cell").map((cell) => cellText(cell));
const filterNames = () =>
  screen
    .getAllByRole("combobox")
    .map((box) => box.querySelector('[data-slot="select-value"]')?.textContent)
    .filter((text) => !text?.includes("per page"));

describe("All Reviews, as in Figma", () => {
  it.each([[undefined], ["team" as const]])("holds these columns on the %s tab", (view) => {
    renderList({ view });

    expect(headings()).toEqual(["Employee Name", "Review Cycle", "Evaluation Type", "Reviewer", "Due Date", "Status"]);
  });

  it("writes only the name, the cycle, what is evaluated, the reviewer, the date, and the status", () => {
    renderList();

    expect(cells()).toEqual(["Ana Reyes: open the Manager review in CY2026-Q4", "CY2026-Q4", "Goals & Behavioral", "Maria Santos", "Dec 5, 2026", "In Progress"]);
  });

  it.each([
    ["goals" as const, "Goals"],
    ["behavioral" as const, "Behavioral"],
  ])("writes %s as words", (evaluationType, words) => {
    renderList({}, [{ ...ROW, evaluationType }]);

    expect(cells()[2]).toBe(words);
  });

  it("offers the search, the cycle, and the status, in that order", () => {
    renderList();

    expect(screen.getByRole("searchbox")).toHaveAttribute("placeholder", "Search");
    expect(filterNames()).toEqual(["All Review Cycles", "All Statuses"]);
    expect(screen.queryByRole("combobox", { name: /review type|cycle state/i })).toBeNull();
  });
});

describe("My Reviews, as in Figma", () => {
  it("adds the review type to the columns", () => {
    renderList({ view: "mine" });

    expect(headings()).toEqual(["Employee Name", "Review Cycle", "Evaluation Type", "Review Type", "Reviewer", "Due Date", "Status"]);
    expect(cells()[3]).toBe("Manager");
  });

  it("offers the status alone, with no cycle filter", () => {
    renderList({ view: "mine" });

    expect(filterNames()).toEqual(["All Statuses"]);
  });

  it("drops the chosen cycle on the way to the tab, since the tab has no control for it", async () => {
    renderList({ cycleId: CYCLE_ID, state: "locked" });

    await userEvent.setup().click(screen.getByRole("tab", { name: "My Reviews" }));

    expect(replace).toHaveBeenLastCalledWith("/reviews?state=locked&view=mine", { scroll: false });
  });
});

describe("a filter with no control", () => {
  const params: ReviewListQueryDto = { page: 1, pageSize: 10, cycleId: CYCLE_ID, cycleState: "active", perspective: "hr", state: "locked" };

  it.each(["ADMIN", "MANAGER", undefined])("is not read from the URL for %s", (role) => {
    expect(scopeReviewParams(params, role)).toMatchObject({ cycleState: undefined, perspective: undefined, cycleId: CYCLE_ID, state: "locked" });
  });

  it("includes the cycle on My Reviews", () => {
    expect(scopeReviewParams({ ...params, view: "mine" }, "ADMIN").cycleId).toBeUndefined();
  });
});

describe("View Results", () => {
  it("has no Results action at the top of All Reviews", () => {
    render(<ReviewsPage searchParams={Promise.resolve({})} />);

    expect(screen.queryByRole("link", { name: "View Results" })).toBeNull();
  });
});
