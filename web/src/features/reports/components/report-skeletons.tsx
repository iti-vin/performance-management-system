import { REPORT_IDS } from "@pms/shared-types";

import { SkeletonRegion } from "@/components/molecules/skeleton-region";
import { Skeleton } from "@/components/ui/skeleton";
import { REPORT_CARD_CLASS, REPORT_GRID_CLASS } from "@/features/reports/components/report-layout";

export function ReportCatalogSkeleton() {
  return (
    <SkeletonRegion label="Loading reports">
      <div aria-hidden="true" className={REPORT_GRID_CLASS}>
        {REPORT_IDS.map((reportId) => (
          <div key={reportId} className={`${REPORT_CARD_CLASS} hover:border-border hover:shadow-none`}>
            <Skeleton className="size-10 rounded-pms-control" />
            <Skeleton className="h-[1lh] w-48 max-w-full text-pms-body" />
            <Skeleton className="h-[1lh] w-64 max-w-full text-pms-label" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}
