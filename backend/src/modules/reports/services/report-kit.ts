/** What every report is made of: its rows, the filtering of the dialog, and the cell words. */
import {
  REPORT_CATALOG,
  REPORT_FILTER_CHOICES,
  REPORT_FILTER_LABELS,
  type KpiDirection,
  type ReportCell,
  type ReportColumnDto,
  type ReportFilterKey,
  type ReportId,
  type ReportQueryDto,
  type ReportTableDto,
} from '@pms/shared-types';
import { In, type DataSource, type EntityTarget, type FindOptionsWhere, type ObjectLiteral } from 'typeorm';
import type { FileScope } from '../../202-files/services/file-scope.js';
import type { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import { dayOf } from '../../review-cycles/services/cycle-facts.js';

export interface ReportRecord {
  employeeId: string | null;
  employeeName: string;
  department: string | null;
  position: string | null;
  /** The day that the period of the dialog reads. */
  date: string;
  /** The values of this row for the report's own filters. */
  match: Partial<Record<ReportFilterKey, string>>;
  cells: ReportCell[];
  /** What a summary counts once, for example a plan with many weeks. */
  group?: string;
}

export interface ReportDraft {
  columns: ReportColumnDto[];
  records: ReportRecord[];
  summarize: (records: ReportRecord[]) => string;
  /** The records already answer the filters: a report that adds rows up filters its own input. */
  isSelected?: boolean;
}

export interface ReportContext {
  db: DataSource;
  reader: FileScope;
  /** The employees that the reader may report on, by GUID. */
  people: ReadonlyMap<string, EmployeeDomain>;
  query: ReportQueryDto;
}

export type ReportLoader = (context: ReportContext) => Promise<ReportDraft>;

export const NOT_AVAILABLE = 'Not available';
export const NOT_APPLICABLE = 'Not applicable';
export const NOT_SET = 'Not set';

export const textColumn = (label: string): ReportColumnDto => ({ label, type: 'text' });
export const numberColumn = (label: string): ReportColumnDto => ({ label, type: 'number' });
export const dateColumn = (label: string): ReportColumnDto => ({ label, type: 'date' });
export const scoreColumn = (label: string): ReportColumnDto => ({ label, type: 'score' });
export const nameColumn = (): ReportColumnDto => ({ label: 'Employee name', type: 'text', isStrong: true });

/** Two decimals, as the screens write a score. */
export const round = (value: number) => Math.round(value * 100) / 100;

export const scoreCell = (value: number | string | null | undefined): ReportCell =>
  value === null || value === undefined ? NOT_AVAILABLE : round(Number(value));

export const dayCell = (instant: Date | null | undefined, otherwise: string | null = null): ReportCell =>
  instant ? dayOf(instant) : otherwise;

export const numbersIn = (records: ReportRecord[], index: number): number[] =>
  records.map((record) => record.cells[index]).filter((cell): cell is number => typeof cell === 'number');

export const average = (values: number[]): number | null =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

export const countOf = (count: number, noun: string, plural = `${noun}s`) => `${count} ${count === 1 ? noun : plural}`;

/** Whole days from `from` to `to`, never below zero. */
export const daysPast = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));

const DAY_WORDS = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** "2026-10-05" as "Oct 5, 2026". */
export const dayWords = (day: string) => DAY_WORDS.format(new Date(`${day}T00:00:00Z`));

/** Actual against target in percent. Lower is better turns the ratio around. A zero divisor has none. */
export function achievementPercent(direction: KpiDirection, target: number | null, actual: number): number | typeof NOT_APPLICABLE {
  const [part, whole] = direction === 'lower_is_better' ? [target, actual] : [actual, target];
  return part === null || !whole ? NOT_APPLICABLE : round((part / whole) * 100);
}

export const shortId = (prefix: string, id: string) => `${prefix}-${id.slice(0, 8).toUpperCase()}`;

export const choiceWord = (key: ReportFilterKey, value: string) =>
  REPORT_FILTER_CHOICES[key]?.find((choice) => choice.value === value)?.label ?? value;

/** Rows of the repository whose `key` is one of `ids`. No ids reads nothing. */
export async function findIn<T extends ObjectLiteral>(
  db: DataSource,
  entity: EntityTarget<T>,
  key: keyof T & string,
  ids: Iterable<string | null | undefined>,
  extra: FindOptionsWhere<T> = {},
): Promise<T[]> {
  const unique = [...new Set([...ids].filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return [];
  return db.getRepository(entity).find({ where: { ...extra, [key]: In(unique) } as FindOptionsWhere<T> });
}

const PEOPLE_KEYS: readonly ReportFilterKey[] = ['employeeId', 'department', 'position'];

/** The rows that the filters of the dialog leave, by employee and then by date. */
export function selectRecords(reportId: ReportId, records: ReportRecord[], query: ReportQueryDto): ReportRecord[] {
  const own = REPORT_CATALOG[reportId].filters.filter((key) => !PEOPLE_KEYS.includes(key));
  return records
    .filter(
      (record) =>
        (!query.employeeId || record.employeeId === query.employeeId) &&
        (!query.department || record.department === query.department) &&
        (!query.position || record.position === query.position) &&
        record.date >= query.from &&
        record.date <= query.to &&
        own.every((key) => !query[key] || record.match[key] === query[key]),
    )
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName) || a.date.localeCompare(b.date));
}

/** The applied filters in words. `names` turns the ids of the dialog into names. */
export function filterWords(reportId: ReportId, query: ReportQueryDto, names: ReadonlyMap<string, string>): ReportTableDto['filters'] {
  return REPORT_CATALOG[reportId].filters.map((key) => {
    const value = query[key];
    const isId = key === 'employeeId' || key === 'cycleId';
    const word = value === undefined ? 'All' : isId ? (names.get(value) ?? NOT_AVAILABLE) : choiceWord(key, value);
    return { label: REPORT_FILTER_LABELS[key], value: word };
  });
}
