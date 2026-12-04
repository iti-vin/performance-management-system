import { describe, expect, it } from "vitest";

import { noticeRecordOf } from "@/features/employee-files/services/notice-record";

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [HR, EMPLOYEE] = [guid(25), guid(27)];
const people = [
  { employeeId: HR, firstName: "Maria", lastName: "Angeles" },
  { employeeId: EMPLOYEE, firstName: "Juan", lastName: "Cruz" },
];
const event = (n: number, action: string, actorId: string, occurredAt: string, reason: string | null = null) => ({
  eventId: guid(n),
  action,
  actorId,
  occurredAt,
  reason,
});

describe("noticeRecordOf", () => {
  it("names the issuer, dates the read receipt in Manila time, and words each event", () => {
    const record = noticeRecordOf(HR, [
      event(1, "created", HR, "2026-11-30T01:00:00.000Z"),
      event(2, "issued", HR, "2026-12-03T01:00:00.000Z"),
      event(3, "read", EMPLOYEE, "2026-12-03T02:14:00.000Z"),
      event(4, "close_early", HR, "2026-12-04T01:00:00.000Z", "Settled"),
      event(5, "reopened", guid(99), "2026-12-05T01:00:00.000Z"),
    ], people);

    expect(record.issuedBy).toBe("Maria Angeles");
    expect(record.readReceipt).toBe("Read on Dec 3, 2026 at 10:14 AM");
    expect(record.entries.map((entry) => entry.title)).toEqual(["Draft Created", "Notice Issued", "Notice Read", "Closed Early", "reopened"]);
    expect(record.entries[0]?.line).toBe("Nov 30, 2026 by Maria Angeles");
    expect(record.entries[3]?.reason).toBe("Settled");
    expect(record.entries[4]?.line).toBe("Dec 5, 2026 by an unknown person");
  });

  it("says when no one issued or read the notice", () => {
    expect(noticeRecordOf(null, [], people)).toEqual({ issuedBy: "Not issued", readReceipt: "Not yet read", entries: [] });
  });
});
