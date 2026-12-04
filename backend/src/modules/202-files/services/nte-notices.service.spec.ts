import { ForbiddenException, NotFoundException, ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { nteEmployeeSummarySchema, nteNoticeForSubjectSchema } from '@pms/shared-types';
import { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditEvent } from '../../../common/entities/audit-event.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';
import { table } from '../../review-cycles/testing/memory-table-spec.js';
import { Notification } from '../entities/notification.entity.js';
import { NteNotice } from '../entities/nte-notice.entity.js';
import { NteReadReceipt } from '../entities/nte-read-receipt.entity.js';
import { NteNoticesService } from './nte-notices.service.js';

const guid = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const [HR, MANAGER, EMPLOYEE, OTHER, OUTSIDER, GONE] = [guid(25), guid(26), guid(27), guid(28), guid(29), guid(30)];
const [DRAFT, ISSUED, PAST_DUE, RESPONDED, CANCELLED, OTHER_COMPANY, HR_OWN, HR_OWN_DRAFT] = [231, 232, 233, 234, 235, 236, 237, 238].map(guid);

/** Accounts by login id: the company and the employee GUID that `resolveAccount` gives, and the role id. */
const accounts: Record<string, { company: string; actorId: string | null; role: string }> = {
  hr: { company: 'Acme', actorId: HR, role: '1' },
  manager: { company: 'Acme', actorId: MANAGER, role: '2' },
  employee: { company: 'Acme', actorId: EMPLOYEE, role: '3' },
  other: { company: 'Acme', actorId: OTHER, role: '3' },
  'hr-without-employee': { company: 'Acme', actorId: null, role: '1' },
};

const person = (n: number, guidOf: string, extra: object = {}) => ({
  id: String(n),
  guid: guidOf,
  employeeCode: `EMP-${n}`,
  firstName: `First${n}`,
  lastName: `Last${n}`,
  company: 'Acme',
  department: 'Engineering',
  position: null,
  status: 'active',
  ...extra,
});

const notice = (noticeId: string, employeeId: string, status: string, extra: object = {}) => ({
  noticeId,
  employeeId,
  company: 'Acme',
  category: 'conduct',
  subject: `Subject ${noticeId.slice(-3)}`,
  body: 'Body',
  explanationDeadline: '2026-12-10',
  incidentDate: null,
  incidentReference: null,
  status,
  explanationText: null,
  explanationSubmittedAt: null,
  earlyCloseReason: null,
  cancelReason: null,
  issuedBy: status === 'draft' ? null : HR,
  issuedAt: status === 'draft' ? null : new Date('2026-12-01T01:00:00Z'),
  closedBy: null,
  closedAt: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-01T00:00:00Z'),
  ...extra,
});

const draftBody = {
  employeeId: EMPLOYEE,
  category: 'conduct',
  subject: 'Late arrival',
  body: 'You arrived late three times.',
  explanationDeadline: '2026-12-12',
  incidentDate: null,
  incidentReference: null,
};

describe('NteNoticesService', () => {
  let service: NteNoticesService;
  let tables: Map<unknown, ReturnType<typeof table>>;
  const rows = (entity: unknown) => (tables.get(entity) as ReturnType<typeof table>).rows;
  const dataSource = { transaction: vi.fn() };

  beforeEach(async () => {
    vi.useFakeTimers();
    // 10:00 in Manila on 5 December 2026.
    vi.setSystemTime(new Date('2026-12-05T02:00:00Z'));
    tables = new Map<unknown, ReturnType<typeof table>>([
      [
        NteNotice,
        table('noticeId', [
          notice(DRAFT, EMPLOYEE, 'draft'),
          notice(ISSUED, EMPLOYEE, 'issued'),
          notice(PAST_DUE, EMPLOYEE, 'issued', { explanationDeadline: '2026-12-01' }),
          notice(RESPONDED, OTHER, 'responded', { explanationText: 'My side.' }),
          notice(CANCELLED, EMPLOYEE, 'cancelled', { cancelReason: 'Wrong person' }),
          notice(OTHER_COMPANY, OUTSIDER, 'issued', { company: 'Other' }),
          notice(HR_OWN, HR, 'issued', { issuedBy: MANAGER }),
          notice(HR_OWN_DRAFT, HR, 'draft'),
        ]),
      ],
      [NteReadReceipt, table('receiptId', [])],
      [Notification, table('notificationId', [])],
      [AuditEvent, table('eventId', [])],
      [
        EmployeeDomain,
        table('guid', [
          person(25, HR),
          person(26, MANAGER),
          person(27, EMPLOYEE),
          person(28, OTHER),
          person(29, OUTSIDER, { company: 'Other' }),
          person(30, GONE, { status: 'inactive' }),
          person(31, null as unknown as string),
        ]),
      ],
      [
        ManagerAssignment,
        table('assignmentId', [
          { assignmentId: guid(901), employeeId: EMPLOYEE, managerId: MANAGER, company: 'Acme', effectiveDate: '2026-01-01', status: 'applied' },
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
        NteNoticesService,
        ...[...tables].map(([entity, value]) => ({ provide: getRepositoryToken(entity as never), useValue: value })),
        {
          provide: getRepositoryToken(User),
          useValue: { findOne: vi.fn(async (query: { where: { id: string } }) => ({ userRoleId: accounts[query.where.id]?.role })) },
        },
        { provide: CompanyResolver, useValue: { resolveAccount: vi.fn(async (id: string) => accounts[id]) } },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = moduleRef.get(NteNoticesService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const lastAudit = () => rows(AuditEvent).at(-1);
  const stored = (noticeId: string) => rows(NteNotice).find((row) => row.noticeId === noticeId);

  describe('reads', () => {
    it('gives HR every notice of the company, drafts and cancelled ones too, with all fields', async () => {
      const list = await service.list('hr', {});

      expect(list.map((row) => row.noticeId).sort()).toEqual([DRAFT, ISSUED, PAST_DUE, RESPONDED, CANCELLED, HR_OWN].sort());
      expect(list[0]).toHaveProperty('issuedBy');
    });

    it('gives an employee only their own issued, responded, and closed notices, without issuer, closer, or company', async () => {
      const list = await service.list('employee', {});

      expect(list.map((row) => row.noticeId).sort()).toEqual([ISSUED, PAST_DUE].sort());
      for (const row of list) {
        expect(() => nteNoticeForSubjectSchema.strict().parse(JSON.parse(JSON.stringify(row)))).not.toThrow();
      }
    });

    it('gives a manager the visible notices of their current team only', async () => {
      const list = await service.list('manager', {});

      expect(list.map((row) => row.noticeId).sort()).toEqual([ISSUED, PAST_DUE].sort());
    });

    it('filters the list by employee', async () => {
      expect((await service.list('hr', { employeeId: OTHER })).map((row) => row.noticeId)).toEqual([RESPONDED]);
    });

    it('answers 404 for a draft, a cancelled notice, a notice of someone else, or of another company', async () => {
      for (const id of [DRAFT, CANCELLED, RESPONDED, OTHER_COMPANY]) {
        await expect(service.get('employee', id)).rejects.toThrow(NotFoundException);
      }
      await expect(service.get('hr', OTHER_COMPANY)).rejects.toThrow(NotFoundException);
      expect((await service.get('hr', DRAFT)).noticeId).toBe(DRAFT);
    });
  });

  describe('masterlist', () => {
    it('lists the employees of the company with a GUID, with active and past counts that include cancelled ones for HR', async () => {
      const list = await service.listEmployees('hr');

      expect(list.map((row) => row.employeeId)).toEqual([HR, MANAGER, EMPLOYEE, OTHER, GONE]);
      expect(list.find((row) => row.employeeId === EMPLOYEE)).toMatchObject({ activeCount: 2, pastCount: 1 });
      expect(list.find((row) => row.employeeId === OTHER)).toMatchObject({ activeCount: 1, pastCount: 0 });
      for (const row of list) expect(() => nteEmployeeSummarySchema.parse(row)).not.toThrow();
    });

    it('lists a manager their current team, with no cancelled notice counted', async () => {
      const list = await service.listEmployees('manager');

      expect(list.map((row) => row.employeeId)).toEqual([EMPLOYEE]);
      expect(list[0]).toMatchObject({ activeCount: 2, pastCount: 0 });
    });

    it('names the current manager of each employee, also one who is not in the list', async () => {
      const all = await service.listEmployees('hr');
      expect(all.find((row) => row.employeeId === EMPLOYEE)?.managerName).toBe('First26 Last26');
      expect(all.find((row) => row.employeeId === OTHER)?.managerName).toBeNull();

      // The manager is not a row of their own team list.
      expect((await service.listEmployees('manager'))[0]?.managerName).toBe('First26 Last26');
    });

    it('refuses someone who is neither HR nor a manager of a team', async () => {
      await expect(service.listEmployees('employee')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('drafts', () => {
    it('lets HR save a draft for an active employee of the company, with an audit row', async () => {
      const created = await service.create('hr', draftBody);

      expect(stored(created.noticeId)).toMatchObject({ status: 'draft', company: 'Acme', employeeId: EMPLOYEE, issuedBy: null });
      expect(lastAudit()).toMatchObject({ entityType: 'nte_notice', entityId: created.noticeId, action: 'created', actorId: HR });
    });

    it('refuses a draft for an employee of another company, an inactive one, or a deadline before today', async () => {
      for (const body of [
        { ...draftBody, employeeId: OUTSIDER },
        { ...draftBody, employeeId: GONE },
        { ...draftBody, explanationDeadline: '2026-12-04' },
      ]) {
        await expect(service.create('hr', body)).rejects.toThrow(UnprocessableEntityException);
      }
    });

    it('refuses a non-HR account and an HR account with no employee record', async () => {
      await expect(service.create('manager', draftBody)).rejects.toThrow(ForbiddenException);
      await expect(service.create('hr-without-employee', draftBody)).rejects.toThrow(ForbiddenException);
    });

    it('edits a draft and sets the time of the change, and refuses to edit an issued notice', async () => {
      await service.update('hr', DRAFT, { ...draftBody, subject: 'Changed' });

      expect(stored(DRAFT)).toMatchObject({ subject: 'Changed' });
      expect(stored(DRAFT)?.updatedAt).toEqual(new Date('2026-12-05T02:00:00.000Z'));
      await expect(service.update('hr', ISSUED, draftBody)).rejects.toThrow(ConflictException);
      await expect(service.update('hr', OTHER_COMPANY, draftBody)).rejects.toThrow(NotFoundException);
    });
  });

  describe('issue', () => {
    it('issues a draft: locks it, names the issuer, and writes one notification and one audit row', async () => {
      await service.issue('hr', DRAFT);

      expect(stored(DRAFT)).toMatchObject({ status: 'issued', issuedBy: HR });
      expect(rows(Notification)).toEqual([
        expect.objectContaining({ recipientId: EMPLOYEE, sourceType: 'nte', sourceId: DRAFT, message: expect.stringContaining('Subject 231') }),
      ]);
      expect(rows(Notification)[0]?.message).not.toContain('Body');
      expect(lastAudit()).toMatchObject({ action: 'issued', entityId: DRAFT });
    });

    it('refuses to issue a draft whose deadline has passed, and a notice that is not a draft', async () => {
      stored(DRAFT)!.explanationDeadline = '2026-12-04';
      await expect(service.issue('hr', DRAFT)).rejects.toThrow(UnprocessableEntityException);
      await expect(service.issue('hr', ISSUED)).rejects.toThrow(ConflictException);
      expect(rows(Notification)).toEqual([]);
    });

    it('refuses to issue to an employee who left after the draft', async () => {
      rows(EmployeeDomain).find((row) => row.guid === EMPLOYEE)!.status = 'inactive';

      await expect(service.issue('hr', DRAFT)).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('employee', () => {
    it('records the first opening of an issued notice once', async () => {
      await service.recordRead('employee', ISSUED);
      await service.recordRead('employee', ISSUED);

      expect(rows(NteReadReceipt)).toEqual([expect.objectContaining({ noticeId: ISSUED, employeeId: EMPLOYEE })]);
      expect(rows(AuditEvent).filter((row) => row.action === 'read')).toHaveLength(1);
    });

    it('records no opening for a manager or for a draft', async () => {
      await expect(service.recordRead('manager', ISSUED)).rejects.toThrow(NotFoundException);
      await expect(service.recordRead('employee', DRAFT)).rejects.toThrow(NotFoundException);
      expect(rows(NteReadReceipt)).toEqual([]);
    });

    it('takes one explanation while the notice is open, even after the deadline', async () => {
      await service.respond('employee', PAST_DUE, { explanationText: 'I was sick.' });

      expect(stored(PAST_DUE)).toMatchObject({ status: 'responded', explanationText: 'I was sick.' });
      expect(lastAudit()).toMatchObject({ action: 'responded', actorId: EMPLOYEE });
      await expect(service.respond('employee', PAST_DUE, { explanationText: 'Again' })).rejects.toThrow(ConflictException);
    });

    it('lets nobody but the employee explain', async () => {
      await expect(service.respond('manager', ISSUED, { explanationText: 'For them' })).rejects.toThrow(NotFoundException);
      await expect(service.respond('hr', ISSUED, { explanationText: 'For them' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('close and cancel', () => {
    it('closes a responded notice and an issued one after its deadline day', async () => {
      await service.close('hr', RESPONDED, {});
      await service.close('hr', PAST_DUE, {});

      expect(stored(RESPONDED)).toMatchObject({ status: 'closed', closedBy: HR, earlyCloseReason: null });
      expect(stored(PAST_DUE)).toMatchObject({ status: 'closed' });
      expect(lastAudit()).toMatchObject({ action: 'closed' });
    });

    it('closes an issued notice before its deadline only with a reason, recorded as an exception', async () => {
      await expect(service.close('hr', ISSUED, {})).rejects.toThrow(UnprocessableEntityException);

      await service.close('hr', ISSUED, { earlyCloseReason: 'Resolved in a meeting' });

      expect(stored(ISSUED)).toMatchObject({ status: 'closed', earlyCloseReason: 'Resolved in a meeting' });
      expect(lastAudit()).toMatchObject({ action: 'close_early', reason: 'Resolved in a meeting' });
    });

    it('closes the deadline day itself only with a reason', async () => {
      stored(ISSUED)!.explanationDeadline = '2026-12-05';

      await expect(service.close('hr', ISSUED, {})).rejects.toThrow(UnprocessableEntityException);
    });

    it('refuses to close a draft or a closed notice', async () => {
      await expect(service.close('hr', DRAFT, {})).rejects.toThrow(ConflictException);
      await service.close('hr', RESPONDED, {});
      await expect(service.close('hr', RESPONDED, {})).rejects.toThrow(ConflictException);
    });

    it('cancels a draft or an issued notice with its reason in the audit row, and nothing later', async () => {
      await service.cancel('hr', ISSUED, { cancelReason: 'Wrong employee' });

      expect(stored(ISSUED)).toMatchObject({ status: 'cancelled', cancelReason: 'Wrong employee' });
      expect(lastAudit()).toMatchObject({ action: 'cancelled', reason: 'Wrong employee' });
      await expect(service.cancel('hr', RESPONDED, { cancelReason: 'Late' })).rejects.toThrow(ConflictException);
    });
  });

  describe('HR as the subject of a notice', () => {
    it('reads a notice about themselves like an employee: no draft about them', async () => {
      await expect(service.get('hr', HR_OWN_DRAFT)).rejects.toThrow(NotFoundException);
      expect((await service.get('hr', HR_OWN)).noticeId).toBe(HR_OWN);
    });

    it('cannot create, edit, issue, close, or cancel a notice about themselves', async () => {
      await expect(service.create('hr', { ...draftBody, employeeId: HR })).rejects.toThrow(ForbiddenException);
      await expect(service.update('hr', HR_OWN_DRAFT, draftBody)).rejects.toThrow(ForbiddenException);
      await expect(service.issue('hr', HR_OWN_DRAFT)).rejects.toThrow(ForbiddenException);
      await expect(service.close('hr', HR_OWN, { earlyCloseReason: 'Mine' })).rejects.toThrow(ForbiddenException);
      await expect(service.cancel('hr', HR_OWN, { cancelReason: 'Mine' })).rejects.toThrow(ForbiddenException);
      expect(stored(HR_OWN)).toMatchObject({ status: 'issued' });
    });

    it('opens and answers a notice about themselves', async () => {
      await service.recordRead('hr', HR_OWN);
      await service.respond('hr', HR_OWN, { explanationText: 'My side.' });

      expect(stored(HR_OWN)).toMatchObject({ status: 'responded' });
    });
  });

  describe('history', () => {
    it('gives HR the events of a notice of the company, oldest first', async () => {
      await service.issue('hr', DRAFT);
      await service.recordRead('employee', DRAFT);

      expect((await service.history('hr', DRAFT)).map((row) => row.action)).toEqual(['issued', 'read']);
      await expect(service.history('hr', OTHER_COMPANY)).rejects.toThrow(NotFoundException);
      await expect(service.history('manager', ISSUED)).rejects.toThrow(ForbiddenException);
    });
  });
});
