"use client";

import type { NteNoticeForSubjectDto, NteStatus } from "@pms/shared-types";
import Link from "next/link";

import { StatusBadge } from "@/components/atoms/status-badge";
import { FilteredTable } from "@/components/organisms/filtered-table";
import { NTE_STATUS_LABELS, NTE_STATUS_TONES } from "@/constants/domain-labels";
import { TABLE_NAME_LINK_CLASS } from "@/constants/table-name-link";
import { formatDay } from "@/features/employee-files/services/file-days";
import { formatWorkspaceDate } from "@/utils/workspace-date";

/** The groups of the filter, as the API counts active and past notices. */
const GROUPS: Record<string, readonly NteStatus[]> = {
  active: ["issued", "responded"],
  past: ["closed", "cancelled"],
  draft: ["draft"],
};

interface NoticeRegisterProps {
  employeeId: string;
  rows: readonly NteNoticeForSubjectDto[];
  /** HR alone reads drafts. */
  showsDrafts: boolean;
  isOwnFile: boolean;
}

/** The notices of one employee. A row opens the notice over the page, and one's own notice on its page. */
export function NoticeRegister({ employeeId, rows, showsDrafts, isOwnFile }: NoticeRegisterProps) {
  return (
    <FilteredTable
      caption="Notices to explain"
      listKey={`nte:${employeeId}`}
      rows={rows}
      getRowId={(row) => row.noticeId}
      searchPlaceholder="Search"
      searchText={(row) => `${row.subject} ${row.category}`}
      filters={[
        {
          id: "status",
          label: "Status",
          allLabel: "All Records",
          options: [
            { value: "active", label: "Active" },
            { value: "past", label: "Past" },
            ...(showsDrafts ? [{ value: "draft", label: "Draft" }] : []),
          ],
          matches: (row, value) => GROUPS[value]?.includes(row.status) ?? false,
        },
      ]}
      emptyMessage="No notices to explain."
      noMatchMessage="No notice matches your search or filter."
      columns={[
        {
          id: "subject",
          heading: "Notice",
          renderCell: (row) => (
            <Link className={TABLE_NAME_LINK_CLASS} href={isOwnFile ? `/202-files/notices/${row.noticeId}` : `?tab=nte&notice=${row.noticeId}`} scroll={false}>
              {row.subject}
            </Link>
          ),
        },
        { id: "category", heading: "Category", renderCell: (row) => row.category },
        { id: "deadline", heading: "Explanation Deadline", renderCell: (row) => formatDay(row.explanationDeadline) },
        { id: "issued", heading: "Issued", renderCell: (row) => (row.issuedAt ? formatWorkspaceDate(row.issuedAt) : "Not issued") },
        { id: "status", heading: "Status", renderCell: (row) => <StatusBadge label={NTE_STATUS_LABELS[row.status]} tone={NTE_STATUS_TONES[row.status]} /> },
      ]}
    />
  );
}
