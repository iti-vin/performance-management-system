/* How the PDF and the CSV write a report. No React here: server routes read it. */
import { REPORT_ROW_LIMIT, type ReportCell, type ReportColumnDto, type ReportTableDto } from "@pms/shared-types";

export const NO_RECORDS = "No matching records. Clear the filters or widen the period.";
export const OVER_LIMIT = `This report has more than ${REPORT_ROW_LIMIT.toLocaleString("en-US")} rows. Narrow the filters.`;

export function formatCell(cell: ReportCell | undefined, type: ReportColumnDto["type"]): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell !== "number") return cell;
  // A rating keeps its two decimals; a count or a whole number stays whole.
  return type === "score" || !Number.isInteger(cell) ? cell.toFixed(2) : String(cell);
}

export function filteredByLine({ company, filters }: ReportTableDto): string {
  const parts = [`Company: ${company}`, ...filters.map(({ label, value }) => `${label}: ${value}`)];
  return `Filtered by: ${parts.join(" | ")}`;
}

export function periodLine({ from, to, asOf }: ReportTableDto): string {
  return `Reporting period: ${from} to ${to} | As of: ${asOf} | Asia/Manila`;
}

export function reportFileName(
  { reportId, from, to }: Pick<ReportTableDto, "reportId" | "from" | "to">,
  extension: "csv" | "pdf",
): string {
  return `PMS-${reportId}-${from}-to-${to}.${extension}`;
}
