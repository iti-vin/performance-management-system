import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { ListingPageTemplate } from "@/components/templates/listing-page-template";
import { REPORTS_PAGE } from "@/constants/listing-pages";
import { ReportCatalog } from "@/features/reports/components/report-catalog";
import { ReportNotice } from "@/features/reports/components/report-notice";
import { ReportCatalogSkeleton } from "@/features/reports/components/report-skeletons";
import { getReportOptions } from "@/features/reports/services/report-reader";
import { workspaceDay } from "@/utils/workspace-date";

export const metadata: Metadata = { title: REPORTS_PAGE.title };

async function Reports() {
  const result = await getReportOptions();
  if (result.kind !== "ok") return <ReportNotice kind={result.kind} />;
  // "Today" is read at request time: the default period counts from it.
  await connection();
  return <ReportCatalog options={result.data} today={workspaceDay(new Date())} />;
}

export default function ReportsPage() {
  return (
    <ListingPageTemplate title={REPORTS_PAGE.title} description={REPORTS_PAGE.description}>
      <Suspense fallback={<ReportCatalogSkeleton />}>
        <Reports />
      </Suspense>
    </ListingPageTemplate>
  );
}
