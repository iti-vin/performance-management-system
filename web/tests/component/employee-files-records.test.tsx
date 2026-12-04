import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EmployeeFileContent } from "@/app/(workspace)/202-files/employees/[employee-id]/employee-file-content";
import { NoticeContent } from "@/app/(workspace)/202-files/notices/[notice-id]/notice-content";
import { forgetListMemory } from "@/components/organisms/list-memory";

const { notFound, redirect, getCurrentUser, getFileEmployees, getNotices, getNotice, getNoticeHistory, getJournalEntries } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  getCurrentUser: vi.fn(),
  getFileEmployees: vi.fn(),
  getNotices: vi.fn(),
  getNotice: vi.fn(),
  getNoticeHistory: vi.fn(),
  getJournalEntries: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
}));
vi.mock("next/navigation", async () => ({ notFound, redirect, ...(await import("../utils/search-params")) }));
vi.mock("@/features/auth/services/current-user", () => ({ getCurrentUser }));
vi.mock("@/features/employee-files/services/file-reader", () => ({
  getFileEmployees,
  getNotices,
  getNotice,
  getNoticeHistory,
  getJournalEntries,
}));
vi.mock("@/features/employee-files/services/file-actions", () => ({
  saveNoticeDraft: vi.fn(),
  updateNoticeDraft: vi.fn(),
  issueNotice: vi.fn(),
  recordNoticeRead: vi.fn(async () => ({ message: null, fieldErrors: {} })),
  respondToNotice: vi.fn(),
  closeNotice: vi.fn(),
  cancelNotice: vi.fn(),
  addJournalEntry: vi.fn(),
}));

const EMPLOYEE = "00000000-0000-0000-0000-000000000027";
const MANAGER = "00000000-0000-0000-0000-000000000026";
const NOTICE = "00000000-0000-0000-0000-000000000231";
const account = (role: "ADMIN" | "MANAGER" | "USER", employeeCode: string | null = null) => ({
  userId: "1",
  email: null,
  username: role.toLowerCase(),
  role,
  employeeCode,
  firstName: null,
  lastName: null,
});
const person = {
  employeeId: EMPLOYEE,
  code: "ITI-003",
  firstName: "Juan",
  lastName: "Cruz",
  department: "Engineering",
  position: null,
  status: "active",
  activeCount: 1,
  pastCount: 0,
};
const notice = (employeeId = EMPLOYEE) => ({
  noticeId: NOTICE,
  employeeId,
  category: "conduct",
  subject: "Unapproved overtime",
  body: "Body",
  explanationDeadline: "2026-12-10",
  incidentDate: null,
  incidentReference: null,
  status: "issued",
  explanationText: null,
  explanationSubmittedAt: null,
  earlyCloseReason: null,
  cancelReason: null,
  issuedAt: "2026-12-01T01:00:00.000Z",
  closedAt: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
});

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  forgetListMemory();
  redirect.mockClear();
  for (const mock of [getCurrentUser, getFileEmployees, getNotices, getNotice, getNoticeHistory, getJournalEntries]) mock.mockReset();
  getFileEmployees.mockResolvedValue({ kind: "ok", data: [person] });
  getNotices.mockResolvedValue({ kind: "ok", data: [notice()] });
  getNotice.mockResolvedValue({ kind: "ok", data: notice() });
  getNoticeHistory.mockResolvedValue({ kind: "ok", data: [] });
  getJournalEntries.mockResolvedValue({ kind: "ok", data: [] });
});

const employeeParams = Promise.resolve({ "employee-id": EMPLOYEE });
const noticeParams = Promise.resolve({ "notice-id": NOTICE });
const DIALOG_URL = `/202-files/employees/${EMPLOYEE}?tab=nte&notice=${NOTICE}`;

/** The page with the notice in its address, as a row link or a redirect writes it. */
async function openNotice() {
  window.history.replaceState(null, "", `?tab=nte&notice=${NOTICE}`);
  render(<>{await EmployeeFileContent({ params: employeeParams, searchParams: Promise.resolve({ notice: NOTICE }) })}</>);
}

const open = async () => render(<>{await EmployeeFileContent({ params: employeeParams, searchParams: Promise.resolve({}) })}</>);
const addLinks = () => screen.queryAllByRole("link", { name: /^Add (Journal Entry|NTE)$/ });
const terms = () => screen.getAllByRole("term").map((term) => term.textContent);

describe("EmployeeFileContent", () => {
  it("shows HR who the file is about, the journal first, and the button of the open tab", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getFileEmployees.mockResolvedValue({ kind: "ok", data: [{ ...person, position: "Product Designer", managerName: "Angela Reyes" }] });
    await open();
    const user = userEvent.setup();

    expect(screen.getByRole("heading", { level: 1, name: "Employee 202 Files" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to 202 Files" })).toHaveAttribute("href", "/202-files");
    expect(terms()).toEqual(["Employee", "Department", "Position", "Assigned Manager"]);
    expect(screen.getAllByRole("definition").map((cell) => cell.textContent)).toEqual(["Juan Cruz", "Engineering", "Product Designer", "Angela Reyes"]);
    expect(screen.getByRole("tab", { name: "Journal Entries" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("link", { name: "Add Journal Entry" })).toHaveAttribute("href", `/202-files/employees/${EMPLOYEE}/journal-entries/new`);
    expect(getNotices).toHaveBeenCalledWith(EMPLOYEE);
    expect(getJournalEntries).toHaveBeenCalledWith(EMPLOYEE);

    await user.click(screen.getByRole("tab", { name: "NTE Files" }));

    expect(window.location.search).toBe("?tab=nte");
    expect(screen.getByRole("link", { name: "Add NTE" })).toHaveAttribute("href", `/202-files/employees/${EMPLOYEE}/notices/new`);
    expect(screen.getByRole("link", { name: "Unapproved overtime" })).toHaveAttribute("href", `?tab=nte&notice=${NOTICE}`);
  });

  it("opens on the tab that the address names", async () => {
    window.history.replaceState(null, "", "?tab=nte");
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    await open();

    expect(screen.getByRole("tab", { name: "NTE Files" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent?.trim())).toEqual([
      "Notice",
      "Category",
      "Explanation Deadline",
      "Issued",
      "Status",
    ]);
    expect(screen.getByRole("row", { name: /Unapproved overtime/ })).toHaveTextContent("Dec 1, 2026");
  });

  it("gives a manager the record to read, with no button to add", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));
    await open();

    expect(addLinks()).toHaveLength(0);
    await userEvent.setup().click(screen.getByRole("tab", { name: "NTE Files" }));
    expect(addLinks()).toHaveLength(0);
  });

  it("says once what the save before it did", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    const found = await EmployeeFileContent({ params: employeeParams, searchParams: Promise.resolve({ saved: "entry" }) });

    expect(JSON.stringify(found)).toContain("The journal entry has been successfully added.");
  });

  it("answers not found for an employee outside the masterlist", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));
    getFileEmployees.mockResolvedValue({ kind: "ok", data: [] });

    await expect(EmployeeFileContent({ params: employeeParams, searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("HR as the subject", () => {
  it("gives HR their own file to read, with no button to add", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-003"));
    await open();

    expect(addLinks()).toHaveLength(0);
  });

  it("sends HR from a notice of their own file to the page where they answer it", async () => {
    window.history.replaceState(null, "", "?tab=nte");
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-003"));
    await open();

    expect(screen.getByRole("link", { name: "Unapproved overtime" })).toHaveAttribute("href", `/202-files/notices/${NOTICE}`);
  });

  it("opens no dialog over their own file", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-003"));
    await openNotice();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getNotice).not.toHaveBeenCalled();
  });

  it("lets HR answer a notice about themselves, with no HR action", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-003"));
    render(<>{await NoticeContent({ params: noticeParams })}</>);

    expect(screen.getByRole("button", { name: "Submit Explanation" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Close|Cancel|Issue/ })).toBeNull();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("the notice over the file", () => {
  it("opens for HR with the actions, the issuer, and the history", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getFileEmployees.mockResolvedValue({ kind: "ok", data: [person, { ...person, employeeId: MANAGER, code: "ITI-002", firstName: "Angela", lastName: "Reyes" }] });
    getNotice.mockResolvedValue({ kind: "ok", data: { ...notice(), issuedBy: MANAGER } });
    await openNotice();

    const dialog = within(screen.getByRole("dialog", { name: "Unapproved overtime" }));
    expect(dialog.getByText("Angela Reyes")).toBeVisible();
    expect(dialog.getByRole("button", { name: "Cancel NTE" })).toBeVisible();
    expect(getNoticeHistory).toHaveBeenCalledWith(NOTICE);
  });

  it("opens for a manager to read, with no history read", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));
    await openNotice();

    const dialog = within(screen.getByRole("dialog", { name: "Unapproved overtime" }));
    expect(dialog.queryByRole("button", { name: "Cancel NTE" })).toBeNull();
    expect(getNoticeHistory).not.toHaveBeenCalled();
  });

  // A pasted address must not show one person's notice over the facts of another.
  it("ignores a notice of another employee", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN"));
    getNotice.mockResolvedValue({ kind: "ok", data: notice(MANAGER) });
    await openNotice();

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(getNoticeHistory).not.toHaveBeenCalled();
  });
});

describe("NoticeContent", () => {
  it.each(["ADMIN", "MANAGER"] as const)("sends %s from a notice of another person to the dialog over the file", async (role) => {
    getCurrentUser.mockResolvedValue(account(role));

    await expect(NoticeContent({ params: noticeParams })).rejects.toThrow(`REDIRECT ${DIALOG_URL}`);
  });

  it("lets a manager answer a notice about themselves", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));
    getNotice.mockResolvedValue({ kind: "ok", data: notice(MANAGER) });
    render(<>{await NoticeContent({ params: noticeParams })}</>);

    expect(screen.getByRole("button", { name: "Submit Explanation" })).toBeVisible();
  });

  it("lets an employee answer their notice, with no masterlist read", async () => {
    getCurrentUser.mockResolvedValue(account("USER"));
    render(<>{await NoticeContent({ params: noticeParams })}</>);

    expect(screen.getByRole("button", { name: "Submit Explanation" })).toBeVisible();
    expect(getFileEmployees).not.toHaveBeenCalled();
  });

  it("answers not found for a notice that the API hides", async () => {
    getCurrentUser.mockResolvedValue(account("USER"));
    getNotice.mockResolvedValue({ kind: "not_found" });

    await expect(NoticeContent({ params: noticeParams })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
