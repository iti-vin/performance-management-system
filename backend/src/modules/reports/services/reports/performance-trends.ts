import type { ReportCell } from '@pms/shared-types';
import { PipPlan } from '../../../pip/entities/pip-plan.entity.js';
import { accessOf } from '../../../pip/services/pip-access.js';
import { readableResults, type ReadableResult } from '../readable-results.js';
import {
  NOT_AVAILABLE,
  NOT_SET,
  average,
  countOf,
  dayWords,
  numberColumn,
  round,
  scoreColumn,
  textColumn,
  type ReportContext,
  type ReportLoader,
} from '../report-kit.js';

const NO_COMPARISON = 'No comparison';
const DAY = 86_400_000;
const shift = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
const departmentOf = ({ snapshot }: ReadableResult) => snapshot.evidenceJson.department ?? NOT_SET;
const scoresOf = (results: ReadableResult[]) =>
  results.flatMap(({ snapshot }) => (snapshot.overallScore === null ? [] : [Number(snapshot.overallScore)]));
const scoreOr = (value: number | null, otherwise: string): ReportCell => (value === null ? otherwise : round(value));

/** Released results only, of the people and cycle of the dialog. */
async function releasedResults(context: ReportContext) {
  const { department, position } = context.query;
  return (await readableResults(context)).filter(
    ({ snapshot }) =>
      snapshot.releasedAt !== null &&
      (!department || snapshot.evidenceJson.department === department) &&
      (!position || snapshot.evidenceJson.position === position),
  );
}

/** The active plans the reader sees, counted in the department the employee works in today. */
async function activePlans({ db, reader, people }: ReportContext): Promise<Map<string, number>> {
  const plans = await db.getRepository(PipPlan).find({ where: { company: reader.company, state: 'active' } });
  const counts = new Map<string, number>();
  for (const plan of plans) {
    const person = people.get(plan.employeeId);
    if (!person || accessOf(reader, plan) !== 'staff') continue;
    counts.set(person.department, (counts.get(person.department) ?? 0) + 1);
  }
  return counts;
}

function rowOf(department: string, current: ReadableResult[], prior: ReadableResult[], plans: number, period: string): ReportCell[] {
  const indicators = current.flatMap(({ snapshot }) => snapshot.evidenceJson.goals?.indicators ?? []).filter((row) => row.actualValue !== null);
  const met = indicators.filter((row) => row.isTargetMet === true).length;
  const now = average(scoresOf(current));
  const before = average(scoresOf(prior));
  return [
    department,
    period,
    current.length,
    scoreOr(before, NO_COMPARISON),
    scoreOr(now, NOT_AVAILABLE),
    now === null || before === null ? NO_COMPARISON : round(now - before),
    indicators.length,
    met,
    indicators.length === 0 ? NOT_AVAILABLE : round((met / indicators.length) * 100),
    plans,
  ];
}

/** One row per department: this period against the same number of days before it. */
export const performanceTrends: ReportLoader = async (context) => {
  const { from, to, cycleId } = context.query;
  const [results, plans] = await Promise.all([releasedResults(context), activePlans(context)]);
  const priorTo = shift(from, -1);
  const priorFrom = shift(priorTo, -Math.round((Date.parse(to) - Date.parse(from)) / DAY));
  const within = (first: string, last: string) => results.filter(({ cycle }) => cycle.evaluationEnd >= first && cycle.evaluationEnd <= last);
  const current = within(from, to).filter(({ cycle }) => !cycleId || cycle.cycleId === cycleId);
  const prior = within(priorFrom, priorTo);
  const period = `${dayWords(from)} to ${dayWords(to)}`;
  const departments = [...new Set(current.map(departmentOf))].sort((a, b) => a.localeCompare(b));
  const overall = average(scoresOf(current));

  return {
    columns: [
      textColumn('Department'), textColumn('Period'), numberColumn('Released evaluations'), scoreColumn('Prior-period avg / 5'),
      scoreColumn('Current avg / 5'), numberColumn('Rating change (points)'), numberColumn('Verified indicators'),
      numberColumn('Targets met'), numberColumn('KPI target-met %'), numberColumn('Active PIPs'),
    ],
    records: departments.map((department) => ({
      employeeId: null,
      employeeName: department,
      department,
      position: null,
      date: to,
      match: {},
      cells: rowOf(
        department,
        current.filter((row) => departmentOf(row) === department),
        prior.filter((row) => departmentOf(row) === department),
        plans.get(department) ?? 0,
        period,
      ),
    })),
    summarize: () =>
      `${countOf(current.length, 'released evaluation')} · Weighted current average: ${overall === null ? NOT_AVAILABLE : `${overall.toFixed(2)} / 5`}`,
    isSelected: true,
  };
};
