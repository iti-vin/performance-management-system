/**
 * One small company in memory for the report specs. The name ends in `spec.ts`, so the build
 * leaves it out, and has no `.spec.ts`, so the test runner does not read it as a suite.
 */
import { Test } from '@nestjs/testing';
import { reportTableSchema, type ReportId, type ReportQueryDto, type ReportTableDto } from '@pms/shared-types';
import { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { AuditEvent } from '../../../common/entities/audit-event.entity.js';
import { JournalEntry } from '../../202-files/entities/journal-entry.entity.js';
import { NteNotice } from '../../202-files/entities/nte-notice.entity.js';
import { UserRole } from '../../auth/entities/user-role.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import { BehavioralQuestion } from '../../behavioral-assessment/entities/behavioral-question.entity.js';
import { BehavioralSection } from '../../behavioral-assessment/entities/behavioral-section.entity.js';
import { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import { KpiIndicator } from '../../kpi-goals/entities/kpi-indicator.entity.js';
import { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { PipPlan } from '../../pip/entities/pip-plan.entity.js';
import { PipSource } from '../../pip/entities/pip-source.entity.js';
import { PipWeekAssessment } from '../../pip/entities/pip-week-assessment.entity.js';
import { PipWeekUpdate } from '../../pip/entities/pip-week-update.entity.js';
import { PipWeek } from '../../pip/entities/pip-week.entity.js';
import { AccomplishmentActual } from '../../review-cycles/entities/accomplishment-actual.entity.js';
import { AccomplishmentVersion } from '../../review-cycles/entities/accomplishment-version.entity.js';
import { Accomplishment } from '../../review-cycles/entities/accomplishment.entity.js';
import { Assignment } from '../../review-cycles/entities/assignment.entity.js';
import { CycleParticipant } from '../../review-cycles/entities/cycle-participant.entity.js';
import { CycleResultVisibility } from '../../review-cycles/entities/cycle-result-visibility.entity.js';
import { CycleStage } from '../../review-cycles/entities/cycle-stage.entity.js';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { EvaluationSnapshot } from '../../review-cycles/entities/evaluation-snapshot.entity.js';
import { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';
import { table, type Row } from '../../review-cycles/testing/memory-table-spec.js';
import { ReportsService } from '../services/reports.service.js';

export const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
export const [HR, BOSS, EVE, FAY, OUTSIDER] = [guid(1), guid(2), guid(3), guid(4), guid(5)];
export const [Q3, Q4, FOREIGN] = [guid(101), guid(102), guid(103)];
export const at = (instant: string) => new Date(instant.length === 10 ? `${instant}T04:00:00Z` : instant);
export const PERIOD = { from: '2026-07-01', to: '2026-12-31', asOf: '2026-12-10' };

const person = (id: string, firstName: string, department: string, extra: object = {}) => ({
  guid: id, id, firstName, lastName: 'Cruz', employeeCode: `EMP-${firstName}`, company: 'Acme', department, position: 'Engineer', status: 'active', ...extra,
});
const cycle = (cycleId: string, state: string, name: string, extra: object = {}) => ({
  cycleId, company: 'Acme', name, state, evaluationStart: '2026-07-01', evaluationEnd: '2026-09-30',
  accomplishmentDeadline: at('2026-12-05'), verificationDeadline: at('2026-12-20'), anonymityThreshold: 2, finalizedAt: null, releasedAt: null, ...extra,
});
export const participant = (participantId: string, cycleId: string, employeeId: string) => ({
  participantId, cycleId, employeeId, frozenPosition: 'Engineer', kpiVersionId: 'kpi-1', behavioralVersionId: 'beh-1',
});
export const evidence = (employeeName: string, department: string, extra: object = {}) => ({
  employeeName, position: 'Engineer', department, goalsWeight: 0.5, behavioralWeight: 0.5, goals: null, behavioral: null, ...extra,
});
export const snapshot = (participantId: string, cycleId: string, evidenceJson: object, scores: object) => ({
  snapshotId: `s-${participantId}`, cycleId, participantId, goalsComponentScore: 4, behavioralComponentScore: 3, overallScore: 3.5,
  evidenceJson, finalizedBy: HR, finalizedAt: at('2026-10-05'), releasedAt: at('2026-10-08'), ...scores,
});

/** The rows of each table, keyed for the memory tables. A test changes them before `serviceOf`. */
export function world() {
  return new Map<unknown, { key: string; rows: Row[] }>([
    [EmployeeDomain, { key: 'guid', rows: [
      person(HR, 'Hana', 'Human Resources'), person(BOSS, 'Ben', 'Engineering'), person(EVE, 'Eve', 'Engineering'),
      person(FAY, 'Fay', 'Design', { position: 'Designer' }), person(OUTSIDER, 'Olga', 'Elsewhere', { company: 'Other' }),
    ] }],
    [ManagerAssignment, { key: 'assignmentId', rows: [EVE, FAY].map((employeeId, index) => ({
      assignmentId: `m-${index}`, employeeId, managerId: BOSS, company: 'Acme', status: 'applied', effectiveDate: '2026-01-01',
    })) }],
    [Cycle, { key: 'cycleId', rows: [
      cycle(Q3, 'completed', 'Q3 Review', { finalizedAt: at('2026-10-05'), releasedAt: at('2026-10-08') }),
      cycle(Q4, 'active', 'Q4 Review', { evaluationStart: '2026-10-01', evaluationEnd: '2026-12-31' }),
      cycle(FOREIGN, 'completed', 'Foreign Review', { company: 'Other' }),
    ] }],
    [CycleParticipant, { key: 'participantId', rows: [
      participant('p-eve', Q3, EVE), participant('p-fay', Q3, FAY), participant('p-hana', Q3, HR),
      participant('p-eve-q4', Q4, EVE), participant('p-fay-q4', Q4, FAY), participant('p-out', FOREIGN, OUTSIDER),
    ] }],
    [EvaluationSnapshot, { key: 'snapshotId', rows: [
      snapshot('p-eve', Q3, evidence('Eve Cruz', 'Engineering'), { overallScore: 4.5 }),
      snapshot('p-fay', Q3, evidence('Fay Cruz', 'Design'), { releasedAt: null, behavioralComponentScore: null, overallScore: null }),
      snapshot('p-hana', Q3, evidence('Hana Cruz', 'Human Resources'), { releasedAt: null }),
      snapshot('p-out', FOREIGN, evidence('Olga Cruz', 'Elsewhere'), {}),
    ] }],
    [CycleResultVisibility, { key: 'cycleId', rows: [] }],
    [CycleStage, { key: 'stageId', rows: [] }],
    [Assignment, { key: 'assignmentId', rows: [] }],
    [Accomplishment, { key: 'accomplishmentId', rows: [] }],
    [AccomplishmentActual, { key: 'actualId', rows: [] }],
    [AccomplishmentVersion, { key: 'versionId', rows: [] }],
    [KpiIndicator, { key: 'indicatorId', rows: [] }],
    [BehavioralSection, { key: 'sectionId', rows: [] }],
    [BehavioralQuestion, { key: 'questionId', rows: [] }],
    [PipPlan, { key: 'planId', rows: [] }],
    [PipSource, { key: 'sourceId', rows: [] }],
    [PipWeek, { key: 'weekId', rows: [] }],
    [PipWeekUpdate, { key: 'updateId', rows: [] }],
    [PipWeekAssessment, { key: 'assessmentId', rows: [] }],
    [NteNotice, { key: 'noticeId', rows: [] }],
    [JournalEntry, { key: 'entryId', rows: [] }],
    [AuditEvent, { key: 'eventId', rows: [] }],
  ]);
}

/** Account ids of the specs: the role and the employee of each. */
const ACCOUNTS: Record<string, { userRoleId: string; actorId: string | null }> = {
  hr: { userRoleId: '1', actorId: HR },
  boss: { userRoleId: '2', actorId: BOSS },
  eve: { userRoleId: '3', actorId: EVE },
};
const ROLE_CODES: Record<string, string> = { '1': 'ADMIN', '2': 'MANAGER', '3': 'USER' };

export async function serviceOf(tables = world()) {
  const repositories = new Map<unknown, unknown>([
    ...[...tables].map(([entity, value]) => [entity, table(value.key, value.rows)] as const),
    [User, { findOne: vi.fn(async (query: { where: { id: string } }) => ({ userRoleId: ACCOUNTS[query.where.id].userRoleId })) }],
    [UserRole, { findOne: vi.fn(async (query: { where: { id: string } }) => ({ code: ROLE_CODES[query.where.id] })) }],
  ]);
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReportsService,
      { provide: DataSource, useValue: { getRepository: (entity: unknown) => repositories.get(entity) } },
      { provide: CompanyResolver, useValue: { resolveAccount: vi.fn(async (userId: string) => ({ company: 'Acme', actorId: ACCOUNTS[userId].actorId })) } },
    ],
  }).compile();
  return moduleRef.get(ReportsService);
}

/** One report as a reader gets it, checked against the contract. */
export async function reportOf(userId: string, reportId: ReportId, query: Partial<ReportQueryDto> = {}, tables = world()): Promise<ReportTableDto> {
  const service = await serviceOf(tables);
  return reportTableSchema.parse(await service.table(userId, reportId, { ...PERIOD, ...query }));
}

/** The rows as objects named by their columns, so a spec reads like the table. */
export function rowsOf(report: ReportTableDto) {
  return report.rows.map((row) => Object.fromEntries(report.columns.map((column, index) => [column.label, row[index]])));
}
