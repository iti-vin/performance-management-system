import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";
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
  groups: [{ label: "This week", entries: [{ title: "Draft Created", person: "Maria Angeles", occurredAt: "2026-11-30T01:00:00.000Z", time: "Nov 30" }] }],
};

const actions = { onIssue: vi.fn(), onClose: vi.fn(), onCancel: vi.fn() };

function show({ today = "2026-12-05", url = `?tab=nte&notice=${ID}`, ...props }: Partial<NoticeDialogProps> & { today?: string; url?: string } = {}) {
  window.history.replaceState(null, "", url);
  return render(
    <TooltipProvider>
      <NoticeDialog notice={notice()} record={record} staffActions={{ today, editHref: "/edit", ...actions }} {...props} />
    </TooltipProvider>,
  );
}

const view = () => within(screen.getByRole("dialog", { name: "Unexcused tardiness" }));
const footer = () =>
  [...(screen.getByRole("dialog").querySelector("[data-slot=dialog-footer]")?.querySelectorAll("button") ?? [])].map((button) => button.textContent);

beforeEach(() => {
  for (const action of Object.values(actions)) action.mockReset().mockResolvedValue(TAKEN);
});

afterEach(() => vi.restoreAllMocks());

describe("NoticeDialog", () => {
  it("shows HR the notice with its status, who issued it, and the read receipt", () => {
    show();
    const dialog = view();

    expect(dialog.getByText("Issued notice · Contents are locked while awaiting employee explanation")).toBeVisible();
    for (const words of ["Notice to Explain", "Issued", "Attendance", "Dec 8, 2026", "Nov 28, 2026", "ATT-0114", "Maria Angeles", "Read on Dec 3, 2026 at 10:14 AM", "Logs show four late arrivals."]) {
      expect(dialog.getAllByText(words)[0], words).toBeVisible();
    }
  });

  it("uses the wide form width with viewport gutters and the reference's unblurred backdrop", () => {
    show();
    const dialog = screen.getByRole("dialog", { name: "Unexcused tardiness" });
    expect(dialog).toHaveClass("inset-x-4", "mx-auto", "w-auto", "sm:max-w-(--container-pms-form)");
    expect(dialog).not.toHaveClass("sm:max-w-sm", "left-1/2", "-translate-x-1/2");
    expect(document.querySelector("[data-slot=dialog-overlay]")).toHaveClass("supports-backdrop-filter:backdrop-blur-none");
  });

  it("toggles Record History inside the dialog and returns focus on Escape", async () => {
    const user = userEvent.setup();
    show();
    const history = view().getByRole("button", { name: "History" });
    expect(history).toHaveAttribute("aria-expanded", "false");
    expect(view().queryByRole("complementary", { name: "Record History" })).toBeNull();

    await user.click(history);
    const panel = within(view().getByRole("complementary", { name: "Record History" }));
    expect(history).toHaveAttribute("aria-controls", panel.getByRole("heading", { name: "Record History" }).closest("aside")?.id);
    expect(history).toHaveAttribute("aria-expanded", "true");
    expect(panel.getByText("Draft Created")).toBeVisible();
    expect(panel.getByText("Maria Angeles")).toBeVisible();

    await user.keyboard("{Escape}");
    expect(view().queryByRole("complementary", { name: "Record History" })).toBeNull();
    expect(history).toHaveFocus();
    expect(window.location.search).toContain(`notice=${ID}`);
  });

  it("opens the mobile history drawer over the notice and restores focus on Escape", async () => {
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...matchMedia(query), matches: query === "(width < 1024px)",
    }));
    const user = userEvent.setup();
    show();
    const history = view().getByRole("button", { name: "History" });

    await user.click(history);
    expect(screen.getByRole("dialog", { name: "Record History" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Record History" })).toBeNull();
    expect(view().getByRole("button", { name: "History" })).toBe(history);
    expect(history).toHaveFocus();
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
    show({ notice: notice({ status: "draft", issuedAt: null }), record: { ...record, issuedBy: "Not issued" } });

    expect(view().getByRole("link", { name: "Edit draft" })).toHaveAttribute("href", "/edit");
    expect(view().getByRole("button", { name: "History" })).toBeVisible();
    expect(view().getByText("Not issued")).toBeVisible();
    expect(view().getByText("HR confidential draft. Review details before issuing to the employee.")).toBeVisible();
  });

  it("shows icon labels on hover and keyboard focus after opening the notice", async () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });
    const user = userEvent.setup();
    const dialog = screen.getByRole("dialog", { name: "Unexcused tardiness" });
    await waitFor(() => expect(dialog).toHaveFocus());
    // The box only holds the focus, so it draws no ring around the whole dialog.
    expect(dialog).toHaveClass("outline-none!");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    for (const [role, name] of [["button", "History"], ["link", "Edit draft"], ["button", "Close"]]) {
      const icon = view().getByRole(role, { name });
      await user.tab();
      expect(icon).toHaveFocus();
      expect(await screen.findByRole("tooltip")).toHaveTextContent(name);
    }

    await user.tab();
    for (const [role, name] of [["button", "History"], ["link", "Edit draft"], ["button", "Close"]]) {
      const icon = view().getByRole(role, { name });
      await user.hover(icon);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(name);
      await user.unhover(icon);
      await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    }
  });

  it("keeps the explanation and the reasons that the notice holds", () => {
    show({ notice: notice({ status: "closed", explanationText: "I was ill.", earlyCloseReason: "Settled in a meeting" }) });

    expect(view().getByText("I was ill.")).toBeVisible();
    expect(view().getByText("Settled in a meeting")).toBeVisible();
    expect(view().queryByRole("link", { name: "Edit draft" })).toBeNull();
  });

  it("gives a manager the notice to read: no button, no issuer, and no history", () => {
    show({ staffActions: undefined, record: undefined });

    expect(footer()).toEqual([]);
    expect(view().queryByText("Issued By")).toBeNull();
    expect(view().queryByText("Record History")).toBeNull();
    expect(view().queryByRole("button", { name: "History" })).toBeNull();
  });

  it("puts a read-only notice body on the keyboard tab order so it can scroll", async () => {
    show({ staffActions: undefined, record: undefined });
    const user = userEvent.setup();
    const body = view().getByRole("region", { name: "Notice to Explain" });
    expect(body).toHaveClass("overflow-y-auto");

    await user.tab();
    expect(view().getByRole("button", { name: "Close" })).toHaveFocus();
    await user.tab();
    expect(body).toHaveFocus();
  });

  it("closes by taking the notice out of the address", async () => {
    show({ url: `/202-files?notice=${ID}&saved=updated` });

    await userEvent.setup().click(view().getByRole("button", { name: "Close" }));

    expect(window.location.search).toBe("?saved=updated");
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

  it("keeps a newly selected notice in the URL when an earlier cancellation finishes", async () => {
    const otherId = "00000000-0000-0000-0000-000000000999";
    let complete = () => {};
    actions.onCancel.mockImplementation(() => new Promise<typeof TAKEN>((resolve) => {
      complete = () => resolve(TAKEN);
    }));
    show();
    const user = userEvent.setup();
    await user.click(view().getByRole("button", { name: "Cancel NTE" }));
    await user.type(await screen.findByPlaceholderText("Enter description"), "Wrong record");
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(actions.onCancel).toHaveBeenCalledTimes(1));

    act(() => window.history.replaceState(null, "", `?tab=nte&notice=${otherId}`));
    await act(async () => complete());
    expect(window.location.search).toContain(`notice=${otherId}`);
  });

  it("issues a draft after a confirmation, and shows the view again", async () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });
    const user = userEvent.setup();

    await user.click(view().getByRole("button", { name: "Issue NTE" }));
    const confirm = within(await screen.findByRole("alertdialog", { name: "Issue Notice to Explain?" }));
    await user.click(confirm.getByRole("button", { name: "Issue NTE" }));

    await waitFor(() => expect(actions.onIssue).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("dialog", { name: "Unexcused tardiness" })).toBeVisible();
  });

  it("keeps editing without issuing and gives the confirmation Close icon a tooltip", async () => {
    show({ notice: notice({ status: "draft", issuedAt: null }) });
    const user = userEvent.setup();
    await user.click(view().getByRole("button", { name: "Issue NTE" }));

    const confirm = within(await screen.findByRole("alertdialog", { name: "Issue Notice to Explain?" }));
    const keepEditing = confirm.getByRole("button", { name: "Keep Editing" });
    const close = confirm.getByRole("button", { name: "Close" });
    await waitFor(() => expect(keepEditing).toHaveFocus());
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await user.tab({ shift: true });
    expect(close).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Close");
    await user.tab();
    await user.hover(close);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Close");
    await user.unhover(close);

    await user.click(keepEditing);
    expect(actions.onIssue).not.toHaveBeenCalled();
    expect(await screen.findByRole("dialog", { name: "Unexcused tardiness" })).toBeVisible();
  });

  it.each([
    ["Cancel NTE", "Cancel NTE"],
    ["Close Early With Exception", "Close this notice early?"],
  ])("labels the Close icon when HR opens %s", async (action, title) => {
    show();
    const user = userEvent.setup();
    await user.click(view().getByRole("button", { name: action }));
    const dialog = await screen.findByRole("dialog", { name: title });
    await waitFor(() => expect(dialog).toHaveFocus());
    // The box only holds the focus, so it draws no ring around the whole dialog.
    expect(dialog).toHaveClass("outline-none!");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    await user.tab();
    expect(document.activeElement).toHaveAttribute("aria-label", "Close");
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Close");
  });

  it("labels the Close icon in the employee's explanation confirmation", async () => {
    const onRespond = vi.fn();
    show({ record: undefined, staffActions: undefined, subjectActions: { onRead: vi.fn().mockResolvedValue(TAKEN), onRespond } });
    const user = userEvent.setup();
    await user.type(view().getByRole("textbox", { name: /Your explanation/ }), "My explanation.");
    await user.click(view().getByRole("button", { name: "Submit Explanation" }));
    const confirm = within(await screen.findByRole("alertdialog", { name: "Send your explanation?" }));
    const cancel = confirm.getByRole("button", { name: "Cancel" });
    await waitFor(() => expect(cancel).toHaveFocus());
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    await user.tab({ shift: true });
    const close = confirm.getByRole("button", { name: "Close" });
    expect(close).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Close");
    await user.click(close);
    expect(onRespond).not.toHaveBeenCalled();
    await waitFor(() => expect(view().getByRole("button", { name: "Submit Explanation" })).toHaveFocus());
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
