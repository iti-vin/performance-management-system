import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NoticeDialog, type NoticeDialogProps } from "@/features/employee-files/components/notice-dialog";

vi.mock("next/navigation", async () => await import("../utils/search-params"));

const TAKEN = { message: null, fieldErrors: {} };
const ID = "00000000-0000-0000-0000-000000000231";

function notice(overrides: Partial<NoticeDialogProps["notice"]> = {}): NoticeDialogProps["notice"] {
  return {
    noticeId: ID,
    employeeId: "00000000-0000-0000-0000-000000000027",
    category: "Attendance",
    subject: "Unexcused tardiness",
    body: "Logs show four late arrivals.",
    explanationDeadline: "2026-12-08",
    incidentDate: "2026-11-28",
    incidentReference: "ATT-0114",
    status: "issued",
    explanationText: null,
    explanationSubmittedAt: null,
    earlyCloseReason: null,
    cancelReason: null,
    issuedAt: "2026-12-03T01:00:00.000Z",
    closedAt: null,
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
    ...overrides,
  };
}

const record: NonNullable<NoticeDialogProps["record"]> = {
  issuedBy: "Maria Angeles",
  readReceipt: "Read on Dec 3, 2026 at 10:14 AM",
  entries: [{ id: "e1", title: "Draft Created", line: "Nov 30, 2026 by Maria Angeles", reason: null }],
};

const actions = { onIssue: vi.fn(), onClose: vi.fn(), onCancel: vi.fn() };

function show(props: Partial<NoticeDialogProps> = {}) {
  window.history.replaceState(null, "", `?tab=nte&notice=${ID}`);
  return render(<NoticeDialog notice={notice()} canAct record={record} today="2026-12-05" editHref="/edit" {...actions} {...props} />);
}

const view = () => within(screen.getByRole("dialog", { name: "Unexcused tardiness" }));
const footer = () =>
  [...(screen.getByRole("dialog").querySelector("[data-slot=dialog-footer]")?.querySelectorAll("button") ?? [])].map((button) => button.textContent);

beforeEach(() => {
  for (const action of Object.values(actions)) action.mockReset().mockResolvedValue(TAKEN);
});

describe("NoticeDialog", () => {
  it("shows HR the notice with its status, who issued it, the read receipt, and the history", () => {
    show();
    const dialog = view();

    expect(dialog.getByText("Issued notice · Contents are locked while awaiting employee explanation")).toBeVisible();
    for (const words of ["Notice to Explain", "Issued", "Attendance", "Dec 8, 2026", "Nov 28, 2026", "ATT-0114", "Maria Angeles", "Read on Dec 3, 2026 at 10:14 AM", "Logs show four late arrivals.", "Record History", "Draft Created", "Nov 30, 2026 by Maria Angeles"]) {
      expect(dialog.getAllByText(words)[0], words).toBeVisible();
    }
  });

  it.each([
    ["a draft", { status: "draft" as const, issuedAt: null }, "2026-12-05", ["Cancel NTE", "Issue NTE"]],
    ["an issued notice before its deadline passes", {}, "2026-12-08", ["Cancel NTE", "Close Early With Exception"]],
    ["an issued notice after its deadline", {}, "2026-12-09", ["Cancel NTE", "Close NTE"]],
    ["an explained notice", { status: "responded" as const, explanationText: "My side." }, "2026-12-05", ["Close NTE"]],
    ["a closed notice", { status: "closed" as const }, "2026-12-05", []],
    ["a cancelled notice", { status: "cancelled" as const, cancelReason: "Wrong person" }, "2026-12-05", []],
  ])("offers HR the actions of %s", (_name, overrides, today, labels) => {
    show({ notice: notice(overrides), today });

    expect(footer()).toEqual(labels);
  });

  it("offers an edit of a draft only", () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });

    expect(view().getByRole("link", { name: "Edit draft" })).toHaveAttribute("href", "/edit");
    expect(view().getByText("HR confidential draft. Review details before issuing to the employee.")).toBeVisible();
  });

  it("keeps the explanation and the reasons that the notice holds", () => {
    show({ notice: notice({ status: "closed", explanationText: "I was ill.", earlyCloseReason: "Settled in a meeting" }) });

    expect(view().getByText("I was ill.")).toBeVisible();
    expect(view().getByText("Settled in a meeting")).toBeVisible();
    expect(view().queryByRole("link", { name: "Edit draft" })).toBeNull();
  });

  it("gives a manager the notice to read: no button, no issuer, and no history", () => {
    show({ canAct: false, record: null });

    expect(footer()).toEqual([]);
    expect(view().queryByText("Issued By")).toBeNull();
    expect(view().queryByText("Record History")).toBeNull();
  });

  it("closes by taking the notice out of the address", async () => {
    show();

    await userEvent.setup().click(view().getByRole("button", { name: "Close" }));

    expect(window.location.search).toBe("?tab=nte");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows nothing when the address names another notice", () => {
    show({ notice: notice({ noticeId: "00000000-0000-0000-0000-000000000999" }) });

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("replaces the view with the cancel dialog, asks for a reason, and returns to the list", async () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });
    const user = userEvent.setup();

    await user.click(view().getByRole("button", { name: "Cancel NTE" }));

    const cancel = within(await screen.findByRole("dialog", { name: "Cancel Draft" }));
    expect(screen.queryByRole("dialog", { name: "Unexcused tardiness" })).toBeNull();
    expect(cancel.getByText("Are you sure you want to cancel this record? This action cannot be undone.")).toBeVisible();
    expect(cancel.getByRole("button", { name: "Confirm" })).toHaveClass("bg-destructive");
    await user.click(cancel.getByRole("button", { name: "Confirm" }));
    expect(actions.onCancel).not.toHaveBeenCalled();

    await user.type(cancel.getByPlaceholderText("Enter description"), "Wrong employee");
    await user.click(cancel.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(actions.onCancel).toHaveBeenCalledWith({ cancelReason: "Wrong employee" }));
    await waitFor(() => expect(window.location.search).toBe("?tab=nte"));
  });

  it("names the cancel dialog of an issued notice after the notice", async () => {
    show();
    await userEvent.setup().click(view().getByRole("button", { name: "Cancel NTE" }));

    expect(await screen.findByRole("dialog", { name: "Cancel NTE" })).toBeVisible();
  });

  it("issues a draft after a confirmation, and shows the view again", async () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });
    const user = userEvent.setup();

    await user.click(view().getByRole("button", { name: "Issue NTE" }));
    await user.click(await screen.findByRole("button", { name: "Issue" }));

    await waitFor(() => expect(actions.onIssue).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("dialog", { name: "Unexcused tardiness" })).toBeVisible();
  });

  it("asks for a reason to close early, and plainly after the deadline", async () => {
    const first = show();
    const user = userEvent.setup();
    await user.click(view().getByRole("button", { name: "Close Early With Exception" }));
    await user.type(await screen.findByRole("textbox", { name: /Reason for early closure/ }), "Settled");
    await user.click(screen.getByRole("button", { name: "Close Early" }));
    await waitFor(() => expect(actions.onClose).toHaveBeenCalledWith({ earlyCloseReason: "Settled" }));
    first.unmount();

    show({ today: "2026-12-09" });
    await user.click(view().getByRole("button", { name: "Close NTE" }));
    const confirm = within(await screen.findByRole("alertdialog", { name: "Close this notice?" }));
    await user.click(confirm.getByRole("button", { name: "Close NTE" }));
    await waitFor(() => expect(actions.onClose).toHaveBeenLastCalledWith({}));
  });

  it("opens the view again with the reason of a refusal", async () => {
    actions.onCancel.mockResolvedValue({ message: "This notice changed. Reload the page.", fieldErrors: {} });
    show();
    const user = userEvent.setup();

    await user.click(view().getByRole("button", { name: "Cancel NTE" }));
    await user.type(await screen.findByPlaceholderText("Enter description"), "Late");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This notice changed. Reload the page.");
    expect(window.location.search).toContain(`notice=${ID}`);
  });
});
