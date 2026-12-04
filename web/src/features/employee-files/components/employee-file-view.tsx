"use client";

import type { JournalEntryViewDto, NteEmployeeSummaryDto, NteNoticeForSubjectDto } from "@pms/shared-types";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { ListingTabs } from "@/components/molecules/listing-tabs";
import { PageHeader } from "@/components/molecules/page-header";
import { buttonVariants } from "@/components/ui/button";
import { BackLink } from "@/features/employee-files/components/back-link";
import { EmployeeFileSummary } from "@/features/employee-files/components/employee-file-summary";
import { JournalEntryList } from "@/features/employee-files/components/journal-entry-list";
import { NoticeRegister } from "@/features/employee-files/components/notice-register";
import { EMPLOYEE_FILE_TITLE, employeeHref } from "@/features/employee-files/services/employee-names";
import { cn } from "@/lib/utils";

export type FileTab = "journal" | "nte";

interface EmployeeFileViewProps {
  person: NteEmployeeSummaryDto;
  entries: readonly JournalEntryViewDto[];
  notices: readonly NteNoticeForSubjectDto[];
  /** HR in the file of another person may add records. */
  canAdd: boolean;
  showsDrafts: boolean;
  /** The reader's own record: a notice opens on its page, where they answer it. */
  isOwnFile: boolean;
  /** Today in Manila, "YYYY-MM-DD". */
  today: string;
}

/** The file of one employee. The open tab is in the address, so Back and a save return to it. */
export function EmployeeFileView({ person, entries, notices, canAdd, showsDrafts, isOwnFile, today }: EmployeeFileViewProps) {
  const tab: FileTab = useSearchParams().get("tab") === "nte" ? "nte" : "journal";
  const base = employeeHref(person.employeeId);
  const add = tab === "nte" ? { href: `${base}/notices/new`, label: "Add NTE" } : { href: `${base}/journal-entries/new`, label: "Add Journal Entry" };

  return (
    <div className="grid min-w-0 gap-4">
      <BackLink href="/202-files" />
      <PageHeader
        title={EMPLOYEE_FILE_TITLE}
        description="Confidential performance and compliance records."
        actions={
          canAdd && (
            <Link href={add.href} className={cn(buttonVariants(), "min-h-pms-touch gap-2 rounded-pms-control")}>
              <PlusIcon aria-hidden="true" />
              {add.label}
            </Link>
          )
        }
      />
      <EmployeeFileSummary person={person} />
      <ListingTabs<FileTab>
        label="Records"
        value={tab}
        // The browser history and not the router: nothing is read again for a tab.
        onChange={(next) => window.history.replaceState(null, "", next === "nte" ? "?tab=nte" : "?tab=journal")}
        tabs={[
          { value: "journal", label: "Journal Entries" },
          { value: "nte", label: "NTE Files" },
        ]}
      />
      {tab === "journal" ? (
        <JournalEntryList employeeId={person.employeeId} entries={entries} today={today} />
      ) : (
        <NoticeRegister employeeId={person.employeeId} rows={notices} showsDrafts={showsDrafts} isOwnFile={isOwnFile} />
      )}
    </div>
  );
}
