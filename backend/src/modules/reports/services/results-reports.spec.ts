import { describe, expect, it } from 'vitest';
import { KpiIndicator } from '../../kpi-goals/entities/kpi-indicator.entity.js';
import { PipPlan } from '../../pip/entities/pip-plan.entity.js';
import { Assignment } from '../../review-cycles/entities/assignment.entity.js';
import { CycleParticipant } from '../../review-cycles/entities/cycle-participant.entity.js';
import { CycleStage } from '../../review-cycles/entities/cycle-stage.entity.js';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { EvaluationSnapshot } from '../../review-cycles/entities/evaluation-snapshot.entity.js';
import { BOSS, EVE, Q3, at, evidence, guid, participant, reportOf, rowsOf, snapshot, world } from '../testing/report-world-spec.js';

const [DELIVERY, DEFECTS, Q2] = [guid(301), guid(302), guid(110)];
const indicator = (indicatorId: string, name: string, target: number, actualValue: number, extra: object) => ({
  indicatorId, name, unit: 'Percentage', target, direction: 'higher_is_better', weight: 50, actualValue, score: 5, isTargetMet: true, remarks: null, ...extra,
});
const goals = {
  templateName: 'Engineering KPI',
  templateVersion: 1,
  indicators: [
    indicator(DELIVERY, 'On-time delivery', 90, 98, { weight: 60 }),
    indicator(DEFECTS, 'Defects', 2, 0, { direction: 'lower_is_better', weight: 40, score: 4, isTargetMet: false, unit: 'Count' }),
  ],
};
const behavioral = {
  templateName: 'Core',
  templateVersion: 1,
  questions: [{ questionId: 'q1', sectionTitle: 'Team', prompt: 'Teamwork', ratings: [{ perspective: 'manager', rating: 4 }] }],
  assessments: [
    { perspective: 'manager', evaluatorName: 'Ben Cruz', submittedCount: 1, submittedAt: null, rating: 4, isWithheld: false },
    { perspective: 'peer', evaluatorName: null, submittedCount: 1, submittedAt: null, rating: null, isWithheld: true },
  ],
  feedback: [],
};

/** The released Q3 result of Eve, with goals and behavior as the finalization froze them. */
function withEvidence() {
  const tables = world();
  const results = tables.get(EvaluationSnapshot)!.rows;
  results[0] = snapshot('p-eve', Q3, evidence('Eve Cruz', 'Engineering', { goals, behavioral }), { overallScore: 4.5 });
  tables.get(KpiIndicator)!.rows.push({ indicatorId: DELIVERY, useForScoring: true }, { indicatorId: DEFECTS, useForScoring: false });
  tables.get(CycleStage)!.rows.push(
    { stageId: 'q3-manager', cycleId: Q3, perspective: 'manager', sortOrder: 1 },
    { stageId: 'q3-peer', cycleId: Q3, perspective: 'peer', sortOrder: 2 },
  );
  tables.get(Assignment)!.rows.push(
    { assignmentId: 'a1', cycleId: Q3, participantId: 'p-eve', stageId: 'q3-manager', evaluatorId: BOSS, state: 'completed' },
    { assignmentId: 'a2', cycleId: Q3, participantId: 'p-eve', stageId: 'q3-peer', evaluatorId: BOSS, state: 'completed' },
    { assignmentId: 'a3', cycleId: Q3, participantId: 'p-eve', stageId: 'q3-peer', evaluatorId: EVE, state: 'not_started' },
  );
  return tables;
}

describe('KPI Goal Achievement', () => {
  it('lists each frozen indicator with its achievement and contribution', async () => {
    const report = await reportOf('hr', 'kpi-achievement', {}, withEvidence());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({
        'Employee name': 'Eve Cruz', Indicator: 'On-time delivery', Direction: 'Higher', Target: 90, 'Verified actual': 98, Unit: 'Percentage',
        'Achievement %': 108.89, 'Weight %': 60, 'Scoring basis': 'Scoring scale', 'Indicator score / 5': 5, 'Weighted contribution': 3,
      }),
      expect.objectContaining({ Indicator: 'Defects', Direction: 'Lower', 'Achievement %': 'Not applicable', 'Scoring basis': 'Target met or missed', 'Weighted contribution': 1.6 }),
    ]);
    expect(report.summary).toBe('2 indicator results · Weighted contributions are parts of one evaluation, not a total across employees');
  });

  it('filters by direction and scoring basis', async () => {
    expect(rowsOf(await reportOf('hr', 'kpi-achievement', { direction: 'lower_is_better' }, withEvidence()))).toHaveLength(1);
    expect(rowsOf(await reportOf('hr', 'kpi-achievement', { scoringBasis: 'scale' }, withEvidence()))).toHaveLength(1);
  });
});

describe('Behavioral Assessment', () => {
  it('writes one row per competency and stage, and withholds a thin anonymous group', async () => {
    const report = await reportOf('boss', 'behavioral-assessment', {}, withEvidence());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({ Competency: 'Teamwork', 'Evaluator stage': 'Manager', Assigned: 1, Submitted: 1, 'Average / 5': 4, Visibility: 'Released' }),
      expect.objectContaining({ Competency: 'Teamwork', 'Evaluator stage': 'Peer', Assigned: 2, Submitted: 1, 'Average / 5': 'Withheld', Visibility: 'Withheld' }),
    ]);
    expect(JSON.stringify(report)).not.toContain('Ben Cruz');
  });

  it('filters by stage and competency', async () => {
    expect(rowsOf(await reportOf('hr', 'behavioral-assessment', { stage: 'peer' }, withEvidence()))).toHaveLength(1);
    expect(rowsOf(await reportOf('hr', 'behavioral-assessment', { competency: 'Ownership' }, withEvidence()))).toEqual([]);
  });
});

describe('Performance Trends', () => {
  it('compares released results per department with the period before', async () => {
    const tables = withEvidence();
    tables.get(Cycle)!.rows.push({ cycleId: Q2, company: 'Acme', name: 'Q2 Review', state: 'completed', evaluationStart: '2026-04-01', evaluationEnd: '2026-06-30' });
    tables.get(CycleParticipant)!.rows.push(participant('p-eve-q2', Q2, EVE));
    tables.get(EvaluationSnapshot)!.rows.push(snapshot('p-eve-q2', Q2, evidence('Eve Cruz', 'Engineering'), { overallScore: 4, releasedAt: at('2026-07-05') }));
    tables.get(PipPlan)!.rows.push({ planId: 'plan-1', employeeId: EVE, company: 'Acme', state: 'active' });

    const report = await reportOf('hr', 'performance-trends', {}, tables);

    expect(rowsOf(report)).toEqual([
      {
        Department: 'Engineering', Period: 'Jul 1, 2026 to Dec 31, 2026', 'Released evaluations': 1, 'Prior-period avg / 5': 4, 'Current avg / 5': 4.5,
        'Rating change (points)': 0.5, 'Verified indicators': 2, 'Targets met': 1, 'KPI target-met %': 50, 'Active PIPs': 1,
      },
    ]);
    expect(report.summary).toBe('1 released evaluation · Weighted current average: 4.50 / 5');
  });

  it('says when there is no period before to compare with', async () => {
    expect(rowsOf(await reportOf('hr', 'performance-trends', {}, withEvidence()))[0]).toMatchObject({
      'Prior-period avg / 5': 'No comparison', 'Rating change (points)': 'No comparison',
    });
  });
});
