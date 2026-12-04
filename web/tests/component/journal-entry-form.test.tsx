import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JournalEntryForm } from "@/features/employee-files/components/journal-entry-form";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const EMPLOYEE = "00000000-0000-0000-0000-000000000027";
const CYCLE = "00000000-0000-0000-0000-000000000141";
const FILE = `/202-files/employees/${EMPLOYEE}`;
const onAdd = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T04:00:00Z"));
  push.mockReset();
  onAdd.mockReset().mockResolvedValue({ message: null, fieldErrors: {} });
});
afterEach(() => vi.useRealTimers());

const show = () =>
  render(<JournalEntryForm employeeId={EMPLOYEE} recordedBy="Maria Angeles" cycles={[{ cycleId: CYCLE, name: "Q4 2026" }]} onAdd={onAdd} />);
type User = ReturnType<typeof userEvent.setup>;
const save = (user: User) => user.click(screen.getByRole("button", { name: "Save Entry" }));

async function choose(user: User, field: RegExp, option: string) {
  await user.click(screen.getByRole("combobox", { name: field }));
  await user.click(await screen.findByRole("option", { name: option }));
}

async function fill(user: User) {
  await user.click(screen.getByRole("button", { name: /^Entry Date/ }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /December 4th, 2026/ }));
  await choose(user, /^Entry Type/, "Achievement");
  await user.type(screen.getByRole("textbox", { name: /^Title/ }), "Helped a teammate");
  await user.type(screen.getByRole("textbox", { name: /^Description\/ Observation/ }), "Stayed to fix the release.");
}

describe("JournalEntryForm", () => {
  it("shows who records the entry, and that it cannot be changed after", () => {
    show();

    expect(screen.getByRole("heading", { level: 1, name: "New Journal Entry" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to 202 Files" })).toHaveAttribute("href", `${FILE}?tab=journal`);
    const recordedBy = screen.getByRole("textbox", { name: "Recorded By" });
    expect(recordedBy).toHaveValue("Maria Angeles");
    expect(recordedBy).toBeDisabled();
    // A date box that can be changed has the border of an input, so it does not read as disabled.
    expect(screen.getByRole("button", { name: /^Entry Date/ })).toHaveClass("border-input", "bg-transparent");
    expect(screen.getByText("An entry cannot be edited or deleted after you add it.")).toBeVisible();
  });

  it("adds the entry with the shared request shape, with no author in it, and returns to the journal", async () => {
    show();
    const user = userEvent.setup();
    await fill(user);
    await choose(user, /^Related Evaluation Cycle/, "Q4 2026");

    await save(user);

    await waitFor(() =>
      expect(onAdd).toHaveBeenCalledWith({
        employeeId: EMPLOYEE,
        entryDate: "2026-12-04",
        entryType: "Achievement",
        title: "Helped a teammate",
        description: "Stayed to fix the release.",
        cycleId: CYCLE,
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith(`${FILE}?tab=journal&saved=entry`));
  });

  it("sends no cycle when none is chosen", async () => {
    show();
    const user = userEvent.setup();
    await fill(user);

    await save(user);

    await waitFor(() => expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ cycleId: null })));
  });

  it("names every missing field under it, takes the focus to the first, and sends nothing", async () => {
    show();

    await save(userEvent.setup());

    expect(await screen.findByText("Choose a date.")).toBeVisible();
    expect(screen.getAllByText("This field is required.")).toHaveLength(3);
    await waitFor(() => expect(screen.getByRole("button", { name: /^Entry Date/ })).toHaveFocus());
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("shows the refusal of the API and stays", async () => {
    onAdd.mockResolvedValue({ message: "Choose an employee of your company.", fieldErrors: {} });
    show();
    const user = userEvent.setup();
    await fill(user);

    await save(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose an employee of your company.");
    expect(push).not.toHaveBeenCalled();
  });

  it("asks before leaving unsaved words, and leaves when told to", async () => {
    show();
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: /^Title/ }), "Draft");

    await user.click(screen.getByRole("link", { name: "Back to 202 Files" }));

    const ask = within(await screen.findByRole("alertdialog", { name: "Leave without saving?" }));
    expect(push).not.toHaveBeenCalled();
    await user.click(ask.getByRole("button", { name: "Discard Changes" }));
    expect(push).toHaveBeenCalledWith(`${FILE}?tab=journal`);
  });
});
