import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NoticeDraftForm } from "@/features/employee-files/components/notice-draft-form";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const EMPLOYEE = "00000000-0000-0000-0000-000000000027";
const FILE = `/202-files/employees/${EMPLOYEE}`;
const onSave = vi.fn();
const draft = {
  category: "conduct",
  subject: "Old",
  body: "Old body",
  explanationDeadline: "2026-12-10",
  incidentDate: "2026-11-28",
  incidentReference: "INC-1",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-05T04:00:00Z"));
  push.mockReset();
  onSave.mockReset().mockResolvedValue({ message: null, fieldErrors: {} });
});
afterEach(() => vi.useRealTimers());

type User = ReturnType<typeof userEvent.setup>;

async function pickDay(user: User, field: RegExp, day: RegExp) {
  await user.click(screen.getByRole("button", { name: field }));
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: day }));
}

async function fill() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: /^Category/ }));
  await user.click(await screen.findByRole("option", { name: "Attendance" }));
  await pickDay(user, /^Explanation Deadline/, /December 12th, 2026/);
  await user.type(screen.getByRole("textbox", { name: /^Subject/ }), "Late arrival");
  await user.type(screen.getByRole("textbox", { name: /^Notice Body/ }), "You arrived late three times.");
  return user;
}

const show = (props: { draft?: typeof draft } = {}) => render(<NoticeDraftForm employeeId={EMPLOYEE} today="2026-12-05" onSave={onSave} {...props} />);

describe("NoticeDraftForm", () => {
  it("saves a new draft with the shared request shape and returns to the notices", async () => {
    show();
    expect(screen.getByRole("heading", { level: 1, name: "New Notice to Explain" })).toBeVisible();
    expect(screen.getByText("Record a confidential performance log.")).toBeVisible();
    const user = await fill();

    await user.click(screen.getByRole("button", { name: "Save Draft For Review" }));

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        employeeId: EMPLOYEE,
        category: "Attendance",
        subject: "Late arrival",
        body: "You arrived late three times.",
        explanationDeadline: "2026-12-12",
        incidentDate: null,
        incidentReference: null,
      }),
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith(`${FILE}?tab=nte&saved=draft`));
  });

  it("names every missing field and sends nothing", async () => {
    show();

    await userEvent.setup().click(screen.getByRole("button", { name: "Save Draft For Review" }));

    expect(await screen.findAllByText("This field is required.")).toHaveLength(3);
    expect(screen.getByText("Choose a date.")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  // The stored text is a calendar day: reading it as UTC would show the day before west of Greenwich.
  it("starts from a saved draft, keeps its stored category, and names the button Save Changes", async () => {
    show({ draft });

    expect(screen.getByRole("heading", { level: 1, name: "Edit Notice to Explain" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: /^Category/ })).toHaveTextContent("conduct");
    expect(screen.getByRole("button", { name: /^Explanation Deadline/ })).toHaveTextContent("12/10/2026");
    expect(screen.getByRole("button", { name: /^Incident Date/ })).toHaveTextContent("11/28/2026");
    expect(screen.getByRole("textbox", { name: "Reference" })).toHaveValue("INC-1");
    expect(screen.queryByRole("button", { name: "Save Draft For Review" })).toBeNull();

    await userEvent.setup().click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ employeeId: EMPLOYEE, ...draft }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`${FILE}?tab=nte&saved=updated`));
  });

  it("refuses a deadline before today", async () => {
    show({ draft: { ...draft, explanationDeadline: "2026-12-04" } });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("The deadline cannot be before today.")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("puts a field error of the API under its field and the rest at the top", async () => {
    onSave.mockResolvedValue({ message: "Choose an active employee of your company.", fieldErrors: { subject: "Too long." } });
    show({ draft });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByText("Choose an active employee of your company.")).toBeVisible();
    expect(screen.getByRole("textbox", { name: /^Subject/ })).toHaveAccessibleDescription("Too long.");
    expect(push).not.toHaveBeenCalled();
  });

  it("goes back with no question while nothing changed", async () => {
    show({ draft });

    await userEvent.setup().click(screen.getByRole("link", { name: "Back to 202 Files" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });
});
