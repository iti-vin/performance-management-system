"use client";

import dynamic from "next/dynamic";
import { XIcon } from "lucide-react";
import { REPORT_CATALOG, type ReportId, type ReportQueryDto } from "@pms/shared-types";

import {
  DIALOG_BOX_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_TITLE_CLASS,
} from "@/components/molecules/dialog-layout";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ReportViewerLoading } from "@/features/reports/components/report-viewer-loading";
import { reportFileName } from "@/features/reports/services/report-format";
import { reportSearch } from "@/features/reports/services/report-query";

// The PDF engine needs the browser: it is loaded only when a report is shown.
const ReportPdfViewer = dynamic(() => import("@/features/reports/components/report-pdf-viewer"), {
  ssr: false,
  loading: () => <ReportViewerLoading />,
});

interface ReportViewerDialogProps {
  reportId: ReportId;
  query: ReportQueryDto;
  open: boolean;
  onClose: () => void;
  onChangeFilters: () => void;
}

/** One generated report over the Reports page: its PDF, with the file tools of the design. */
export function ReportViewerDialog({ reportId, query, open, onClose, onChangeFilters }: ReportViewerDialogProps) {
  const { title } = REPORT_CATALOG[reportId];
  const search = reportSearch(query);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={`${DIALOG_BOX_CLASS} h-[94dvh] max-w-[calc(100%-1rem)] overflow-hidden grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] sm:max-w-[min(75rem,calc(100%-2rem))]`}
      >
        <div data-slot="dialog-head" className={DIALOG_HEAD_CLASS}>
          <DialogTitle className={`${DIALOG_TITLE_CLASS} py-3`}>{title}</DialogTitle>
          <DialogDescription className="sr-only">The report as a PDF, with download and print.</DialogDescription>
          <DialogClose render={<Button type="button" variant="ghost" size="icon" aria-label="Close" className={DIALOG_CLOSE_CLASS} />}>
            <XIcon aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="min-h-0 min-w-0 bg-background p-2 sm:p-6">
          <ReportPdfViewer
            // New filters are a new file: the page number and zoom start over.
            key={search}
            title={title}
            pdfHref={`/reports/${reportId}/pdf?${search}`}
            csvHref={`/reports/${reportId}/csv?${search}`}
            fileName={reportFileName({ reportId, from: query.from, to: query.to }, "pdf")}
            onChangeFilters={onChangeFilters}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
