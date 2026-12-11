// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReportTableDto } from "@pms/shared-types";

import { GET as GET_CSV } from "@/app/(workspace)/reports/[report-id]/csv/route";
import { GET } from "@/app/(workspace)/reports/[report-id]/pdf/route";

const { getReport } = vi.hoisted(() => ({ getReport: vi.fn() }));
vi.mock("@/features/reports/services/report-reader", () => ({ getReport }));

const table: ReportTableDto = {
  reportId: "evaluation-summary",
  company: "Acme",
  columns: [{ label: "Employee name", type: "text" }, { label: "Overall / 5", type: "number" }],
  rows: Array.from({ length: 90 }, (_, index) => [`Employee ${index}`, 4.5]),
  summary: "90 evaluations · Average overall: 4.50 / 5",
  filters: [{ label: "Department", value: "All" }],
  from: "2026-10-01",
  to: "2026-12-31",
  asOf: "2026-12-11",
  generatedAt: "2026-12-11T01:00:00.000Z",
  isOverLimit: false,
};
const get = (reportId: string, search = "from=2026-10-01&to=2026-12-31&asOf=2026-12-11") =>
  GET(new Request(`http://localhost/reports/${reportId}/pdf?${search}`), { params: Promise.resolve({ "report-id": reportId }) });

beforeEach(() => getReport.mockReset().mockResolvedValue({ kind: "ok", data: table }));

describe("GET /reports/[report-id]/pdf", () => {
  it("answers a PDF file of the report, never cached", async () => {
    const response = await get("evaluation-summary");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="PMS-evaluation-summary-2026-10-01-to-2026-12-31.pdf"',
    );
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    const content = bytes.toString("latin1");
    const pages = content.match(/\/Type \/Page\b/g)?.length ?? 0;
    expect(pages).toBeGreaterThan(1);
    // The column names stand at the top of every page.
    expect(content.match(/\(NO\.\) Tj/g)?.length).toBe(pages);
    for (const words of [
      "(PERFORMANCE EVALUATION SUMMARY) Tj",
      "(ACME) Tj",
      "(hrdotnet Performance | Official PMS Report) Tj",
      "(Filtered by: Company: Acme | Department: All) Tj",
      "(Reporting period: 2026-10-01 to 2026-12-31 | As of: 2026-12-11 | Asia/Manila) Tj",
    ]) {
      expect(content).toContain(words);
    }
    expect(content).not.toContain("DETAILED");
    expect(getReport).toHaveBeenCalledWith("evaluation-summary", { from: "2026-10-01", to: "2026-12-31", asOf: "2026-12-11" });
  });

  it.each([
    ["signed_out", 401],
    ["forbidden", 403],
    ["not_found", 404],
    ["unavailable", 503],
  ])("answers %s as %i with no file", async (kind, status) => {
    getReport.mockResolvedValue({ kind });
    const response = await get("evaluation-summary");

    expect(response.status).toBe(status);
    expect(response.headers.get("Content-Type")).not.toBe("application/pdf");
  });

  it("asks the API nothing for an unknown report or a bad query", async () => {
    expect((await get("payroll")).status).toBe(404);
    expect((await get("evaluation-summary", "from=2027-01-01&to=2026-12-31")).status).toBe(400);
    expect(getReport).not.toHaveBeenCalled();
  });
});

describe("GET /reports/[report-id]/csv", () => {
  const getCsv = (reportId: string) =>
    GET_CSV(new Request(`http://localhost/reports/${reportId}/csv?from=2026-10-01&to=2026-12-31&asOf=2026-12-11`), {
      params: Promise.resolve({ "report-id": reportId }),
    });

  it("answers the rows as a CSV file that Excel reads, never cached", async () => {
    const response = await getCsv("evaluation-summary");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Content-Disposition")).toContain("PMS-evaluation-summary-2026-10-01-to-2026-12-31.csv");
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(bytes.subarray(3).toString()).toContain("Employee name,Overall / 5\r\nEmployee 0,4.5");
  });

  it("refuses as the PDF does", async () => {
    getReport.mockResolvedValue({ kind: "forbidden" });
    expect((await getCsv("evaluation-summary")).status).toBe(403);
    expect((await getCsv("payroll")).status).toBe(404);
  });
});
