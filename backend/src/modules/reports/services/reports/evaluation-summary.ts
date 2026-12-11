import {
  NOT_AVAILABLE,
  NOT_SET,
  average,
  countOf,
  nameColumn,
  numbersIn,
  scoreCell,
  scoreColumn,
  numberColumn,
  textColumn,
  type ReportLoader,
} from '../report-kit.js';
import { readableResults } from '../readable-results.js';

const OVERALL = 7;

/**
 * The words of a final rating on 1 to 5. The design names these four bands; their limits are a
 * policy that HR may change here.
 */
export function ratingBand(rating: number): string {
  if (rating >= 4.5) return 'Outstanding';
  if (rating >= 4.2) return 'Exceeds Expectations';
  return rating >= 3.5 ? 'Meets Expectations' : 'Needs Improvement';
}

/** The KPI component score of 5, written as the design writes it: a percentage. */
const percentOfFive = (score: number | null) => (score === null ? NOT_AVAILABLE : `${((Number(score) / 5) * 100).toFixed(1)}%`);

export const evaluationSummary: ReportLoader = async (context) => ({
  columns: [
    textColumn('Code'),
    nameColumn(),
    textColumn('Department'),
    textColumn('Position'),
    textColumn('Review cycle'),
    numberColumn('KPI score'),
    scoreColumn('Behavioral'),
    { ...scoreColumn('Final rating'), isStrong: true },
    textColumn('Rating band'),
    textColumn('Finalization'),
    textColumn('Release status'),
  ],
  records: (await readableResults(context)).map(({ snapshot, cycle, employeeId }) => {
    const { employeeName, department, position } = snapshot.evidenceJson;
    const isReleased = snapshot.releasedAt !== null;
    const overall = snapshot.overallScore === null ? null : Number(snapshot.overallScore);
    return {
      employeeId,
      employeeName,
      department,
      position,
      date: cycle.evaluationEnd,
      match: { cycleId: cycle.cycleId, releaseStatus: isReleased ? 'released' : 'not_released' },
      cells: [
        context.people.get(employeeId)?.employeeCode ?? NOT_SET,
        employeeName,
        department ?? NOT_SET,
        position ?? NOT_SET,
        cycle.name,
        percentOfFive(snapshot.goalsComponentScore),
        scoreCell(snapshot.behavioralComponentScore),
        scoreCell(overall),
        overall === null ? NOT_AVAILABLE : ratingBand(overall),
        'Finalized',
        isReleased ? 'Released' : 'Pending Release',
      ],
    };
  }),
  summarize: (records) => {
    const overall = average(numbersIn(records, OVERALL));
    return `${countOf(records.length, 'evaluation')} · Average overall: ${overall === null ? NOT_AVAILABLE : `${overall.toFixed(2)} / 5`}`;
  },
});
