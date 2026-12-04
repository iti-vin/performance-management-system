import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FILTER_ALL, FilterBar } from "@/components/molecules/filter-bar";
import { PageHeader } from "@/components/molecules/page-header";
import { TableCard } from "@/components/molecules/table-card";
import { FilteredTable } from "@/components/organisms/filtered-table";
import { ListingPageTemplate } from "@/components/templates/listing-page-template";
import { ReviewList } from "@/features/review-cycles/components/review-list";
import { GoalTemplateListing } from "@/features/review-templates/components/goal-template-listing";
import { DEFAULT_GOAL_TEMPLATE_PARAMS } from "@/features/review-templates/services/goal-template-selection";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const card = (element: HTMLElement) => element.closest('[data-slot="card"]');

describe("PageHeader", () => {
  it("centers the action on the title block, and renders no action box without one", () => {
    const { container, rerender } = render(<PageHeader title="Review Cycles" actions={<button type="button">Create Cycle</button>} />);
    expect(container.querySelector("header")).toHaveClass("items-center", "justify-between");

    rerender(<PageHeader title="Reviews" />);
    expect(container.querySelector("header")?.children).toHaveLength(1);
  });
});

describe("ListingPageTemplate", () => {
  it("puts no card around its content", () => {
    render(
      <ListingPageTemplate title="Reviews">
        <p>Rows</p>
      </ListingPageTemplate>,
    );

    expect(screen.getByText("Rows").closest(".rounded-pms-card")).toBeNull();
  });
});

describe("TableCard", () => {
  it("holds the table and its footer in one card", () => {
    render(
      <TableCard footer={<span>Pager</span>}>
        <span>Table</span>
      </TableCard>,
    );

    expect(card(screen.getByText("Pager"))).not.toBeNull();
    expect(card(screen.getByText("Pager"))).toBe(card(screen.getByText("Table")));
  });
});

const ONE_CARD_CASES = [
  [
    "FilteredTable",
    <FilteredTable
      key="f"
      caption="People"
      rows={["Ana"]}
      columns={[{ id: "name", heading: "Name", renderCell: (row: string) => row }]}
      getRowId={(row) => row}
      searchPlaceholder="Search..."
      searchText={(row) => row}
      filters={[]}
      emptyMessage="None"
      noMatchMessage="No match"
    />,
  ],
  [
    "ReviewList",
    <ReviewList
      key="r"
      page={{
        items: [
          {
            assignmentId: "17d1d193-0fc3-41e1-a13f-a45217488d5d",
            cycleId: "00000000-0000-0000-0000-000000000141",
            cycleName: "CY2026-Q4",
            cycleState: "active",
            subjectName: "Ana Reyes",
            subjectPosition: null,
            subjectDepartment: null,
            isAssignedToCaller: false,
            evaluationType: "both",
            evaluatorName: "Maria Santos",
            perspective: "manager",
            state: "in_progress",
            deadline: null,
            isOverdue: false,
          },
        ],
        page: 1,
        pageSize: 10,
        totalItems: 1,
        cycles: [],
        departments: [],
      }}
      params={{ page: 1, pageSize: 10 }}
      isAdmin
      isManager={false}
    />,
  ],
  [
    "GoalTemplateListing",
    <GoalTemplateListing
      key="g"
      rows={[
        {
          templateId: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
          position: "Software Engineer",
          company: "Mayon Consolidated Inc.",
          name: "Engineer Goals",
          description: null,
          status: "published",
          currentVersion: 1,
          publishedBy: null,
          publishedAt: null,
          createdAt: "2026-11-01T00:00:00.000Z",
          updatedAt: "2026-11-05T00:00:00.000Z",
          indicatorCount: 3,
        },
      ]}
      total={1}
      page={1}
      params={DEFAULT_GOAL_TEMPLATE_PARAMS}
    />,
  ],
] as const;

describe.each(ONE_CARD_CASES)("%s", (_name, element) => {
  it("puts the table and the pager in one card, with the search outside it", () => {
    const { container } = render(element);

    const tableCard = card(screen.getByRole("table"));
    expect(tableCard).not.toBeNull();
    expect(card(screen.getByRole("navigation", { name: "Listing pagination" }))).toBe(tableCard);
    expect(card(screen.getByRole("searchbox"))).toBeNull();
    // A wrapper that bleeds out of a card would scroll the page sideways without one.
    expect(container.querySelector(".-mx-4")).toBeNull();
  });
});

describe("FilterBar", () => {
  const status = {
    id: "status",
    label: "Status",
    allLabel: "All statuses",
    options: [{ value: "locked", label: "Locked" }],
    onChange: vi.fn(),
  };

  it("names each control for assistive technology, with no label on screen", () => {
    render(<FilterBar searchLabel="Search" searchValue="" onSearchChange={vi.fn()} filters={[{ ...status, value: FILTER_ALL }]} />);

    expect(screen.getByText("Search")).toHaveClass("sr-only");
    expect(screen.getByText("Status")).toHaveClass("sr-only");
    expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("All statuses");
    expect(screen.queryByRole("button", { name: "Clear Filters" })).toBeNull();
  });

  it("shows the chosen item alone, with no filter name before it, and clears every filter", async () => {
    const onSearchChange = vi.fn();
    render(<FilterBar searchLabel="Search" searchValue="" onSearchChange={onSearchChange} filters={[{ ...status, value: "locked" }]} />);

    // The box ends with its arrow, so the words are matched from the start.
    expect(screen.getByRole("combobox", { name: "Status" }).textContent).toMatch(/^Locked/);

    await userEvent.setup().click(screen.getByRole("button", { name: "Clear Filters" }));
    expect(onSearchChange).toHaveBeenCalledWith("");
    expect(status.onChange).toHaveBeenCalledWith(FILTER_ALL);
  });
});
