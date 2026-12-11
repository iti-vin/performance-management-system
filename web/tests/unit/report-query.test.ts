import { describe, expect, it } from "vitest";

import { defaultReportQuery, parseReportParams, reportSearch } from "@/features/reports/services/report-query";

describe("report query", () => {
  it("starts on this quarter and today", () => {
    expect(defaultReportQuery("2026-12-11")).toEqual({ from: "2026-10-01", to: "2026-12-31", asOf: "2026-12-11" });
  });

  it("reads the filters of the report from the address, with defaults for the dates", () => {
    const raw = { releaseStatus: "released", department: "", noticeStatus: "issued", to: "2026-11-30" };

    expect(parseReportParams("evaluation-summary", raw, "2026-12-11")).toEqual({
      from: "2026-10-01",
      to: "2026-11-30",
      asOf: "2026-12-11",
      releaseStatus: "released",
    });
  });

  it.each([
    ["a reversed period", { from: "2027-01-01" }],
    ["a value that is not a choice", { releaseStatus: "secret" }],
    ["a repeated key", { releaseStatus: ["released", "released"] }],
  ])("refuses %s", (_name, raw) => {
    expect(parseReportParams("evaluation-summary", raw, "2026-12-11")).toBeNull();
  });

  it("writes only the chosen filters into the address", () => {
    const query = { from: "2026-10-01", to: "2026-12-31", asOf: "2026-12-11", department: "Design", position: undefined };
    expect(reportSearch(query)).toBe("from=2026-10-01&to=2026-12-31&asOf=2026-12-11&department=Design");
  });
});
