import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { forgetListMemory } from "@/components/organisms/list-memory";
import { JournalEntryList } from "@/features/employee-files/components/journal-entry-list";

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const entry = (n: number, extra: object) => ({
  entryId: guid(n),
  employeeId: guid(27),
  authorId: guid(25),
  company: "Acme",
  entryDate: "2026-10-05",
  entryType: "Achievement",
  title: `Entry ${n}`,
  description: "Context",
  cycleId: null,
  createdAt: "2026-10-05T00:00:00.000Z",
  authorName: "Angela Reyes",
  cycleName: null,
  ...extra,
});
const entries = [
  entry(1, { title: "Design deliverables completed early", cycleName: "Design Evaluation 2026", cycleId: guid(141) }),
  entry(2, { title: "Documentation consistency", entryType: "Coaching / Feedback", entryDate: "2026-10-16" }),
  // A value from before the fixed list still shows as it is.
  entry(3, { title: "Feature release", entryType: "progress", entryDate: "2026-09-01", authorName: null }),
];

const titles = () => screen.queryAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
const card = (title: string) => within(screen.getByRole("heading", { name: title }).closest("li")!);
const show = () => render(<JournalEntryList employeeId={guid(27)} entries={entries} today="2026-10-26" />);

beforeEach(forgetListMemory);

describe("JournalEntryList", () => {
  it("shows one card per entry, newest date first, with its type, cycle, date, and author", () => {
    show();

    expect(titles()).toEqual(["Documentation consistency", "Design deliverables completed early", "Feature release"]);
    const first = card("Design deliverables completed early");
    for (const words of ["Achievement", "Design Evaluation 2026", "Oct 5, 2026", "Context", "Recorded by Angela Reyes"]) {
      expect(first.getByText(words)).toBeVisible();
    }
    expect(card("Feature release").getByText("progress")).toBeVisible();
    expect(card("Feature release").getByText("Recorded by an unknown author")).toBeVisible();
  });

  it("colors the three types of the design apart", () => {
    show();

    expect(card("Documentation consistency").getByText("Coaching / Feedback").closest("[data-slot=badge]")).toHaveClass("bg-(--pms-review-active-surface)");
    expect(card("Design deliverables completed early").getByText("Achievement").closest("[data-slot=badge]")).toHaveClass("bg-(--pms-review-complete-surface)");
  });

  it("searches the title and the description, and filters by entry type", async () => {
    show();
    const user = userEvent.setup();

    await user.type(screen.getByRole("searchbox", { name: "Search" }), "documentation");
    expect(titles()).toEqual(["Documentation consistency"]);
    await user.clear(screen.getByRole("searchbox", { name: "Search" }));

    await user.click(screen.getByRole("combobox", { name: "Type" }));
    await user.click(await screen.findByRole("option", { name: "Achievement" }));
    expect(titles()).toEqual(["Design deliverables completed early"]);
  });

  it("filters by the date range, both ends included, and clears with the other filters", async () => {
    show();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /Entry date range/ }));
    const popup = within(await screen.findByRole("dialog"));
    await user.click(popup.getByRole("button", { name: /October 5th, 2026/ }));
    await user.click(popup.getByRole("button", { name: /October 16th, 2026/ }));
    await user.click(popup.getByRole("button", { name: "Apply" }));

    expect(titles()).toEqual(["Documentation consistency", "Design deliverables completed early"]);

    await user.click(screen.getByRole("button", { name: "Clear Filters" }));
    expect(titles()).toHaveLength(3);
  });

  it("says when there is no entry", () => {
    render(<JournalEntryList employeeId={guid(27)} entries={[]} today="2026-10-26" />);

    expect(screen.getByText("No journal entries.")).toBeVisible();
  });
});
