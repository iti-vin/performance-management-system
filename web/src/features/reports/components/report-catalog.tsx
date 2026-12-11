"use client";

import { useState } from "react";
import { REPORT_CATALOG, REPORT_IDS, type ReportId, type ReportOptionsDto, type ReportQueryDto } from "@pms/shared-types";

import { ReportFilterDialog } from "@/features/reports/components/report-filter-dialog";
import { REPORT_TILES } from "@/features/reports/components/report-tiles";
import { REPORT_CARD_CLASS, REPORT_GRID_CLASS } from "@/features/reports/components/report-layout";
import { ReportViewerDialog } from "@/features/reports/components/report-viewer-dialog";
import { defaultReportQuery } from "@/features/reports/services/report-query";

interface Opened {
  reportId: ReportId;
  query: ReportQueryDto;
  /** Which dialog of the report is on screen, if any. */
  show: "filters" | "report" | "none";
  /** Counts the openings, so each filter form starts from its query. */
  turn: number;
}

/** The report cards. A card opens the filters of its report, and Generate Report shows it here. */
export function ReportCatalog({ options, today }: { options: ReportOptionsDto; today: string }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const open = (reportId: ReportId, query: ReportQueryDto) =>
    setOpened({ reportId, query, show: "filters", turn: (opened?.turn ?? 0) + 1 });

  return (
    <>
      <ul className={REPORT_GRID_CLASS}>
        {REPORT_IDS.map((reportId) => {
          const { title, description } = REPORT_CATALOG[reportId];
          const { Icon, tone } = REPORT_TILES[reportId];
          return (
            <li key={reportId} className="grid">
              <button type="button" className={REPORT_CARD_CLASS} onClick={() => open(reportId, defaultReportQuery(today))}>
                <span className={`grid size-10 place-items-center rounded-pms-control ${tone}`}>
                  <Icon aria-hidden="true" className="size-pms-icon-control" />
                </span>
                <span className="text-pms-body font-semibold text-balance">{title}</span>
                <span className="max-w-72 text-pms-label font-normal text-balance text-muted-foreground">{description}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {opened && (
        <>
          <ReportFilterDialog
            key={opened.turn}
            reportId={opened.reportId}
            options={options}
            initial={opened.query}
            today={today}
            open={opened.show === "filters"}
            onClose={() => setOpened({ ...opened, show: "none" })}
            onGenerate={(query) => setOpened({ ...opened, query, show: "report" })}
          />
          {opened.show === "report" && (
            <ReportViewerDialog
              reportId={opened.reportId}
              query={opened.query}
              open
              onClose={() => setOpened({ ...opened, show: "none" })}
              onChangeFilters={() => open(opened.reportId, opened.query)}
            />
          )}
        </>
      )}
    </>
  );
}
