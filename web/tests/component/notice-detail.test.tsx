import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NteNoticeForSubjectDto } from "@pms/shared-types";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NoticeDetail, type NoticeDetailProps } from "@/features/employee-files/components/notice-detail";

const TAKEN = { message: null, fieldErrors: {} };
const ID = "00000000-0000-0000-0000-000000000231";

function notice(overrides: Partial<NteNoticeForSubjectDto> = {}): NteNoticeForSubjectDto {
  return {
    noticeId: ID,
    employeeId: "00000000-0000-0000-0000-000000000027",
    category: "conduct",
    subject: "Unapproved overtime",
    body: "You logged overtime without approval.",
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
    ...overrides,
  };
}

const actions = {
  onRespond: vi.fn(),
  onRead: vi.fn(),
};

function renderDetail(props: Partial<NoticeDetailProps> = {}) {
  render(<NoticeDetail notice={notice()} {...actions} {...props} />);
}

beforeEach(() => {
  for (const action of Object.values(actions)) action.mockReset().mockResolvedValue(TAKEN);
});

describe("NoticeDetail", () => {
  it("shows the notice with its status as a word", () => {
    renderDetail();

    expect(screen.getByRole("heading", { name: "Unapproved overtime" })).toBeVisible();
    expect(screen.getByText("Issued")).toBeVisible();
    expect(screen.getByText("You logged overtime without approval.")).toBeVisible();
  });

  it("shows the reason of a refusal", async () => {
    actions.onRespond.mockResolvedValue({ message: "This notice changed. Reload the page.", fieldErrors: {} });
    renderDetail();
    const user = userEvent.setup();

    await user.type(screen.getByRole("textbox", { name: "Your explanation" }), "Late bus.");
    await user.click(screen.getByRole("button", { name: "Submit Explanation" }));
    await user.click(await screen.findByRole("button", { name: "Submit" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This notice changed. Reload the page.");
  });

  it("records the opening once and takes one explanation from the employee", async () => {
    renderDetail();
    const user = userEvent.setup();

    await waitFor(() => expect(actions.onRead).toHaveBeenCalledTimes(1));
    await user.type(screen.getByRole("textbox", { name: "Your explanation" }), "I was asked to stay.");
    await user.click(screen.getByRole("button", { name: "Submit Explanation" }));
    await user.click(await screen.findByRole("button", { name: "Submit" }));

    await waitFor(() => expect(actions.onRespond).toHaveBeenCalledWith({ explanationText: "I was asked to stay." }));
  });

  it("asks the employee for an explanation before it sends", async () => {
    renderDetail();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Submit Explanation" }));

    expect(await screen.findByText("Write your explanation.")).toBeVisible();
    expect(actions.onRespond).not.toHaveBeenCalled();
  });

  it("shows the explanation and the reason of an early closure, with no action", () => {
    renderDetail({ notice: notice({ status: "closed", explanationText: "My side.", earlyCloseReason: "Settled in a meeting", closedAt: "2026-12-05T02:00:00.000Z" }) });

    expect(screen.getByText("My side.")).toBeVisible();
    expect(screen.getByText("Settled in a meeting")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
