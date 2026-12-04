import type { Metadata } from "next";
import { Suspense } from "react";

import { EditNoticeContent, type EditNoticeContentProps } from "./edit-notice-content";

export const metadata: Metadata = { title: "Edit Notice to Explain" };

export default function Page({ params }: EditNoticeContentProps) {
  return (
    <div className="grid w-full min-w-0 gap-4 px-pms-gutter py-6">
      <Suspense
        fallback={
          <p role="status" className="text-pms-body text-muted-foreground">
            Loading the form.
          </p>
        }
      >
        <EditNoticeContent params={params} />
      </Suspense>
    </div>
  );
}
