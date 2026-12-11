import type { ReportCell } from '@pms/shared-types';
import { KpiIndicator } from '../../../kpi-goals/entities/kpi-indicator.entity.js';
import { readableResults } from '../readable-results.js';
import {
  NOT_AVAILABLE,
  NOT_SET,
  achievementPercent,
  choiceWord,
  countOf,
  findIn,
  numberColumn,
  round,
  scoreCell,
  scoreColumn,
  nameColumn,
  textColumn,
  type ReportLoader,
} from '../report-kit.js';

const cellOf = (value: number | null): ReportCell => value ?? NOT_AVAILABLE;

/** One row per frozen indicator of a finalized result: what the finalization stored, never recomputed. */
export const kpiAchievement: ReportLoader = async (context) => {
  const results = await readableResults(context);
  const ids = results.flatMap(({ snapshot }) => snapshot.evidenceJson.goals?.indicators.map((row) => row.indicatorId) ?? []);
  const frozen = await findIn(context.db, KpiIndicator, 'indicatorId', ids);
  const scored = new Set(frozen.filter((row) => row.useForScoring).map((row) => row.indicatorId));

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Cycle'), textColumn('Indicator'),
      textColumn('Direction'), numberColumn('Target'), numberColumn('Verified actual'), textColumn('Unit'), numberColumn('Achievement %'),
      numberColumn('Weight %'), textColumn('Scoring basis'), scoreColumn('Indicator score / 5'), scoreColumn('Weighted contribution'),
    ],
    records: results.flatMap(({ snapshot, cycle, employeeId }) => {
      const { employeeName, department, position, goals } = snapshot.evidenceJson;
      return (goals?.indicators ?? []).map((indicator) => {
        const { target, actualValue, score, weight, direction } = indicator;
        const scoringBasis = scored.has(indicator.indicatorId) ? 'scale' : 'target';
        return {
          employeeId,
          employeeName,
          department,
          position,
          date: cycle.evaluationEnd,
          match: { cycleId: cycle.cycleId, direction, scoringBasis },
          cells: [
            context.people.get(employeeId)?.employeeCode ?? NOT_SET,
            employeeName,
            department ?? NOT_SET,
            cycle.name,
            indicator.name,
            choiceWord('direction', direction),
            cellOf(target),
            cellOf(actualValue),
            indicator.unit ?? NOT_SET,
            actualValue === null ? NOT_AVAILABLE : achievementPercent(direction, target, actualValue),
            round(weight),
            choiceWord('scoringBasis', scoringBasis),
            scoreCell(score),
            score === null ? NOT_AVAILABLE : round((score * weight) / 100),
          ],
        };
      });
    }),
    summarize: (records) =>
      `${countOf(records.length, 'indicator result')} · Weighted contributions are parts of one evaluation, not a total across employees`,
  };
};
