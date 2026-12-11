import "server-only";

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { REPORT_CATALOG, type ReportTableDto } from "@pms/shared-types";

import { toPdfText } from "@/features/reports/services/pdf-text";
import { NO_RECORDS, OVER_LIMIT, filteredByLine, formatCell, periodLine } from "@/features/reports/services/report-format";
import { formatWorkspaceDateTimeShort } from "@/utils/workspace-date";

/* The page of the design. A PDF has no CSS variables, so its few colors live here. */
type Rgb = [number, number, number];
const INK: Rgb = [15, 23, 42];
const MUTED: Rgb = [100, 116, 139];
const HEADER_FILL: Rgb = [241, 245, 249];
const RULE: Rgb = [226, 232, 240];

const MARGIN = 8;

function drawHeading(doc: jsPDF, report: ReportTableDto): number {
  const width = doc.internal.pageSize.getWidth();
  const right = { align: "right" } as const;
  doc.setTextColor(...INK).setFont("helvetica", "bold").setFontSize(13);
  doc.text(toPdfText(REPORT_CATALOG[report.reportId].title.toUpperCase()), MARGIN, 14);
  doc.setFontSize(9.5).text(toPdfText(report.company.toUpperCase()), width - MARGIN, 14, right);
  doc.setTextColor(...MUTED).setFont("helvetica", "normal").setFontSize(7.5);
  doc.text("hrdotnet Performance | Official PMS Report", width - MARGIN, 19, right);

  const filters = doc.splitTextToSize(toPdfText(filteredByLine(report)), width - MARGIN * 2) as string[];
  doc.text(filters, MARGIN, 21.5);
  const periodTop = 21.5 + filters.length * 3.6;
  doc.text(periodLine(report), MARGIN, periodTop);
  return periodTop + 4;
}

/** The totals and the page number at the foot of every page. */
function drawFooters(doc: jsPDF, report: ReportTableDto) {
  const width = doc.internal.pageSize.getWidth();
  const foot = doc.internal.pageSize.getHeight() - 6;
  const pages = doc.getNumberOfPages();
  const words = `${report.summary} | Generated ${formatWorkspaceDateTimeShort(report.generatedAt)}, Asia/Manila`;
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setTextColor(...MUTED).setFont("helvetica", "normal").setFontSize(7);
    doc.text(toPdfText(words), MARGIN, foot);
    doc.text(`${page} / ${pages}`, width - MARGIN, foot, { align: "right" });
  }
}

/** The PDF of one report, laid out as the design draws it. */
export function renderReportPdf(report: ReportTableDto): Buffer {
  // A4 landscape, as the design: it reads at the width of the viewer and prints on office paper.
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setProperties({ title: REPORT_CATALOG[report.reportId].title, author: "HRDotNet Performance" });
  const startY = drawHeading(doc, report);
  const alignOf = (type: string) => (type === "number" || type === "score" ? ("right" as const) : ("left" as const));

  autoTable(doc, {
    startY,
    margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: 12 },
    theme: "plain",
    rowPageBreak: "avoid",
    head: [["NO.", ...report.columns.map((column) => toPdfText(column.label))]],
    body: report.rows.map((row, line) => [
      String(line + 1),
      ...report.columns.map((column, index) => toPdfText(formatCell(row[index], column.type))),
    ]),
    styles: { font: "helvetica", fontSize: 7, textColor: INK, cellPadding: { top: 3, bottom: 3, left: 2, right: 2 }, overflow: "linebreak", valign: "middle" },
    headStyles: { fontStyle: "bold", fillColor: HEADER_FILL },
    columnStyles: Object.fromEntries(
      report.columns.map((column, index) => [index + 1, { halign: alignOf(column.type), ...(column.isStrong ? { fontStyle: "bold" as const } : {}) }]),
    ),
    didParseCell: ({ section, column, cell }) => {
      // The heading of a numeric column stands over its numbers.
      const own = report.columns[column.index - 1];
      if (section === "head" && own) cell.styles.halign = alignOf(own.type);
    },
    didDrawCell: ({ section, row, cell }) => {
      // A thin rule under each row, none under the last heading.
      if (section !== "body" || row.index === report.rows.length - 1) return;
      doc.setDrawColor(...RULE).setLineWidth(0.2).line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height);
    },
  });

  if (report.rows.length === 0) {
    const bottom = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY;
    doc.setTextColor(...INK).setFont("helvetica", "normal").setFontSize(9);
    doc.text(report.isOverLimit ? OVER_LIMIT : NO_RECORDS, MARGIN, bottom + 8);
  }
  drawFooters(doc, report);
  return Buffer.from(doc.output("arraybuffer"));
}
