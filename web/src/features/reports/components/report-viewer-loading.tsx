import { Loader2Icon } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

/* The bars of a report that is not here yet, on the white sheet of the viewer. */
const BAR = "bg-(--pms-review-neutral-surface) motion-reduce:animate-none";

/** The sheet of a report with a spinner and a word, so a wait never looks like an empty box. */
export function ReportSheetLoading() {
  return (
    <div className="relative grid min-h-96 w-full max-w-3xl content-start gap-3 self-start rounded-pms-tag bg-(--pms-surface) p-6">
      <div aria-hidden="true" className="grid gap-3">
        <Skeleton className={`h-5 w-64 max-w-full ${BAR}`} />
        <Skeleton className={`h-3 w-96 max-w-full ${BAR}`} />
        <Skeleton className={`mt-3 h-8 w-full ${BAR}`} />
        {Array.from({ length: 6 }, (_, row) => (
          <Skeleton key={row} className={`h-5 w-full ${BAR}`} />
        ))}
      </div>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-(color:--pms-ink-on-tint)">
        <Loader2Icon aria-hidden="true" className="size-pms-icon-empty animate-spin motion-reduce:animate-none" />
        <p className="rounded-pms-control bg-(--pms-surface) px-3 py-1 text-pms-table font-semibold">Generating your report...</p>
      </div>
    </div>
  );
}

/** The shape of the whole viewer while the file is made and read. */
export function ReportViewerLoading() {
  return (
    <div role="status" aria-busy="true" className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-pms-control">
      <div aria-hidden="true" className="h-pms-header shrink-0 bg-(--pms-pdf-toolbar)" />
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden bg-(--pms-pdf-stage) p-4">
        <ReportSheetLoading />
      </div>
    </div>
  );
}
