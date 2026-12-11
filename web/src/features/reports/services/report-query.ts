import { REPORT_CATALOG, reportQuerySchema, type ReportId, type ReportQueryDto } from "@pms/shared-types";
import { endOfQuarter, format, parse, startOfQuarter } from "date-fns";

export const DAY_FORMAT = "yyyy-MM-dd";

/** This quarter and today. `today` is the day in Manila. */
export function defaultReportQuery(today: string): ReportQueryDto {
  // Local midnight both ways: `new Date(text)` reads UTC and would shift the day.
  const now = parse(today, DAY_FORMAT, new Date());
  return { from: format(startOfQuarter(now), DAY_FORMAT), to: format(endOfQuarter(now), DAY_FORMAT), asOf: today };
}

/** The query of an address: its dates and the filters of that report, or null when they do not fit. */
export function parseReportParams(
  reportId: ReportId,
  raw: Record<string, string | string[] | undefined>,
  today: string,
): ReportQueryDto | null {
  const known = new Set<string>(["from", "to", "asOf", ...REPORT_CATALOG[reportId].filters]);
  const given = Object.entries(raw).filter(([key, value]) => known.has(key) && value !== undefined && value !== "");
  const result = reportQuerySchema(reportId).safeParse({ ...defaultReportQuery(today), ...Object.fromEntries(given) });
  return result.success ? result.data : null;
}

export function reportSearch(query: ReportQueryDto): string {
  const chosen = Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1]));
  return new URLSearchParams(chosen).toString();
}
