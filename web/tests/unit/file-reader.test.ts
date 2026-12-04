import { describe, expect, it, vi } from "vitest";

import { getNotice } from "@/features/employee-files/services/file-reader";

const ID = "00000000-0000-0000-0000-000000000231";
const HR = "00000000-0000-0000-0000-000000000025";
const notice = {
  noticeId: ID,
  employeeId: "00000000-0000-0000-0000-000000000027",
  category: "Conduct",
  subject: "Subject",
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
};
const api = vi.hoisted(() => ({ data: {} as unknown }));
vi.mock("@/services/api-read", () => ({
  readApi: async (_fetch: unknown, schema: { parse: (value: unknown) => unknown }) => ({ kind: "ok", data: schema.parse(api.data) }),
}));
vi.mock("@/features/employee-files/api/file-requests", () => ({}));

describe("getNotice", () => {
  it("keeps who issued the notice when the API says, as it does to HR", async () => {
    api.data = { ...notice, issuedBy: HR, closedBy: null, company: "Acme" };

    expect(await getNotice(ID)).toEqual({ kind: "ok", data: { ...notice, issuedBy: HR } });
  });

  it("reads a notice with no issuer, as an employee or a manager gets it", async () => {
    api.data = notice;

    expect(await getNotice(ID)).toEqual({ kind: "ok", data: notice });
  });
});
