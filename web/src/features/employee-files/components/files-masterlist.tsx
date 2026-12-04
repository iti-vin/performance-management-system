"use client";

import Link from "next/link";

import { FilteredTable } from "@/components/organisms/filtered-table";
import { TABLE_NAME_LINK_CLASS } from "@/constants/table-name-link";
import { employeeHref, nameOf } from "@/features/employee-files/services/employee-names";
import type { MasterlistRow } from "@/features/employee-files/services/masterlist";
import { formatWorkspaceDate } from "@/utils/workspace-date";

const count = (value: number) => <span className="tabular-nums">{value}</span>;

/** The employees of 202 Files (HR: the company, a manager: the team). A row opens the file. */
export function FilesMasterlist({ rows }: { rows: readonly MasterlistRow[] }) {
  return (
    // Eight columns: their words wrap and their sides are tighter, so that all show beside the menu.
    <div data-slot="files-masterlist" className="min-w-0 [&_td]:whitespace-normal [&_th]:whitespace-normal sm:[&_td]:px-3 sm:[&_th]:px-3">
      <FilteredTable
        caption="Employees"
        rows={rows}
        getRowId={(row) => row.employeeId}
        searchPlaceholder="Search"
        searchText={(row) => [nameOf(row), row.code, row.department, row.position, row.managerName].join(" ")}
        filters={[]}
        sortDates={{ updated: (row) => row.lastUpdated }}
        emptyMessage="No employees to show."
        noMatchMessage="No employee matches your search."
        columns={[
          {
            id: "name",
            heading: "Employee Name",
            renderCell: (row) => (
              <Link className={TABLE_NAME_LINK_CLASS} href={employeeHref(row.employeeId)}>
                {nameOf(row)}
              </Link>
            ),
          },
          { id: "department", heading: "Department", renderCell: (row) => row.department },
          { id: "position", heading: "Position", renderCell: (row) => row.position ?? "Not set" },
          { id: "manager", heading: "Assigned Manager", renderCell: (row) => row.managerName ?? "Not set" },
          { id: "journal", heading: "Journal Entries", renderCell: (row) => count(row.journalCount) },
          { id: "active", heading: "Active NTEs", renderCell: (row) => count(row.activeCount) },
          { id: "past", heading: "Past NTEs", renderCell: (row) => count(row.pastCount) },
          {
            id: "updated",
            heading: "Last Updated",
            renderCell: (row) => (row.lastUpdated ? formatWorkspaceDate(row.lastUpdated) : "No Entries"),
          },
        ]}
      />
    </div>
  );
}
