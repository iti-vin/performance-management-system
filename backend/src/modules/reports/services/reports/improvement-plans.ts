import type { PipWeekResult, ReportCell } from '@pms/shared-types';
import { KpiIndicator } from '../../../kpi-goals/entities/kpi-indicator.entity.js';
import { PipPlan } from '../../../pip/entities/pip-plan.entity.js';
import { PipSource } from '../../../pip/entities/pip-source.entity.js';
import { PipWeekAssessment } from '../../../pip/entities/pip-week-assessment.entity.js';
import { PipWeekUpdate } from '../../../pip/entities/pip-week-update.entity.js';
import { PipWeek } from '../../../pip/entities/pip-week.entity.js';
import { accessOf } from '../../../pip/services/pip-access.js';
import { Cycle } from '../../../review-cycles/entities/cycle.entity.js';
import { dayOf } from '../../../review-cycles/services/cycle-facts.js';
import {
  NOT_SET,
  choiceWord,
  countOf,
  dateColumn,
  findIn,
  numberColumn,
  shortId,
  nameColumn,
  textColumn,
  type ReportContext,
  type ReportLoader,
  type ReportRecord,
} from '../report-kit.js';

const WEEK = 8;
const PENDING = 'Pending';
const OUTCOME_WORDS: Record<PipWeekResult, string> = { met: 'Met', not_met: 'Not Met', missed: 'Missed Update' };

/** The plans the reader handles as staff, with all their rows in one read of each table. */
async function planFacts({ db, reader, people }: ReportContext) {
  const found = await db.getRepository(PipPlan).find({ where: { company: reader.company } });
  const plans = found.filter((plan) => people.has(plan.employeeId) && accessOf(reader, plan) === 'staff');
  const ids = plans.map((plan) => plan.planId);
  const [sources, weeks] = await Promise.all([findIn(db, PipSource, 'planId', ids), findIn(db, PipWeek, 'planId', ids)]);
  const weekIds = weeks.map((week) => week.weekId);
  const [updates, assessments, cycles, indicators] = await Promise.all([
    findIn(db, PipWeekUpdate, 'weekId', weekIds),
    findIn(db, PipWeekAssessment, 'weekId', weekIds),
    findIn(db, Cycle, 'cycleId', sources.map((row) => row.cycleId), { company: reader.company }),
    findIn(db, KpiIndicator, 'indicatorId', sources.map((row) => row.indicatorId)),
  ]);
  return {
    plans,
    sources,
    weeks,
    updates: new Map(updates.map((row) => [row.weekId, row])),
    assessments: new Map(assessments.map((row) => [row.weekId, row])),
    cycleNames: new Map(cycles.map((row) => [row.cycleId, row.name])),
    indicatorNames: new Map(indicators.map((row) => [row.indicatorId, row.name])),
  };
}

/** The assessed value of a week, else the value of a submitted update. A draft update is private. */
function outcomeOf(week: PipWeek, facts: Awaited<ReturnType<typeof planFacts>>): { actual: ReportCell; assessment: string } {
  const assessment = facts.assessments.get(week.weekId);
  const update = facts.updates.get(week.weekId);
  const sent = update?.status === 'submitted' ? update : undefined;
  const actual = assessment?.verifiedActual ?? sent?.progressActual ?? null;
  const waiting = sent ? 'Submitted' : PENDING;
  return {
    actual: actual === null ? PENDING : Number(actual),
    assessment: assessment ? OUTCOME_WORDS[assessment.outcome] : waiting,
  };
}

/** One row per week; a plan with no week yet appears once, to be planned. */
export const improvementPlans: ReportLoader = async (context) => {
  const facts = await planFacts(context);

  const records = facts.plans.flatMap((plan): ReportRecord[] => {
    const person = context.people.get(plan.employeeId)!;
    const employeeName = `${person.firstName} ${person.lastName}`;
    const sources = facts.sources.filter((row) => row.planId === plan.planId);
    const cycleNames = [...new Set(sources.flatMap((row) => facts.cycleNames.get(row.cycleId) ?? []))];
    const closure = plan.completionNote ?? plan.cancelReason ?? '';
    const base = {
      employeeId: plan.employeeId,
      employeeName,
      department: person.department,
      position: person.position,
      match: { pipStatus: plan.state, origin: plan.origin },
      group: plan.planId,
    };
    const lead: ReportCell[] = [
      person.employeeCode ?? NOT_SET,
      employeeName,
      person.department,
      shortId('PIP', plan.planId),
      choiceWord('origin', plan.origin),
      cycleNames.join(', ') || 'Manual enrollment',
      choiceWord('pipStatus', plan.state),
    ];
    const weeks = facts.weeks.filter((week) => week.planId === plan.planId).sort((a, b) => a.startDate.localeCompare(b.startDate));
    if (weeks.length === 0) {
      return [{ ...base, date: dayOf(plan.createdAt), cells: [...lead, 'Planning pending', '', '', '', '', '', '', '', closure] }];
    }

    return weeks.map((week, index) => {
      const source = sources.find((row) => row.sourceId === week.sourceId);
      const { actual, assessment } = outcomeOf(week, facts);
      return {
        ...base,
        date: week.endDate,
        cells: [
          ...lead,
          week.focus ?? week.goalDescription ?? facts.indicatorNames.get(source?.indicatorId ?? '') ?? NOT_SET,
          index + 1,
          week.startDate,
          week.endDate,
          week.targetValue === null ? NOT_SET : Number(week.targetValue),
          actual,
          week.unit ?? NOT_SET,
          assessment,
          source?.exclusionReason ?? closure,
        ],
      };
    });
  });

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Plan ID'), textColumn('Origin'),
      textColumn('Source cycle'), textColumn('Plan status'), textColumn('Indicator / goal'), numberColumn('Week'), dateColumn('Start'),
      dateColumn('End'), numberColumn('Target'), numberColumn('Actual'), textColumn('Unit'), textColumn('Assessment'),
      textColumn('Exclusion / closure'),
    ],
    records,
    summarize: (rows) => {
      const plans = new Set(rows.map((row) => row.group)).size;
      const weekly = rows.filter((row) => typeof row.cells[WEEK] === 'number').length;
      return `${countOf(plans, 'distinct plan')} · ${countOf(weekly, 'weekly section')}`;
    },
  };
};
