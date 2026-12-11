import { PageHeaderSkeleton } from "@/components/molecules/page-header";
import { SkeletonRegion } from "@/components/molecules/skeleton-region";
import { Skeleton } from "@/components/ui/skeleton";

const CARD = "grid min-w-0 gap-4 rounded-pms-card border border-border bg-card p-4 sm:p-5";

const field = (key: number) => (
  <div key={key} aria-hidden="true" className="grid gap-2">
    <Skeleton className="h-[1lh] w-28 text-pms-label" />
    <Skeleton className="h-pms-touch w-full rounded-pms-control" />
  </div>
);

/** The shape of the KPI builder: its header with the buttons, the two headings, and one indicator. */
export function KpiEditorSkeleton() {
  return (
    <SkeletonRegion label="Loading the template" className="grid w-full min-w-0 content-start">
      <div className="grid min-w-0 gap-1 border-b border-border px-pms-gutter pt-4 pb-4">
        <div aria-hidden="true" className="flex min-h-pms-touch items-center">
          <Skeleton className="h-[1lh] w-48 text-pms-label" />
        </div>
        <PageHeaderSkeleton actions={3} />
      </div>
      <div className="px-pms-gutter">
        <div className="mx-auto grid w-full max-w-pms-form gap-4 py-6">
          <div className={`${CARD} border-t-4 border-t-(color:--pms-button)`}>
            <p className="text-pms-section-title">Basic Information</p>
            {[1, 2, 3].map(field)}
          </div>
          <div className={CARD}>
            <p className="text-pms-section-title">Performance Indicators</p>
          </div>
          <div className={`${CARD} sm:grid-cols-2`}>{[1, 2, 3, 4].map(field)}</div>
        </div>
      </div>
    </SkeletonRegion>
  );
}
