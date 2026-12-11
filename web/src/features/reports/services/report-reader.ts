import "server-only";

import {
  reportOptionsSchema,
  reportTableSchema,
  type ReportId,
  type ReportOptionsDto,
  type ReportQueryDto,
  type ReportTableDto,
} from "@pms/shared-types";

import { fetchReport, fetchReportOptions } from "@/features/reports/api/report-requests";
import { readApi, type ApiReadResult } from "@/services/api-read";

export function getReport(reportId: ReportId, query: ReportQueryDto): Promise<ApiReadResult<ReportTableDto>> {
  return readApi((accessToken) => fetchReport(accessToken, reportId, query), reportTableSchema);
}

export function getReportOptions(): Promise<ApiReadResult<ReportOptionsDto>> {
  return readApi(fetchReportOptions, reportOptionsSchema);
}
