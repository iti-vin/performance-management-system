import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NewJournalEntryContent } from "@/app/(workspace)/202-files/employees/[employee-id]/journal-entries/new/new-journal-entry-content";
import { EditNoticeContent } from "@/app/(workspace)/202-files/employees/[employee-id]/notices/[notice-id]/edit/edit-notice-content";
import { NewNoticeContent } from "@/app/(workspace)/202-files/employees/[employee-id]/notices/new/new-notice-content";

const { notFound, redirect, getCurrentUser, getFileEmployees, getNotice, getReviewCycles } = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT ${to}`);
  }),
  getCurrentUser: vi.fn(),
  getFileEmployees: vi.fn(),
  getNotice: vi.fn(),
  getReviewCycles: vi.fn(),
}));
vi.mock("next/navigation", () => ({ notFound, redirect, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/auth/services/current-user", () => ({ getCurrentUser }));
vi.mock("@/features/employee-files/services/file-reader", () => ({ getFileEmployees, getNotice }));
vi.mock("@/features/review-cycles/services/review-cycle-reader", () => ({ getReviewCycles }));
vi.mock("@/features/employee-files/services/file-actions", () => ({ saveNoticeDraft: vi.fn(), updateNoticeDraft: vi.fn(), addJournalEntry: vi.fn() }));

const EMPLOYEE = "00000000-0000-0000-0000-000000000027";
const NOTICE = "00000000-0000-0000-0000-000000000231";
const FILE = `/202-files/employees/${EMPLOYEE}`;
const account = (role: "ADMIN" | "MANAGER", employeeCode = "ITI-001") => ({
  userId: "1",
  email: null,
  username: "maria",
  role,
  employeeCode,
  firstName: "Maria",
  lastName: "Angeles",
});
const draft = {
  noticeId: NOTICE,
  employeeId: EMPLOYEE,
  status: "draft",
  category: "Conduct",
  subject: "Late",
  body: "Body",
  explanationDeadline: "2026-12-10",
  incidentDate: null,
  incidentReference: null,
};
const params = Promise.resolve({ "employee-id": EMPLOYEE });
const noticeParams = Promise.resolve({ "employee-id": EMPLOYEE, "notice-id": NOTICE });
const pages = [
  ["the new journal entry", () => NewJournalEntryContent({ params })],
  ["the new notice", () => NewNoticeContent({ params })],
  ["the notice edit", () => EditNoticeContent({ params: noticeParams })],
] as const;

beforeEach(() => {
  getCurrentUser.mockReset().mockResolvedValue(account("ADMIN"));
  getFileEmployees.mockReset().mockResolvedValue({ kind: "ok", data: [{ employeeId: EMPLOYEE, code: "ITI-003" }] });
  getNotice.mockReset().mockResolvedValue({ kind: "ok", data: draft });
  getReviewCycles.mockReset().mockResolvedValue({ kind: "ok", data: [] });
});

describe.each(pages)("the page of %s", (_name, content) => {
  it("is for HR only", async () => {
    getCurrentUser.mockResolvedValue(account("MANAGER"));

    await expect(content()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is not for HR in their own file", async () => {
    getCurrentUser.mockResolvedValue(account("ADMIN", "ITI-003"));

    await expect(content()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("is not for an employee outside the company", async () => {
    getFileEmployees.mockResolvedValue({ kind: "ok", data: [] });

    await expect(content()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("the pages of HR", () => {
  it("writes the signed-in HR account as the recorder", async () => {
    render(<>{await NewJournalEntryContent({ params })}</>);

    expect(screen.getByRole("textbox", { name: "Recorded By" })).toHaveValue("Maria Angeles");
  });

  it("edits a draft", async () => {
    render(<>{await EditNoticeContent({ params: noticeParams })}</>);

    expect(screen.getByRole("textbox", { name: /^Subject/ })).toHaveValue("Late");
  });

  it("sends a notice that is no longer a draft to its view", async () => {
    getNotice.mockResolvedValue({ kind: "ok", data: { ...draft, status: "issued" } });

    await expect(EditNoticeContent({ params: noticeParams })).rejects.toThrow(`REDIRECT ${FILE}?tab=nte&notice=${NOTICE}`);
  });

  it("does not edit the notice of another employee", async () => {
    getNotice.mockResolvedValue({ kind: "ok", data: { ...draft, employeeId: NOTICE } });

    await expect(EditNoticeContent({ params: noticeParams })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
