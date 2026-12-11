"use client";

import "react-pdf/dist/Page/TextLayer.css";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DownloadIcon,
  EllipsisVerticalIcon,
  MenuIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  ScanIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Document, Page, Thumbnail, pdfjs } from "react-pdf";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PDF_BUTTON_CLASS, PDF_TOOLBAR_CLASS } from "@/features/reports/components/report-layout";
import { ReportSheetLoading, ReportViewerLoading } from "@/features/reports/components/report-viewer-loading";

// The engine of pdfjs-dist runs in its own worker, built from the installed package.
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

const NOT_READ = "The report could not be read. Try again.";
const SESSION_ENDED = "Your session ended. Log in again to see the report.";
// Up to 300%: a landscape page is small on a phone.
const ZOOM_STEPS = [50, 75, 90, 100, 110, 125, 150, 200, 300] as const;
/** The space of the stage around a page, on each side. */
const GUTTER = 16;

interface ReportPdfViewerProps {
  title: string;
  pdfHref: string;
  csvHref: string;
  fileName: string;
  onChangeFilters: () => void;
}

type File = { url: string } | { problem: string } | null;

/** The file of the report as a local URL: the viewer, the download, and the print share one read. */
function useReportFile(pdfHref: string): File {
  const [file, setFile] = useState<File>(null);
  useEffect(() => {
    const stop = new AbortController();
    let url: string | null = null;
    fetch(pdfHref, { signal: stop.signal })
      .then(async (response) => {
        // With no session the page guard redirects, and the answer is the login page with status 200.
        if (response.redirected) return setFile({ problem: SESSION_ENDED });
        if (!response.ok) return setFile({ problem: (await response.text()) || NOT_READ });
        if (!response.headers.get("Content-Type")?.includes("application/pdf")) return setFile({ problem: NOT_READ });
        url = URL.createObjectURL(await response.blob());
        setFile({ url });
      })
      .catch(() => {
        if (!stop.signal.aborted) setFile({ problem: NOT_READ });
      });
    return () => {
      stop.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [pdfHref]);
  return file;
}

/** The width of the stage, so a page at 100% fills it. */
function useStageSize() {
  const [size, setSize] = useState({ width: 800, height: 600 });
  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const read = () => setSize({ width: node.clientWidth || 800, height: node.clientHeight || 600 });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, size };
}

/** Prints the file through a frame that holds it, so the page behind is not printed. */
function printFile(url: string) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.src = url;
  frame.onload = () => frame.contentWindow?.print();
  document.body.append(frame);
  // The print dialog keeps the frame busy; it is removed with the next print or page.
  window.setTimeout(() => frame.remove(), 60_000);
}

export default function ReportPdfViewer({ title, pdfHref, csvHref, fileName, onChangeFilters }: ReportPdfViewerProps) {
  const file = useReportFile(pdfHref);
  const [pages, setPages] = useState(0);
  const [current, setCurrent] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [showsPages, setShowsPages] = useState(false);
  /** Height over width of the first page, for "fit to page". */
  const [shape, setShape] = useState(210 / 297);
  const { ref: stageRef, size } = useStageSize();
  const sheets = useRef(new Map<number, HTMLDivElement>());
  const onLoad = useCallback(({ numPages }: { numPages: number }) => setPages(numPages), []);

  if (!file) return <ReportViewerLoading />;
  if ("problem" in file) {
    return (
      <Alert variant="destructive" role="alert">
        <TriangleAlertIcon aria-hidden="true" />
        <AlertDescription>{file.problem}</AlertDescription>
      </Alert>
    );
  }

  const pageWidth = Math.max(200, size.width - GUTTER * 2);
  const upright = rotation % 180 === 0 ? shape : 1 / shape;
  const fitPage = Math.min(100, Math.floor(((size.height - GUTTER * 2) / (pageWidth * upright)) * 100));
  const step = (by: -1 | 1) => {
    const next = by > 0 ? ZOOM_STEPS.find((value) => value > zoom) : [...ZOOM_STEPS].reverse().find((value) => value < zoom);
    if (next) setZoom(next);
  };
  const show = (page: number) => {
    const target = Math.min(Math.max(1, page), pages || 1);
    setCurrent(target);
    sheets.current.get(target)?.scrollIntoView({ block: "start" });
  };
  /** The page whose top is nearest the top of the stage. */
  const follow = (stage: HTMLDivElement) => {
    const near = [...sheets.current].filter(([, node]) => node.offsetTop - stage.offsetTop <= stage.scrollTop + stage.clientHeight / 2);
    if (near.length > 0) setCurrent(Math.max(...near.map(([page]) => page)));
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-pms-control">
      <div role="toolbar" aria-label="Report viewer" className={PDF_TOOLBAR_CLASS}>
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" aria-label="Pages" aria-expanded={showsPages} className={PDF_BUTTON_CLASS} onClick={() => setShowsPages(!showsPages)}>
            <MenuIcon aria-hidden="true" className="size-5" />
          </button>
          <span className="truncate font-medium max-lg:hidden">{title}</span>
        </div>
        <div className="flex items-center gap-1">
          <input
            type="number"
            aria-label="Page number"
            min={1}
            max={pages || 1}
            value={current}
            onChange={(event) => show(Number(event.currentTarget.value) || 1)}
            className="w-12 rounded-pms-tag bg-(--pms-pdf-field) px-1 py-1 text-center tabular-nums [appearance:textfield]"
          />
          <span className="px-1 tabular-nums">/ {pages}</span>
          <span aria-hidden="true" className="mx-2 h-6 w-px bg-(--pms-pdf-rule) max-sm:hidden" />
          <button type="button" aria-label="Zoom out" disabled={zoom <= ZOOM_STEPS[0]} className={PDF_BUTTON_CLASS} onClick={() => step(-1)}>
            <MinusIcon aria-hidden="true" className="size-4" />
          </button>
          <span className="w-16 rounded-pms-tag bg-(--pms-pdf-field) py-1 text-center tabular-nums">{zoom}%</span>
          <button type="button" aria-label="Zoom in" disabled={zoom >= ZOOM_STEPS.at(-1)!} className={PDF_BUTTON_CLASS} onClick={() => step(1)}>
            <PlusIcon aria-hidden="true" className="size-4" />
          </button>
          <span aria-hidden="true" className="mx-2 h-6 w-px bg-(--pms-pdf-rule) max-sm:hidden" />
          <button
            type="button"
            aria-label={zoom === 100 ? "Fit to page" : "Fit to width"}
            className={`${PDF_BUTTON_CLASS} max-sm:hidden`}
            onClick={() => setZoom(zoom === 100 ? Math.max(ZOOM_STEPS[0], fitPage) : 100)}
          >
            <ScanIcon aria-hidden="true" className="size-5" />
          </button>
          <button type="button" aria-label="Rotate" className={`${PDF_BUTTON_CLASS} max-sm:hidden`} onClick={() => setRotation((rotation + 90) % 360)}>
            <RotateCcwIcon aria-hidden="true" className="size-5" />
          </button>
        </div>
        <div className="ml-auto flex items-center justify-end gap-1">
          <a href={file.url} download={fileName} aria-label="Download PDF" className={PDF_BUTTON_CLASS}>
            <DownloadIcon aria-hidden="true" className="size-5" />
          </a>
          <button type="button" aria-label="Print" className={PDF_BUTTON_CLASS} onClick={() => printFile(file.url)}>
            <PrinterIcon aria-hidden="true" className="size-5" />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger aria-label="More actions" className={PDF_BUTTON_CLASS}>
              <EllipsisVerticalIcon aria-hidden="true" className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem className="min-h-pms-touch" render={<a href={csvHref} />}>
                Download CSV
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-pms-touch" onClick={onChangeFilters}>
                Change filters
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <Document file={file.url} onLoadSuccess={onLoad} error={<p role="alert" className="m-auto p-4 text-(color:--pms-pdf-text)">{NOT_READ}</p>} loading={<div role="status" aria-busy="true" className="flex flex-1 justify-center p-4"><ReportSheetLoading /></div>} className="flex min-h-0 min-w-0 flex-1 bg-(--pms-pdf-stage)">
        {showsPages && (
          <nav aria-label="Pages of the report" className="grid w-32 shrink-0 content-start justify-items-center gap-3 overflow-y-auto p-3">
            {Array.from({ length: pages }, (_, index) => (
              <Thumbnail key={index} pageNumber={index + 1} width={96} onItemClick={() => show(index + 1)} />
            ))}
          </nav>
        )}
        <div ref={stageRef} tabIndex={0} aria-label="Report pages" onScroll={(event) => follow(event.currentTarget)} className="min-w-0 flex-1 overflow-auto">
          {Array.from({ length: pages }, (_, index) => (
            <div
              key={index}
              ref={(node) => {
                if (node) sheets.current.set(index + 1, node);
                else sheets.current.delete(index + 1);
              }}
              className="flex w-fit min-w-full justify-center p-4"
            >
              <Page
                pageNumber={index + 1}
                width={(pageWidth * zoom) / 100}
                rotate={rotation}
                renderAnnotationLayer={false}
                loading={<ReportSheetLoading />}
                onLoadSuccess={index === 0 ? (page) => setShape(page.originalHeight / page.originalWidth) : undefined}
              />
            </div>
          ))}
        </div>
      </Document>
    </div>
  );
}
