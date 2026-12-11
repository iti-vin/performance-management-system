import { answerReportFile } from "@/features/reports/services/report-download";
import { toCsv } from "@/utils/csv";

/** The rows of one report for a spreadsheet. */
export function GET(request: Request, { params }: { params: Promise<{ "report-id": string }> }) {
  return answerReportFile(request, params, {
    extension: "csv",
    contentType: "text/csv; charset=utf-8",
    // The mark at the start keeps accented names intact in Excel.
    write: (report) => `﻿${toCsv(report.columns.map((column) => column.label), report.rows)}`,
  });
}
