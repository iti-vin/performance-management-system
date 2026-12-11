import "server-only";

import type { ReportId, ReportQueryDto } from "@pms/shared-types";

import { getAuthorized } from "@/api/authorized-requests";
import { reportSearch } from "@/features/reports/services/report-query";

export function fetchReport(accessToken: string, reportId: ReportId, query: ReportQueryDto) {
  return getAuthorized(`reports/${reportId}?${reportSearch(query)}`, accessToken);
}

export function fetchReportOptions(accessToken: string) {
  return getAuthorized("reports/options", accessToken);
}
