import type { Metadata } from "next";
import { Suspense } from "react";

import { NewJournalEntryContent, type NewJournalEntryContentProps } from "./new-journal-entry-content";

export const metadata: Metadata = { title: "New Journal Entry" };

export default function Page({ params }: NewJournalEntryContentProps) {
  return (
    <div className="grid w-full min-w-0 gap-4 px-pms-gutter py-6">
      <Suspense
        fallback={
          <p role="status" className="text-pms-body text-muted-foreground">
            Loading the form.
          </p>
        }
      >
        <NewJournalEntryContent params={params} />
      </Suspense>
    </div>
  );
}
