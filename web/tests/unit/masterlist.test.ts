import { describe, expect, it } from "vitest";

import { masterlistRows } from "@/features/employee-files/services/masterlist";

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const [WITH_FILES, EMPTY] = [guid(27), guid(28)];
const person = (employeeId: string) => ({
  employeeId,
  code: "ITI-003",
  firstName: "Maria",
  lastName: "Cruz",
  department: "Design",
  position: null,
  status: "active" as const,
  activeCount: 2,
  pastCount: 1,
  managerName: null,
});

describe("masterlistRows", () => {
  it("counts the journal of each employee and dates the latest entry or notice change", () => {
    const [row, empty] = masterlistRows(
      [person(WITH_FILES), person(EMPTY)],
      [
        { employeeId: WITH_FILES, createdAt: "2026-10-12T00:00:00.000Z" },
        { employeeId: WITH_FILES, createdAt: "2026-10-05T00:00:00.000Z" },
      ],
      // A notice that changed later than the newest entry sets the date.
      [{ employeeId: WITH_FILES, updatedAt: "2026-10-16T00:00:00.000Z" }],
    );

    expect(row).toMatchObject({ journalCount: 2, lastUpdated: "2026-10-16T00:00:00.000Z", activeCount: 2 });
    expect(empty).toMatchObject({ journalCount: 0, lastUpdated: null });
  });

  // Instants are compared, not their texts: an offset and a Z name different times.
  it("takes the latest instant, whatever the offset of its text", () => {
    const [row] = masterlistRows(
      [person(WITH_FILES)],
      [{ employeeId: WITH_FILES, createdAt: "2026-10-16T07:00:00+08:00" }],
      [{ employeeId: WITH_FILES, updatedAt: "2026-10-16T01:00:00.000Z" }],
    );

    expect(row?.lastUpdated).toBe("2026-10-16T01:00:00.000Z");
  });
});
