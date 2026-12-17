"use client";

import type { ResultRowDto } from "@pms/shared-types";
import { DownloadIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

import { PersonCell } from "@/components/molecules/person-cell";
import type { DataTable } from "@/components/organisms/data-table";
import { FilteredTable, type TableFilter } from "@/components/organisms/filtered-table";
import { Button } from "@/components/ui/button";
import { TABLE_PRIMARY_LINK_CLASS } from "@/constants/table-name-link";
import { RatingPill, Score } from "@/features/review-cycles/components/rating-pill";
import { peopleFilters } from "@/features/review-cycles/services/people-filters";
import { formatScore } from "@/features/review-cycles/services/result-words";
import { resultsCsv } from "@/features/review-cycles/services/results-csv";

interface ResultsTableProps {
  caption: string;
  rows: readonly ResultRowDto[];
  emptyMessage: string;
  /** "department" lists the results of one cycle; "cycle" lists results across cycles. */
  context: "department" | "cycle";
}

const optionsOf = (values: readonly string[]) => [...new Set(values)].sort().map((value) => ({ value, label: value }));

/** Saves the rows as a file in the browser. The rows are the ones the caller already reads. */
function download(rows: readonly ResultRowDto[]) {
  // The byte order mark tells a spreadsheet that the file is UTF-8.
  const url = URL.createObjectURL(new Blob([`\uFEFF${resultsCsv(rows)}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "results.csv";
  link.click();
  URL.revokeObjectURL(url);
}

type Columns = ComponentProps<typeof DataTable<ResultRowDto>>["columns"];
const resultHref = (row: ResultRowDto, context: ResultsTableProps["context"]) =>
  `/reviews/results/${row.participantId}${context === "cycle" ? "" : "?from=cycle"}`;

const resultAction = (context: ResultsTableProps["context"]): Columns[number] => ({
  id: "action",
  heading: "Action",
  renderCell: (row) => (
    <Link href={resultHref(row, context)} className={TABLE_PRIMARY_LINK_CLASS}>
      View Results <span className="sr-only">of {row.employeeName}</span>
    </Link>
  ),
});

/** The columns of one cycle (the Results tab). Both the name and the action open the result. */
const CYCLE_COLUMNS: Columns = [
  {
    id: "employee",
    heading: "Reviewee",
    renderCell: (row) => (
      <Link href={resultHref(row, "department")} className={TABLE_PRIMARY_LINK_CLASS}>
        {row.employeeName}
      </Link>
    ),
  },
  { id: "department", heading: "Department", renderCell: (row) => row.department ?? "Not set" },
  { id: "position", heading: "Position", renderCell: (row) => row.position ?? "No position" },
  { id: "goals", heading: "KPI Goal Score", renderCell: (row) => <Score score={row.goalsScore} /> },
  { id: "behavioral", heading: "Behavioral Score", renderCell: (row) => <Score score={row.behavioralScore} /> },
  { id: "overall", heading: "Overall Rating", renderCell: (row) => <RatingPill score={row.overallScore} /> },
  resultAction("department"),
];

/** The columns of a list across cycles (the Results page). */
const LIST_COLUMNS: Columns = [
  {
    id: "employee",
    heading: "Employee",
    renderCell: (row) => <PersonCell name={row.employeeName} subtitle={row.position ?? undefined} />,
  },
  { id: "cycle", heading: "Review Cycle", renderCell: (row) => row.cycleName },
  { id: "goals", heading: "Goals", renderCell: (row) => formatScore(row.goalsScore) },
  { id: "behavioral", heading: "Behavioral", renderCell: (row) => formatScore(row.behavioralScore) },
  { id: "overall", heading: "Overall Rating", renderCell: (row) => formatScore(row.overallScore) },
  resultAction("cycle"),
];

/** The filters of a list across cycles. */
function listFilters(rows: readonly ResultRowDto[]): TableFilter<ResultRowDto>[] {
  return [
    {
      id: "cycle",
      label: "Review Cycle",
      allLabel: "All Review Cycles",
      options: optionsOf(rows.map((row) => row.cycleName)),
      matches: (row, value) => row.cycleName === value,
    },
    {
      id: "department",
      label: "Department",
      allLabel: "All Departments",
      options: optionsOf(rows.flatMap((row) => row.department ?? [])),
      matches: (row, value) => row.department === value,
    },
  ];
}

/** Finalized results with search, filters, pages, and an export, each with a way to its evidence. */
export function ResultsTable({ caption, rows, emptyMessage, context }: ResultsTableProps) {
  const isCycle = context === "cycle";

  return (
    <FilteredTable
      caption={caption}
      listKey={isCycle ? caption : `${caption}:${rows[0]?.cycleId ?? ""}`}
      density={isCycle ? undefined : "compact"}
      rows={rows}
      getRowId={(row) => row.participantId}
      searchText={(row) => row.employeeName}
      filters={isCycle ? listFilters(rows) : peopleFilters(rows, (row) => row)}
      emptyMessage={emptyMessage}
      noMatchMessage="No result matches your search."
      actions={(matching) => (
        <Button type="button" variant="outline" className="min-h-pms-touch w-fit rounded-pms-control" onClick={() => download(matching)}>
          <DownloadIcon aria-hidden="true" />
          Export Results
        </Button>
      )}
      columns={isCycle ? LIST_COLUMNS : CYCLE_COLUMNS}
    />
  );
}
