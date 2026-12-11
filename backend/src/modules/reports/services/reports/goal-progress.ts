import { dayOf } from '../../../review-cycles/services/cycle-facts.js';
import { accomplishmentFacts, isSubmitted } from '../accomplishment-facts.js';
import {
  NOT_AVAILABLE,
  NOT_SET,
  achievementPercent,
  average,
  choiceWord,
  countOf,
  dateColumn,
  daysPast,
  numberColumn,
  numbersIn,
  nameColumn,
  textColumn,
  type ReportLoader,
} from '../report-kit.js';

const PROGRESS = 8;
const DAYS_OVERDUE = 10;
const NOT_REPORTED = 'Not reported';

/** One row per KPI indicator of each report: how far it is, and whether its report is late. */
export const goalProgress: ReportLoader = async (context) => {
  const { asOf } = context.query;
  const facts = await accomplishmentFacts(context);

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Cycle'), textColumn('Goal'),
      numberColumn('Target'), numberColumn('Actual'), textColumn('Unit'), numberColumn('Progress %'), dateColumn('Deadline'),
      numberColumn('Days overdue'), textColumn('Verification'),
    ],
    records: facts.flatMap(({ record, cycle, indicators, actuals }) => {
      const person = context.people.get(record.employeeId)!;
      const employeeName = `${person.firstName} ${person.lastName}`;
      const deadline = cycle.accomplishmentDeadline ? dayOf(cycle.accomplishmentDeadline) : null;
      const isWaiting = record.status === 'draft' || record.status === 'returned';
      const daysOverdue = isWaiting && deadline && deadline < asOf ? daysPast(deadline, asOf) : 0;
      const open = daysOverdue > 0 ? 'overdue' : 'on_track';
      const isReadable = isSubmitted(record.status) || record.employeeId === context.reader.actorId;

      return indicators.map((indicator) => {
        const actual = isReadable ? (actuals.get(indicator.indicatorId)?.actualValue ?? null) : null;
        const target = indicator.target === null ? null : Number(indicator.target);
        return {
          employeeId: record.employeeId,
          employeeName,
          department: person.department,
          position: person.position,
          date: deadline ?? cycle.evaluationEnd,
          match: { goalStatus: record.status === 'verified' ? 'completed' : open, verification: record.status },
          cells: [
            person.employeeCode ?? NOT_SET,
            employeeName,
            person.department,
            cycle.name,
            indicator.name,
            target ?? NOT_AVAILABLE,
            actual === null ? NOT_REPORTED : Number(actual),
            indicator.unit ?? NOT_SET,
            actual === null ? NOT_REPORTED : achievementPercent(indicator.direction, target, Number(actual)),
            deadline ?? NOT_SET,
            daysOverdue,
            choiceWord('verification', record.status),
          ],
        };
      });
    }),
    summarize: (records) => {
      const progress = average(numbersIn(records, PROGRESS));
      const overdue = records.filter((row) => Number(row.cells[DAYS_OVERDUE]) > 0).length;
      return `${countOf(records.length, 'goal')} · Average progress: ${progress === null ? NOT_AVAILABLE : `${progress.toFixed(2)}%`} · Overdue goals: ${overdue}`;
    },
  };
};
