import type { ReactNode } from "react";

import { ListingPageTemplate } from "@/components/templates/listing-page-template";

/**
 * The heading and description of All Reviews. The page and its loading state
 * both stand in this frame, so the header never moves when the list arrives.
 */
export function ReviewsPageFrame({ children }: { children: ReactNode }) {
  return (
    <ListingPageTemplate
      title="Reviews"
      description="View, complete, and manage employee performance evaluations."
      hasTabs
    >
      {children}
    </ListingPageTemplate>
  );
}
