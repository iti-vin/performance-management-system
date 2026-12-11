import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportOptionsDto } from "@pms/shared-types";

import { ReportCatalog } from "@/features/reports/components/report-catalog";
import { ReportFilterDialog } from "@/features/reports/components/report-filter-dialog";

// The viewer has its own tests: here it only says which file it was given.
vi.mock("@/features/reports/components/report-pdf-viewer", () => ({
  default: ({ pdfHref, onChangeFilters }: { pdfHref: string; onChangeFilters: () => void }) => (
    <div>
      <p data-testid="viewer">{pdfHref}</p>
      <button type="button" onClick={onChangeFilters}>Change filters</button>
    </div>
  ),
}));

const onGenerate = vi.fn();

const options: ReportOptionsDto = {
  isHr: false,
  employees: [{ id: "00000000-0000-0000-0000-000000000003", name: "Eve Cruz", code: "EMP-Eve" }],
  departments: ["Design", "Engineering"],
  positions: ["Engineer"],
  cycles: [{ id: "00000000-0000-0000-0000-000000000101", name: "Q3 Review" }],
  competencies: ["Teamwork"],
};
const TODAY = "2026-12-11";
const card = (title: string) => screen.getByRole("button", { name: new RegExp(title) });
const select = (name: string) => screen.getByRole("combobox", { name });

async function open(title: string) {
  const user = userEvent.setup();
  render(<ReportCatalog options={options} today={TODAY} />);
  await user.click(card(title));
  return { user, dialog: screen.getByRole("dialog", { name: `Filter ${title}` }) };
}

beforeEach(() => onGenerate.mockClear());

describe("ReportCatalog", () => {
  it("offers the ten reports, each as one button with its words", () => {
    render(<ReportCatalog options={options} today={TODAY} />);

    expect(screen.getAllByRole("button")).toHaveLength(10);
    expect(card("Performance Evaluation Summary")).toHaveTextContent(
      "Official employee ratings for a review cycle, with finalization and release status.",
    );
  });

  it("opens the filters of the chosen report with this quarter and today", async () => {
    const { dialog } = await open("Performance Evaluation Summary");

    for (const name of ["Employee", "Department", "Position", "Review Cycle", "Release Status"]) {
      expect(within(dialog).getByRole("combobox", { name })).toHaveTextContent("All");
    }
    expect(within(dialog).getByRole("button", { name: /Period From/ })).toHaveTextContent("10/01/2026");
    expect(within(dialog).getByRole("button", { name: /Period To/ })).toHaveTextContent("12/31/2026");
    expect(within(dialog).getByRole("button", { name: /As of Date/ })).toHaveTextContent("12/11/2026");
  });

  it("shows the report of the chosen filters in a dialog on the same page", async () => {
    const { user } = await open("Performance Evaluation Summary");

    await user.click(select("Department"));
    await user.click(await screen.findByRole("option", { name: "Design" }));
    await user.click(screen.getByRole("button", { name: "Generate Report" }));

    // The gray body is clipped to the round corners of the dialog.
    expect(await screen.findByRole("dialog", { name: "Performance Evaluation Summary" })).toHaveClass("overflow-hidden");
    expect((await screen.findByTestId("viewer")).textContent).toBe(
      "/reports/evaluation-summary/pdf?from=2026-10-01&to=2026-12-31&asOf=2026-12-11&department=Design",
    );
  });

  it("goes back to the filters of the shown report", async () => {
    const { user } = await open("Performance Evaluation Summary");
    await user.click(select("Department"));
    await user.click(await screen.findByRole("option", { name: "Design" }));
    await user.click(screen.getByRole("button", { name: "Generate Report" }));

    await user.click(await screen.findByRole("button", { name: "Change filters" }));

    expect(await screen.findByRole("dialog", { name: "Filter Performance Evaluation Summary" })).toBeTruthy();
    expect(select("Department")).toHaveTextContent("Design");
  });

  it("puts every filter back with Clear Filters", async () => {
    const { user } = await open("Performance Evaluation Summary");

    await user.click(select("Department"));
    await user.click(await screen.findByRole("option", { name: "Design" }));
    await user.click(screen.getByRole("button", { name: "Clear Filters" }));

    expect(select("Department")).toHaveTextContent("All");
  });

  it("offers a manager no unreleased results, and trends no employee", async () => {
    const { user } = await open("Performance Evaluation Summary");
    await user.click(select("Release Status"));
    expect(await screen.findByRole("option", { name: "Released" })).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Not released" })).toBeNull();
  });

  it("shows trends no employee filter", async () => {
    const { dialog } = await open("Performance Trends and Department Comparison");
    expect(within(dialog).queryByRole("combobox", { name: "Employee" })).toBeNull();
  });

  it("says under Period To that it is before Period From, and opens nothing", async () => {
    const user = userEvent.setup();
    render(
      <ReportFilterDialog
        reportId="evaluation-summary"
        options={options}
        initial={{ from: "2027-01-01", to: "2026-12-31", asOf: TODAY }}
        today={TODAY}
        onClose={() => undefined}
        onGenerate={onGenerate}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Generate Report" }));

    expect(screen.getByText("Period To must be on or after Period From.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Period To/ })).toHaveAttribute("aria-invalid", "true");
    expect(onGenerate).not.toHaveBeenCalled();
  });
});
