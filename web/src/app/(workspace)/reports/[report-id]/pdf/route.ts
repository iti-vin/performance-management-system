import { answerReportFile } from "@/features/reports/services/report-download";
import { renderReportPdf } from "@/features/reports/services/report-pdf";

/** The PDF of one report. The viewer shows it and downloads it. */
export function GET(request: Request, { params }: { params: Promise<{ "report-id": string }> }) {
  return answerReportFile(request, params, {
    extension: "pdf",
    contentType: "application/pdf",
    write: (report) => new Uint8Array(renderReportPdf(report)),
  });
}
