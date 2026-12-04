"use client";

import type { JournalEntryViewDto } from "@pms/shared-types";

import { FILTER_ALL, FilterBar } from "@/components/molecules/filter-bar";
import { DateRangeField, type DateRangeValue } from "@/components/molecules/date-range-field";
import { NoMatches } from "@/components/molecules/no-matches";
import { useListMemory } from "@/components/organisms/list-memory";
import { Badge } from "@/components/ui/badge";
import { JOURNAL_ENTRY_TYPES } from "@/constants/domain-labels";
import { REVIEW_TONE_INK_CLASS, REVIEW_TONE_SURFACE_CLASS } from "@/constants/review-tones";
import { formatDay } from "@/features/employee-files/services/file-days";
import { sortByDate } from "@/utils/sort-by-date";

type EntryType = (typeof JOURNAL_ENTRY_TYPES)[number];

const NEUTRAL_CHIP = `${REVIEW_TONE_SURFACE_CLASS.neutral} ${REVIEW_TONE_INK_CLASS.neutral}`;
const TYPE_CHIPS: Record<EntryType, string> = {
  "Coaching / Feedback": `${REVIEW_TONE_SURFACE_CLASS.active} ${REVIEW_TONE_INK_CLASS.active}`,
  "Performance Observation": "bg-(--pms-journal-observation-surface) text-(color:--pms-journal-observation-ink)",
  Achievement: `${REVIEW_TONE_SURFACE_CLASS.complete} ${REVIEW_TONE_INK_CLASS.complete}`,
};
const isEntryType = (value: string): value is EntryType => (JOURNAL_ENTRY_TYPES as readonly string[]).includes(value);

function Chip({ label, className }: { label: string; className: string }) {
  return (
    <Badge variant="outline" className={`h-auto max-w-full rounded-full border-transparent px-3 whitespace-normal ${className}`}>
      <span className="text-pms-label">{label}</span>
    </Badge>
  );
}

function EntryCard({ entry }: { entry: JournalEntryViewDto }) {
  return (
    <li className="grid min-w-0 gap-2 rounded-pms-card border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chip label={entry.entryType} className={isEntryType(entry.entryType) ? TYPE_CHIPS[entry.entryType] : NEUTRAL_CHIP} />
        {entry.cycleName && <Chip label={entry.cycleName} className={NEUTRAL_CHIP} />}
        <span className="ms-auto text-pms-label font-normal text-(color:--pms-subtitle)">{formatDay(entry.entryDate)}</span>
      </div>
      <h3 className="text-pms-table font-semibold wrap-break-word">{entry.title}</h3>
      {entry.description && <p className="text-pms-table wrap-break-word whitespace-pre-line text-(color:--pms-subtitle)">{entry.description}</p>}
      <p className="pt-2 text-pms-label font-normal text-(color:--pms-subtitle)">Recorded by {entry.authorName ?? "an unknown author"}</p>
    </li>
  );
}

interface JournalEntryListProps {
  employeeId: string;
  entries: readonly JournalEntryViewDto[];
  /** Today in Manila, "YYYY-MM-DD", for the date presets. */
  today: string;
}

interface ListState {
  query: string;
  type: string;
  range: DateRangeValue | null;
}

const NO_FILTER: ListState = { query: "", type: FILTER_ALL, range: null };

/** The journal of one employee as cards, newest date first, with a search, a type, and a date range. */
export function JournalEntryList({ employeeId, entries, today }: JournalEntryListProps) {
  const [{ query, type, range }, change] = useListMemory(`journal:${employeeId}`, NO_FILTER);
  const wanted = query.trim().toLowerCase();
  const shown = sortByDate(entries, (entry) => entry.entryDate, "desc").filter(
    (entry) =>
      `${entry.title} ${entry.description ?? ""}`.toLowerCase().includes(wanted) &&
      (type === FILTER_ALL || entry.entryType === type) &&
      // Both are "YYYY-MM-DD" texts, so they compare as days.
      (!range || (entry.entryDate >= range.from && entry.entryDate <= range.to)),
  );

  return (
    <div className="grid min-w-0 gap-4">
      <FilterBar
        searchLabel="Search"
        searchPlaceholder="Search"
        searchValue={query}
        onSearchChange={(value) => change({ query: value })}
        filters={[
          {
            id: "type",
            label: "Type",
            allLabel: "All Records",
            value: type,
            options: JOURNAL_ENTRY_TYPES.map((value) => ({ value, label: value })),
            onChange: (value) => change({ type: value }),
          },
        ]}
        extra={{
          control: <DateRangeField label="Entry date range" today={today} value={range} onChange={(value) => change({ range: value })} />,
          isActive: range !== null,
          onClear: () => change({ range: null }),
        }}
      />
      {shown.length > 0 ? (
        <ul className="grid min-w-0 gap-3">
          {shown.map((entry) => (
            <EntryCard key={entry.entryId} entry={entry} />
          ))}
        </ul>
      ) : entries.length === 0 ? (
        <p className="rounded-pms-card border border-border bg-card p-4 text-pms-table text-muted-foreground">No journal entries.</p>
      ) : (
        <NoMatches message="No entry matches your search or filters." onClear={() => change(NO_FILTER)} />
      )}
    </div>
  );
}
