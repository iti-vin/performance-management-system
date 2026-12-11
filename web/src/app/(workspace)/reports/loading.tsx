import { ListingPageTemplate } from "@/components/templates/listing-page-template";
import { REPORTS_PAGE } from "@/constants/listing-pages";
import { ReportCatalogSkeleton } from "@/features/reports/components/report-skeletons";

export default function ReportsLoading() {
  return (
    <ListingPageTemplate title={REPORTS_PAGE.title} description={REPORTS_PAGE.description}>
      <ReportCatalogSkeleton />
    </ListingPageTemplate>
  );
}
