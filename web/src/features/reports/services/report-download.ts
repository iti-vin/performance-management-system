import "server-only";

import { reportIdSchema, type ReportTableDto } from "@pms/shared-types";

import { reportFileName } from "@/features/reports/services/report-format";
import { parseReportParams } from "@/features/reports/services/report-query";
import { getReport } from "@/features/reports/services/report-reader";
import type { ApiReadResult } from "@/services/api-read";
import { workspaceDay } from "@/utils/workspace-date";

const REFUSALS: Record<Exclude<ApiReadResult<unknown>["kind"], "ok">, { status: number; words: string }> = {
  signed_out: { status: 401, words: "Log in to download this report." },
  forbidden: { status: 403, words: "Only HR and managers read reports." },
  not_found: { status: 404, words: "Report not found." },
  unavailable: { status: 503, words: "The report is not available right now. Try again." },
};

const refuse = (status: number, words: string) => new Response(words, { status, headers: { "Cache-Control": "no-store" } });

interface ReportFile {
  extension: "csv" | "pdf";
  contentType: string;
  write: (report: ReportTableDto) => BodyInit;
}

/**
 * Answers one report as a file, for the signed-in account. The path has no file extension, so the
 * page guard covers it too.
 */
export async function answerReportFile(request: Request, params: Promise<{ "report-id": string }>, file: ReportFile) {
  const id = reportIdSchema.safeParse((await params)["report-id"]);
  if (!id.success) return refuse(404, REFUSALS.not_found.words);

  const search = Object.fromEntries(new URL(request.url).searchParams);
  const query = parseReportParams(id.data, search, workspaceDay(new Date()));
  if (!query) return refuse(400, "Check the filters of the report.");

  const result = await getReport(id.data, query);
  if (result.kind !== "ok") return refuse(REFUSALS[result.kind].status, REFUSALS[result.kind].words);

  return new Response(file.write(result.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${reportFileName(result.data, file.extension)}"`,
      "Cache-Control": "no-store",
    },
  });
}
