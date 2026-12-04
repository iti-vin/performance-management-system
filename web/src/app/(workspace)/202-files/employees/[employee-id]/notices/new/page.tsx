import type { Metadata } from "next";
import { Suspense } from "react";

import { NewNoticeContent, type NewNoticeContentProps } from "./new-notice-content";

export const metadata: Metadata = { title: "New Notice to Explain" };

export default function Page({ params }: NewNoticeContentProps) {
  return (
    <div className="grid w-full min-w-0 gap-4 px-pms-gutter py-6">
      <Suspense
        fallback={
          <p role="status" className="text-pms-body text-muted-foreground">
            Loading the form.
          </p>
        }
      >
        <NewNoticeContent params={params} />
      </Suspense>
    </div>
  );
}
