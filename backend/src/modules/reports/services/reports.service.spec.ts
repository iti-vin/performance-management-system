import { ForbiddenException } from '@nestjs/common';
import { reportOptionsSchema } from '@pms/shared-types';
import { describe, expect, it } from 'vitest';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { CycleResultVisibility } from '../../review-cycles/entities/cycle-result-visibility.entity.js';
import { EvaluationSnapshot } from '../../review-cycles/entities/evaluation-snapshot.entity.js';
import { ratingBand } from './reports/evaluation-summary.js';
import { EVE, FAY, PERIOD, Q3, evidence, reportOf, rowsOf, serviceOf, snapshot, world } from '../testing/report-world-spec.js';

const names = (report: Awaited<ReturnType<typeof reportOf>>) => rowsOf(report).map((row) => row['Employee name']);

describe('ReportsService: who may read', () => {
  it('refuses an employee account', async () => {
    const service = await serviceOf();
    await expect(service.table('eve', 'evaluation-summary', PERIOD)).rejects.toThrow(ForbiddenException);
    await expect(service.options('eve')).rejects.toThrow(ForbiddenException);
  });

  it('limits the choices of a manager to the team', async () => {
    const options = reportOptionsSchema.parse(await (await serviceOf()).options('boss'));
    expect(options.isHr).toBe(false);
    expect(options.employees.map((employee) => employee.name)).toEqual(['Eve Cruz', 'Fay Cruz']);
    expect(options.departments).toEqual(['Design', 'Engineering']);
    expect(options.positions).toEqual(['Designer', 'Engineer']);
  });

  it('gives HR the whole company and no other company', async () => {
    const options = reportOptionsSchema.parse(await (await serviceOf()).options('hr'));
    expect(options.employees.map((employee) => employee.name)).toEqual(['Ben Cruz', 'Eve Cruz', 'Fay Cruz', 'Hana Cruz']);
    expect(options.cycles.map((cycle) => cycle.name)).toEqual(['Q3 Review', 'Q4 Review']);
  });
});

describe('ReportsService: the cycle choices', () => {
  it('gives a manager only the cycles that the team takes part in', async () => {
    const tables = world();
    tables.get(Cycle)!.rows.push({ cycleId: 'other-team', company: 'Acme', name: 'Sales Review', state: 'active', evaluationStart: '2026-01-01', evaluationEnd: '2026-03-31' });

    const boss = await (await serviceOf(tables)).options('boss');
    const hr = await (await serviceOf(tables)).options('hr');

    expect(boss.cycles.map((cycle) => cycle.name)).toEqual(['Q3 Review', 'Q4 Review']);
    expect(hr.cycles.map((cycle) => cycle.name)).toContain('Sales Review');
  });
});

describe('ReportsService: Performance Evaluation Summary', () => {
  it('shows HR every finalized result but their own unreleased one', async () => {
    const report = await reportOf('hr', 'evaluation-summary');

    expect(report.company).toBe('Acme');
    expect(names(report)).toEqual(['Eve Cruz', 'Fay Cruz']);
    expect(rowsOf(report)[0]).toEqual({
      Code: 'EMP-Eve', 'Employee name': 'Eve Cruz', Department: 'Engineering', Position: 'Engineer', 'Review cycle': 'Q3 Review',
      'KPI score': '80.0%', Behavioral: 3, 'Final rating': 4.5, 'Rating band': 'Outstanding', Finalization: 'Finalized', 'Release status': 'Released',
    });
    expect(rowsOf(report)[1]).toMatchObject({ Behavioral: 'Not available', 'Final rating': 'Not available', 'Rating band': 'Not available', 'Release status': 'Pending Release' });
    expect(report.columns.filter((column) => column.isStrong).map((column) => column.label)).toEqual(['Employee name', 'Final rating']);
    expect(report.summary).toBe('2 evaluations · Average overall: 4.50 / 5');
  });

  it('shows a manager the released results of the team only', async () => {
    expect(names(await reportOf('boss', 'evaluation-summary'))).toEqual(['Eve Cruz']);
  });

  it('keeps a released result from a manager when the cycle says so', async () => {
    const tables = world();
    tables.get(CycleResultVisibility)!.rows.push({ cycleId: Q3, employeeVisible: true, managerVisible: false, earlierAnswersVisible: false });
    expect(names(await reportOf('boss', 'evaluation-summary', {}, tables))).toEqual([]);
  });

  it('applies the filters and says them in words', async () => {
    const report = await reportOf('hr', 'evaluation-summary', { employeeId: FAY, releaseStatus: 'not_released', cycleId: Q3 });

    expect(names(report)).toEqual(['Fay Cruz']);
    expect(report.filters).toEqual([
      { label: 'Employee', value: 'Fay Cruz' },
      { label: 'Department', value: 'All' },
      { label: 'Position', value: 'All' },
      { label: 'Review Cycle', value: 'Q3 Review' },
      { label: 'Release Status', value: 'Pending Release' },
    ]);
    expect(names(await reportOf('hr', 'evaluation-summary', { department: 'Engineering' }))).toEqual(['Eve Cruz']);
    expect(names(await reportOf('hr', 'evaluation-summary', { employeeId: EVE, from: '2026-10-01' }))).toEqual([]);
  });

  it('says that nothing matches', async () => {
    const report = await reportOf('hr', 'evaluation-summary', { from: '2025-01-01', to: '2025-01-31' });
    expect(report.rows).toEqual([]);
    expect(report.summary).toBe('0 evaluations · Average overall: Not available');
  });

  it('asks for narrower filters above the row limit', async () => {
    const tables = world();
    const many = tables.get(EvaluationSnapshot)!.rows;
    for (let index = 0; index < 2001; index += 1) {
      many.push({ ...snapshot('p-eve', Q3, evidence('Eve Cruz', 'Engineering'), {}), snapshotId: `copy-${index}` });
    }
    const report = await reportOf('hr', 'evaluation-summary', {}, tables);
    expect(report.isOverLimit).toBe(true);
    expect(report.rows).toEqual([]);
  });
});

describe('ratingBand', () => {
  it.each([
    [4.6, 'Outstanding'],
    [4.5, 'Outstanding'],
    [4.34, 'Exceeds Expectations'],
    [4.02, 'Meets Expectations'],
    [3.38, 'Needs Improvement'],
  ])('names %s %s', (rating, band) => {
    expect(ratingBand(rating)).toBe(band);
  });
});
