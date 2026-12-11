import { describe, expect, it } from 'vitest';
import { JournalEntry } from '../../202-files/entities/journal-entry.entity.js';
import { NteNotice } from '../../202-files/entities/nte-notice.entity.js';
import { KpiIndicator } from '../../kpi-goals/entities/kpi-indicator.entity.js';
import { PipPlan } from '../../pip/entities/pip-plan.entity.js';
import { PipSource } from '../../pip/entities/pip-source.entity.js';
import { PipWeekAssessment } from '../../pip/entities/pip-week-assessment.entity.js';
import { PipWeekUpdate } from '../../pip/entities/pip-week-update.entity.js';
import { PipWeek } from '../../pip/entities/pip-week.entity.js';
import { BOSS, EVE, FAY, HR, Q3, at, guid, reportOf, rowsOf, world } from '../testing/report-world-spec.js';

const DELIVERY = guid(301);
const [PLAN_EVE, PLAN_FAY, PLAN_HR] = ['11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', '33333333-0000-0000-0000-000000000003'];

function plans() {
  const tables = world();
  const plan = (planId: string, employeeId: string, state: string, origin: string) => ({
    planId, employeeId, company: 'Acme', state, origin, completionNote: null, cancelReason: null, createdAt: at('2026-11-01'),
  });
  tables.get(PipPlan)!.rows.push(
    plan(PLAN_EVE, EVE, 'active', 'manual'), plan(PLAN_FAY, FAY, 'awaiting_planning', 'automatic'), plan(PLAN_HR, HR, 'active', 'manual'),
  );
  tables.get(PipSource)!.rows.push({ sourceId: 's-fay', planId: PLAN_FAY, cycleId: Q3, indicatorId: DELIVERY, exclusionReason: null });
  tables.get(KpiIndicator)!.rows.push({ indicatorId: DELIVERY, name: 'On-time delivery' });
  const week = (weekId: string, startDate: string, endDate: string) => ({
    weekId, planId: PLAN_EVE, sourceId: null, focus: 'Delivery', goalDescription: null, targetValue: 90, unit: '%', startDate, endDate, status: 'active',
  });
  tables.get(PipWeek)!.rows.push(week('w2', '2026-12-07', '2026-12-13'), week('w1', '2026-11-30', '2026-12-06'), week('w3', '2026-12-14', '2026-12-20'));
  tables.get(PipWeekUpdate)!.rows.push(
    { updateId: 'u1', weekId: 'w1', status: 'submitted', progressActual: 80 },
    { updateId: 'u2', weekId: 'w2', status: 'submitted', progressActual: 92 },
    { updateId: 'u3', weekId: 'w3', status: 'draft', progressActual: 11 },
  );
  tables.get(PipWeekAssessment)!.rows.push({ assessmentId: 'x1', weekId: 'w1', outcome: 'met', verifiedActual: 91 });
  return tables;
}

describe('Performance Improvement Plan', () => {
  it('writes one row per week, and one for a plan still to be planned', async () => {
    const report = await reportOf('hr', 'improvement-plans', {}, plans());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({ 'Plan ID': 'PIP-11111111', Origin: 'Manual enrollment', 'Source cycle': 'Manual enrollment', Week: 1, Actual: 91, Assessment: 'Met' }),
      expect.objectContaining({ 'Plan ID': 'PIP-11111111', Week: 2, 'Indicator / goal': 'Delivery', Target: 90, Actual: 92, Assessment: 'Submitted' }),
      expect.objectContaining({ Week: 3, Actual: 'Pending', Assessment: 'Pending' }),
      expect.objectContaining({
        'Plan ID': 'PIP-22222222', Origin: 'Automatic referral', 'Source cycle': 'Q3 Review', 'Plan status': 'Awaiting Planning', 'Indicator / goal': 'Planning pending',
      }),
    ]);
    // HR never reads their own plan as staff.
    expect(JSON.stringify(report)).not.toContain('PIP-33333333');
    expect(report.summary).toBe('2 distinct plans · 3 weekly sections');
  });

  it('filters by status and origin', async () => {
    expect(rowsOf(await reportOf('boss', 'improvement-plans', { pipStatus: 'awaiting_planning' }, plans()))).toHaveLength(1);
    expect(rowsOf(await reportOf('boss', 'improvement-plans', { origin: 'manual' }, plans()))).toHaveLength(3);
  });
});

function notices() {
  const tables = world();
  const notice = (noticeId: string, employeeId: string, status: string, extra: object = {}) => ({
    noticeId, employeeId, company: 'Acme', category: 'Performance', subject: `Subject ${noticeId}`, body: 'SECRET BODY', explanationText: 'SECRET ANSWER',
    explanationDeadline: '2026-12-01', status, issuedAt: status === 'draft' ? null : at('2026-11-24'), createdAt: at('2026-11-20'),
    explanationSubmittedAt: null, closedAt: null, earlyCloseReason: null, cancelReason: null, ...extra,
  });
  tables.get(NteNotice)!.rows.push(
    notice('aaaaaaaa-1', EVE, 'issued'),
    notice('bbbbbbbb-2', FAY, 'draft'),
    notice('cccccccc-3', EVE, 'cancelled', { cancelReason: 'Sent in error', category: 'Attendance' }),
    notice('dddddddd-4', HR, 'draft'),
    notice('eeeeeeee-5', FAY, 'closed', { closedAt: at('2026-12-02'), earlyCloseReason: 'Explained in person' }),
  );
  return tables;
}

describe('Notice to Explain Register', () => {
  it('gives HR the register without bodies or explanations', async () => {
    const report = await reportOf('hr', 'notices-to-explain', {}, notices());

    expect(rowsOf(report).map((row) => row['NTE reference'])).toEqual(['NTE-AAAAAAAA', 'NTE-CCCCCCCC', 'NTE-BBBBBBBB', 'NTE-EEEEEEEE']);
    expect(rowsOf(report)[0]).toMatchObject({ Status: 'Issued', 'Issued date': '2026-11-24', 'Days overdue': 9, Disposition: 'Awaiting explanation', 'Closed date': 'Open' });
    expect(rowsOf(report)[1]).toMatchObject({ Status: 'Cancelled', 'Days overdue': 0, Disposition: 'Sent in error' });
    expect(rowsOf(report)[3]).toMatchObject({ 'Closed date': '2026-12-02', Disposition: 'Explained in person' });
    expect(JSON.stringify(report)).not.toContain('SECRET');
    expect(report.summary).toBe('4 notices · Active: 1 · Overdue awaiting response: 1');
  });

  it('never gives a manager a draft or a cancelled notice', async () => {
    const report = await reportOf('boss', 'notices-to-explain', {}, notices());
    expect(rowsOf(report).map((row) => row.Status)).toEqual(['Issued', 'Closed']);
  });

  it('filters by category', async () => {
    expect(rowsOf(await reportOf('hr', 'notices-to-explain', { category: 'Attendance' }, notices()))).toHaveLength(1);
  });
});

function journals() {
  const tables = world();
  const entry = (entryId: string, employeeId: string, authorId: string, entryType: string) => ({
    entryId, employeeId, authorId, company: 'Acme', entryDate: '2026-11-25', entryType, title: `Title ${entryId}`, description: `Note ${entryId}`, cycleId: Q3,
  });
  tables.get(JournalEntry)!.rows.push(entry('j1', EVE, HR, 'Achievement'), entry('j2', HR, BOSS, 'Achievement'), entry('j3', FAY, BOSS, 'Coaching / Feedback'));
  return tables;
}

describe('Employee Journal and Coaching', () => {
  it('lists entries with their author and cycle, never the reader their own', async () => {
    const report = await reportOf('hr', 'journal-coaching', {}, journals());

    expect(rowsOf(report)).toEqual([
      expect.objectContaining({ 'Employee name': 'Eve Cruz', 'Entry type': 'Achievement', 'Observation / coaching note': 'Note j1', Author: 'Hana Cruz', 'Related cycle': 'Q3 Review' }),
      expect.objectContaining({ 'Employee name': 'Fay Cruz', Author: 'Ben Cruz' }),
    ]);
    expect(report.summary).toBe('2 journal entries');
  });

  it('filters by entry type', async () => {
    expect(rowsOf(await reportOf('boss', 'journal-coaching', { entryType: 'Coaching / Feedback' }, journals()))).toHaveLength(1);
  });
});
