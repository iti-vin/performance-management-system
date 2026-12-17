import { createApiError } from "@pms/shared-types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { answer, post, refresh } = vi.hoisted(() => {
  const answer = vi.fn<() => { status: number; data: unknown }>();
  const post = vi.fn(async (_url: string, _body: unknown, config: { validateStatus: (status: number) => boolean }) => {
    const response = answer();
    if (!config.validateStatus(response.status)) throw new Error(`Request failed with status code ${response.status}`);
    return response;
  });
  return { answer, post, refresh: vi.fn() };
});

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "test-session" }) }) }));
vi.mock("next/cache", () => ({ refresh }));
vi.mock("@/api/api-url", () => ({ getApiUrl: (path: string) => `http://api.test/${path}` }));
vi.mock("@/api/api-client", () => ({ apiClient: { post } }));

import { addJournalEntry, saveNoticeDraft } from "@/features/employee-files/services/file-actions";

const employeeId = "00000000-0000-0000-0000-000000000001";
const journal = {
  employeeId,
  entryDate: "2026-12-17",
  entryType: "Coaching / Feedback",
  title: "Weekly check-in",
  description: "Review the agreed goals.",
  cycleId: null,
};
const notice = {
  employeeId,
  category: "Attendance",
  subject: "Review an attendance record",
  body: "Please explain the missed shift.",
  explanationDeadline: "2026-12-24",
  incidentDate: null,
  incidentReference: null,
};

beforeEach(() => {
  answer.mockReset();
  post.mockClear();
  refresh.mockClear();
});

describe("employee file creation actions", () => {
  it.each([
    { route: "journal-entries", action: addJournalEntry, body: journal },
    { route: "nte-notices", action: saveNoticeDraft, body: notice },
  ])("accepts 201 from POST /$route and refreshes once", async ({ route, action, body }) => {
    answer.mockReturnValue({ status: 201, data: {} });

    expect(await action(body)).toEqual({ message: null, fieldErrors: {} });
    expect(post).toHaveBeenCalledExactlyOnceWith(
      `http://api.test/${route}`,
      body,
      expect.objectContaining({ headers: { Authorization: "Bearer test-session" } }),
    );
    expect(post.mock.calls[0][2].validateStatus(201)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("keeps the field error from a 422 refusal", async () => {
    answer.mockReturnValue({
      status: 422,
      data: createApiError({
        status: 422,
        message: "Check the selected employee.",
        correlationId: "file-create-test",
        details: [{ field: "employeeId", code: "INVALID", message: "Select an employee in your company." }],
      }),
    });

    expect(await addJournalEntry(journal)).toEqual({
      message: "Check the selected employee.",
      fieldErrors: { employeeId: "Select an employee in your company." },
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("keeps a 500 response out of the draft error message", async () => {
    answer.mockReturnValue({ status: 500, data: { message: "Internal error details" } });

    expect(await saveNoticeDraft(notice)).toEqual({ message: "The draft could not be saved. Try again.", fieldErrors: {} });
    expect(refresh).not.toHaveBeenCalled();
  });
});
