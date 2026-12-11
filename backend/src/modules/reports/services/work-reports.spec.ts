import { describe, expect, it } from 'vitest';
import { AuditEvent } from '../../../common/entities/audit-event.entity.js';
import { KpiIndicator } from '../../kpi-goals/entities/kpi-indicator.entity.js';
import { AccomplishmentActual } from '../../review-cycles/entities/accomplishment-actual.entity.js';
import { AccomplishmentVersion } from '../../review-cycles/entities/accomplishment-version.entity.js';
import { Accomplishment } from '../../review-cycles/entities/accomplishment.entity.js';
import { Assignment } from '../../review-cycles/entities/assignment.entity.js';
import { CycleStage } from '../../review-cycles/entities/cycle-stage.entity.js';
import { BOSS, EVE, FAY, Q4, at, guid, reportOf, rowsOf, world } from '../testing/report-world-spec.js';

const [DELIVERY, DEFECTS] = [guid(301), guid(302)];
const record = (accomplishmentId: string, participantId: string, employeeId: string, status: string, extra: object = {}) => ({
  accomplishmentId, participantId, cycleId: Q4, employeeId, status, remarks: null, submittedAt: null, verifiedAt: null, verifiedBy: null, returnReason: null, ...extra,
});
const actual = (accomplishmentId: string, indicatorId: string, actualValue: number, remarks: string | null = null) => ({
  actualId: `${accomplishmentId}-${indicatorId}`, accomplishmentId, indicatorId, actualValue, remarks,
});

function withReports(records: object[], actuals: object[]) {
  const tables = world();
  tables.get(KpiIndicator)!.rows.push(
    { indicatorId: DELIVERY, versionId: 'kpi-1', name: 'On-time delivery', unit: 'Percentage', target: 90, direction: 'higher_is_better', sortOrder: 0 },
    { indicatorId: DEFECTS, versionId: 'kpi-1', name: 'Defects', unit: 'Count', target: 2, direction: 'lower_is_better', sortOrder: 1 },
  );
  tables.get(Accomplishment)!.rows.push(...(records as never[]));
  tables.get(AccomplishmentActual)!.rows.push(...(actuals as never[]));
  return tables;
}

describe('Goal Progress and Overdue', () => {
  const tables = () =>
    withReports(
      [record('r-eve', 'p-eve-q4', EVE, 'draft'), record('r-fay', 'p-fay-q4', FAY, 'submitted', { submittedAt: at('2026-12-01') })],
      [actual('r-eve', DELIVERY, 45), actual('r-fay', DELIVERY, 99), actual('r-fay', DEFECTS, 1)],
    );

  it('lists every indicator, with values only once they are submitted', async () => {
    const report = await reportOf('hr', 'goal-progress', {}, tables());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({ 'Employee name': 'Eve Cruz', Goal: 'On-time delivery', Actual: 'Not reported', 'Progress %': 'Not reported', Deadline: '2026-12-05', 'Days overdue': 5, Verification: 'Draft' }),
      expect.objectContaining({ 'Employee name': 'Eve Cruz', Goal: 'Defects', Actual: 'Not reported', 'Days overdue': 5 }),
      expect.objectContaining({ 'Employee name': 'Fay Cruz', Goal: 'On-time delivery', Actual: 99, 'Progress %': 110, 'Days overdue': 0, Verification: 'Submitted' }),
      expect.objectContaining({ 'Employee name': 'Fay Cruz', Goal: 'Defects', Actual: 1, 'Progress %': 200 }),
    ]);
    expect(report.summary).toBe('4 goals · Average progress: 155.00% · Overdue goals: 2');
  });

  it('filters by goal status and verification', async () => {
    expect(rowsOf(await reportOf('boss', 'goal-progress', { goalStatus: 'overdue' }, tables()))).toHaveLength(2);
    expect(rowsOf(await reportOf('boss', 'goal-progress', { verification: 'submitted' }, tables()))).toHaveLength(2);
  });
});

describe('Accomplishment Verification', () => {
  function tables() {
    const data = withReports(
      [
        record('r-eve', 'p-eve-q4', EVE, 'verified', { submittedAt: at('2026-12-01'), verifiedAt: at('2026-12-02'), verifiedBy: BOSS }),
        record('r-fay', 'p-fay-q4', FAY, 'returned', { submittedAt: at('2026-11-30'), returnReason: 'Wrong count' }),
      ],
      [actual('r-eve', DELIVERY, 95, 'Done early'), actual('r-fay', DELIVERY, 77, 'private draft')],
    );
    data.get(AccomplishmentVersion)!.rows.push({
      versionId: 'v1', accomplishmentId: 'r-fay', version: 1, actualsJson: { actuals: [{ indicator_id: DELIVERY, actual_value: 50, remarks: 'old note' }] },
    });
    data.get(AuditEvent)!.rows.push({ eventId: 'e1', entityType: 'accomplishment', entityId: 'r-fay', action: 'returned', actorId: BOSS, occurredAt: at('2026-12-01') });
    return data;
  }

  it('writes the decision, its time, and the submitted values only', async () => {
    const report = await reportOf('hr', 'accomplishment-verification', {}, tables());
    const [eve, fay] = rowsOf(report).filter((row) => row.Goal === 'On-time delivery');

    expect(eve).toMatchObject({
      Actual: 95, 'Employee note': 'Done early', 'Submitted at': '2026-12-01', Verification: 'Verified', Manager: 'Ben Cruz',
      'Decision at': '2026-12-02', 'Turnaround hours': 24, 'Return / decision note': '',
    });
    expect(fay).toMatchObject({ Actual: 50, 'Employee note': 'old note', Verification: 'Returned', Manager: 'Ben Cruz', 'Turnaround hours': 24, 'Return / decision note': 'Wrong count' });
    expect(JSON.stringify(report)).not.toContain('private draft');
    expect(report.summary).toBe('4 goals · Average completed turnaround: 24.00 hours');
  });

  it('shows a waiting report as pending with the manager who has it', async () => {
    const data = withReports([record('r-eve', 'p-eve-q4', EVE, 'submitted', { submittedAt: at('2026-12-01') })], []);

    expect(rowsOf(await reportOf('boss', 'accomplishment-verification', {}, data))[0]).toMatchObject({
      Manager: 'Ben Cruz', 'Decision at': 'Pending', 'Turnaround hours': 'Pending',
    });
  });

  it('leaves out a report that was never submitted', async () => {
    const data = withReports([record('r-eve', 'p-eve-q4', EVE, 'draft')], []);
    expect((await reportOf('hr', 'accomplishment-verification', {}, data)).rows).toEqual([]);
  });
});

describe('Review Cycle Completion', () => {
  function tables() {
    const data = world();
    data.get(CycleStage)!.rows.push(
      { stageId: 's-self', cycleId: Q4, perspective: 'self', sortOrder: 1, deadline: at('2026-12-01') },
      { stageId: 's-manager', cycleId: Q4, perspective: 'manager', sortOrder: 2, deadline: at('2026-12-18') },
      { stageId: 's-peer', cycleId: Q4, perspective: 'peer', sortOrder: 3, deadline: at('2026-12-20') },
    );
    const work = (assignmentId: string, participantId: string, stageId: string, evaluatorId: string, state: string) => ({
      assignmentId, cycleId: Q4, participantId, stageId, evaluatorId, state, deadline: null,
    });
    data.get(Assignment)!.rows.push(
      work('w1', 'p-eve-q4', 's-self', EVE, 'submitted'),
      work('w2', 'p-eve-q4', 's-manager', BOSS, 'in_progress'),
      work('w3', 'p-eve-q4', 's-peer', FAY, 'not_started'),
      work('w4', 'p-eve-q4', 's-peer', BOSS, 'not_started'),
      work('w5', 'p-fay-q4', 's-self', FAY, 'not_started'),
    );
    return data;
  }

  it('writes the current stage, its answers, and how late it is', async () => {
    const report = await reportOf('hr', 'cycle-completion', {}, tables());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({
        'Employee name': 'Eve Cruz', 'Current stage': 'Manager', 'Required responses': 4, 'Submitted responses': 1,
        Finalized: 'No', 'Stage deadline': '2026-12-18', 'Days overdue': 0, 'Responsible evaluator': 'Ben Cruz',
      }),
      expect.objectContaining({ 'Employee name': 'Fay Cruz', 'Current stage': 'Self', 'Days overdue': 9, 'Responsible evaluator': 'Fay Cruz' }),
    ]);
    expect(report.summary).toBe('2 evaluations · 1 submitted response · Finalized: 0');
  });

  it('names no reviewer of an anonymous stage', async () => {
    const data = tables();
    data.get(Assignment)!.rows.find((row) => row.assignmentId === 'w2')!.state = 'submitted';

    const report = await reportOf('hr', 'cycle-completion', { employeeId: EVE }, data);

    expect(rowsOf(report)[0]).toMatchObject({ 'Current stage': 'Peer', 'Responsible evaluator': '2 reviewers' });
  });

  it('filters by work status', async () => {
    expect(rowsOf(await reportOf('boss', 'cycle-completion', { workStatus: 'overdue' }, tables()))).toHaveLength(1);
  });
});
