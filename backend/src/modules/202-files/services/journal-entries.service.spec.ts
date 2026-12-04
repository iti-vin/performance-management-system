import { ForbiddenException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditEvent } from '../../../common/entities/audit-event.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';
import { table } from '../../review-cycles/testing/memory-table-spec.js';
import { JournalEntry } from '../entities/journal-entry.entity.js';
import { JournalEntriesService } from './journal-entries.service.js';

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const [HR, MANAGER, EMPLOYEE, OTHER, OUTSIDER, GONE] = [guid(25), guid(26), guid(27), guid(28), guid(29), guid(30)];
const [TEAM_ENTRY, OTHER_ENTRY, OTHER_COMPANY_ENTRY] = [guid(221), guid(222), guid(223)];
const [CYCLE, OTHER_CYCLE] = [guid(141), guid(142)];

const accounts: Record<string, { company: string; actorId: string | null; role: string }> = {
  hr: { company: 'Acme', actorId: HR, role: '1' },
  manager: { company: 'Acme', actorId: MANAGER, role: '2' },
  employee: { company: 'Acme', actorId: EMPLOYEE, role: '3' },
  'hr-without-employee': { company: 'Acme', actorId: null, role: '1' },
};

const entry = (entryId: string, employeeId: string, extra: object = {}) => ({
  entryId,
  employeeId,
  authorId: HR,
  company: 'Acme',
  entryDate: '2026-11-04',
  entryType: 'progress',
  title: `Entry ${entryId.slice(-3)}`,
  description: 'Context',
  cycleId: null,
  createdAt: new Date(`2026-11-0${entryId.slice(-1)}T00:00:00Z`),
  ...extra,
});

const body = {
  employeeId: EMPLOYEE,
  entryDate: '2026-12-04',
  entryType: 'commendation',
  title: 'Helped a teammate',
  description: 'Stayed to fix the release.',
  cycleId: null,
};

describe('JournalEntriesService', () => {
  let service: JournalEntriesService;
  let tables: Map<unknown, ReturnType<typeof table>>;
  const rows = (entity: unknown) => (tables.get(entity) as ReturnType<typeof table>).rows;
  const dataSource = { transaction: vi.fn() };

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T02:00:00Z'));
    tables = new Map<unknown, ReturnType<typeof table>>([
      [
        JournalEntry,
        table('entryId', [
          entry(TEAM_ENTRY, EMPLOYEE),
          entry(OTHER_ENTRY, OTHER),
          entry(OTHER_COMPANY_ENTRY, OUTSIDER, { company: 'Other' }),
          entry(guid(224), HR, { authorId: MANAGER }),
        ]),
      ],
      [AuditEvent, table('eventId', [])],
      [
        EmployeeDomain,
        table('guid', [
          { guid: HR, company: 'Acme', status: 'active', firstName: 'Hana', lastName: 'Reyes' },
          { guid: MANAGER, company: 'Acme', status: 'active' },
          { guid: EMPLOYEE, company: 'Acme', status: 'active' },
          { guid: OTHER, company: 'Acme', status: 'active' },
          { guid: OUTSIDER, company: 'Other', status: 'active' },
          { guid: GONE, company: 'Acme', status: 'inactive' },
        ]),
      ],
      [
        ManagerAssignment,
        table('assignmentId', [
          { assignmentId: guid(901), employeeId: EMPLOYEE, managerId: MANAGER, company: 'Acme', effectiveDate: '2026-01-01', status: 'applied' },
        ]),
      ],
      [
        Cycle,
        table('cycleId', [
          { cycleId: CYCLE, company: 'Acme', name: 'Q4 2026' },
          { cycleId: OTHER_CYCLE, company: 'Other', name: 'Other company cycle' },
        ]),
      ],
    ]);
    const auditTable = tables.get(AuditEvent) as ReturnType<typeof table>;
    dataSource.transaction.mockReset().mockImplementation(async (run: (manager: unknown) => unknown) =>
      run({
        getRepository: (entity: unknown) => tables.get(entity),
        create: (_entity: unknown, data: object) => ({ ...data }),
        save: (row: Record<string, unknown>) => auditTable.save(row),
      }),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        JournalEntriesService,
        ...[...tables].map(([entity, value]) => ({ provide: getRepositoryToken(entity as never), useValue: value })),
        {
          provide: getRepositoryToken(User),
          useValue: { findOne: vi.fn(async (query: { where: { id: string } }) => ({ userRoleId: accounts[query.where.id]?.role })) },
        },
        { provide: CompanyResolver, useValue: { resolveAccount: vi.fn(async (id: string) => accounts[id]) } },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(JournalEntriesService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives HR every entry of the company, newest first, and filters by employee', async () => {
    expect((await service.list('hr', {})).map((row) => row.entryId)).toEqual([OTHER_ENTRY, TEAM_ENTRY]);
    expect((await service.list('hr', { employeeId: OTHER })).map((row) => row.entryId)).toEqual([OTHER_ENTRY]);
  });

  it('gives a manager the entries of their current team only', async () => {
    expect((await service.list('manager', {})).map((row) => row.entryId)).toEqual([TEAM_ENTRY]);
    expect(await service.list('manager', { employeeId: OTHER })).toEqual([]);
    await expect(service.get('manager', OTHER_ENTRY)).rejects.toThrow(NotFoundException);
    expect((await service.get('manager', TEAM_ENTRY)).entryId).toBe(TEAM_ENTRY);
  });

  it('names the author and the related cycle of each entry, for HR and for a manager', async () => {
    rows(JournalEntry)[0]!.cycleId = CYCLE;
    rows(JournalEntry)[1]!.cycleId = OTHER_CYCLE;

    const [other, team] = await service.list('hr', {});

    expect(team).toMatchObject({ entryId: TEAM_ENTRY, authorName: 'Hana Reyes', cycleName: 'Q4 2026' });
    // A cycle of another company is never named.
    expect(other).toMatchObject({ entryId: OTHER_ENTRY, authorName: 'Hana Reyes', cycleName: null });
    expect((await service.list('manager', {}))[0]).toMatchObject({ authorName: 'Hana Reyes', cycleName: 'Q4 2026' });
    expect(await service.get('manager', TEAM_ENTRY)).toMatchObject({ authorName: 'Hana Reyes', cycleName: 'Q4 2026' });
  });

  it('reads the names of a whole list with one query for the authors and one for the cycles', async () => {
    rows(JournalEntry)[0]!.cycleId = CYCLE;
    const find = (entity: unknown) => (tables.get(entity) as ReturnType<typeof table>).find;

    await service.list('hr', {});

    expect(find(EmployeeDomain)).toHaveBeenCalledTimes(1);
    expect(find(Cycle)).toHaveBeenCalledTimes(1);
  });

  it('refuses an employee, even for their own entries', async () => {
    await expect(service.list('employee', {})).rejects.toThrow(ForbiddenException);
    await expect(service.get('employee', TEAM_ENTRY)).rejects.toThrow(ForbiddenException);
  });

  it('answers 404 for an entry of another company', async () => {
    await expect(service.get('hr', OTHER_COMPANY_ENTRY)).rejects.toThrow(NotFoundException);
  });

  it('adds an entry with HR as author and an audit row, also for an employee who left', async () => {
    const created = await service.create('hr', body);
    const forGone = await service.create('hr', { ...body, employeeId: GONE });

    expect(rows(JournalEntry).find((row) => row.entryId === created.entryId)).toMatchObject({ ...body, authorId: HR, company: 'Acme' });
    expect(forGone.employeeId).toBe(GONE);
    expect(rows(AuditEvent)).toEqual([
      expect.objectContaining({ entityType: 'journal_entry', entityId: created.entryId, action: 'created', actorId: HR }),
      expect.objectContaining({ entityId: forGone.entryId }),
    ]);
  });

  it('refuses an employee or a cycle of another company', async () => {
    await expect(service.create('hr', { ...body, employeeId: OUTSIDER })).rejects.toThrow(UnprocessableEntityException);
    await expect(service.create('hr', { ...body, cycleId: OTHER_CYCLE })).rejects.toThrow(UnprocessableEntityException);
    expect((await service.create('hr', { ...body, cycleId: CYCLE })).cycleId).toBe(CYCLE);
  });

  it('keeps the journal of an HR account away from that account, and lets it add none about itself', async () => {
    expect((await service.list('hr', { employeeId: HR })).map((row) => row.entryId)).toEqual([]);
    await expect(service.get('hr', guid(224))).rejects.toThrow(NotFoundException);
    await expect(service.create('hr', { ...body, employeeId: HR })).rejects.toThrow(ForbiddenException);
  });

  it('refuses a non-HR account and an HR account with no employee record', async () => {
    await expect(service.create('manager', body)).rejects.toThrow(ForbiddenException);
    await expect(service.create('hr-without-employee', body)).rejects.toThrow(ForbiddenException);
  });
});
