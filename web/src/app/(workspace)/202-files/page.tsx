import type { Metadata } from "next";
import { Suspense } from "react";

import { ListingPageTemplate } from "@/components/templates/listing-page-template";

import { FilesContent } from "./files-content";

const title = "202 Files";

export const metadata: Metadata = { title };

export default function EmployeeFilesPage() {
  return (
    <ListingPageTemplate title={title} description="Confidential employee documentation, journals, and NTE records.">
      <Suspense
        fallback={
          <p role="status" className="text-pms-body text-muted-foreground">
            Loading 202 Files.
          </p>
        }
      >
        <FilesContent />
      </Suspense>
    </ListingPageTemplate>
  );
}
