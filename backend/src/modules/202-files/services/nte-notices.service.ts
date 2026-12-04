import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  CancelNteRequestDto,
  CloseNteRequestDto,
  NteEmployeeSummaryDto,
  NteStatus,
  RespondToNteRequestDto,
  SaveNteRequestDto,
} from '@pms/shared-types';
import { DataSource, In, type EntityManager, type Repository } from 'typeorm';
import { writeAudit } from '../../../common/audit/write-audit.js';
import { AuditEvent } from '../../../common/entities/audit-event.entity.js';
import { User } from '../../auth/entities/user.entity.js';
import { EmployeeDomain } from '../../employees/entities/employee-domain.entity.js';
import { EmployeeStatus } from '../../employees/types/employee-status.enum.js';
import { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { ManagerAssignment } from '../../review-cycles/entities/manager-assignment.entity.js';
import { appliedManagersOf, dayOf } from '../../review-cycles/services/cycle-facts.js';
import { Notification } from '../entities/notification.entity.js';
import { NteNotice } from '../entities/nte-notice.entity.js';
import { NteReadReceipt } from '../entities/nte-read-receipt.entity.js';
import { employeeNamesOf, HR_ONLY, hrActorOf, scopeOf, type FileScope as Scope, type ScopeReaders } from './file-scope.js';

/** What an employee or a manager may see: never a draft, never a cancelled notice (PRD 11.3). */
const SUBJECT_STATUSES: readonly NteStatus[] = ['issued', 'responded', 'closed'];
const ACTIVE_STATUSES: readonly NteStatus[] = ['issued', 'responded'];
const NOT_FOUND = 'Notice to explain not found.';
/** HR never acts on a notice about themselves: another HR administrator does. */
const OWN_RECORD = 'You cannot act on a notice about yourself. Ask another HR administrator.';

/** A notice as its employee or a manager reads it: no issuer, no closer, no company. */
export type NoticeForSubject = Omit<NteNotice, 'issuedBy' | 'closedBy' | 'company'>;

/** The fields that a draft takes from its body. */
const draftFields = (body: SaveNteRequestDto) => ({
  employeeId: body.employeeId,
  category: body.category,
  subject: body.subject,
  body: body.body,
  explanationDeadline: body.explanationDeadline,
  incidentDate: body.incidentDate,
  incidentReference: body.incidentReference,
});

/** The values of a notice that an audit row keeps before and after a change. */
const snapshot = (notice: NteNotice): Record<string, unknown> => ({ status: notice.status });

function forSubject(notice: NteNotice): NoticeForSubject {
  const { issuedBy: _issuedBy, closedBy: _closedBy, company: _company, ...shown } = notice;
  return shown;
}

/** Notices to explain of the 202 Files module (PRD section 11). */
@Injectable()
export class NteNoticesService {
  private readonly readers: ScopeReaders;

  constructor(
    @InjectRepository(NteNotice) private readonly notices: Repository<NteNotice>,
    @InjectRepository(EmployeeDomain) private readonly employees: Repository<EmployeeDomain>,
    @InjectRepository(ManagerAssignment) managers: Repository<ManagerAssignment>,
    @InjectRepository(AuditEvent) private readonly events: Repository<AuditEvent>,
    @InjectRepository(User) users: Repository<User>,
    companies: CompanyResolver,
    private readonly dataSource: DataSource,
  ) {
    this.readers = { users, employees, managers, companies };
  }

  async listEmployees(userId: string): Promise<NteEmployeeSummaryDto[]> {
    const scope = await this.scopeOf(userId);
    if (!scope.isAdmin && scope.team.size === 0) throw new ForbiddenException('Only HR and managers see the masterlist.');
    const people = await this.employees.find({
      where: scope.isAdmin ? { company: scope.company } : { company: scope.company, guid: In([...scope.team]) },
      order: { id: 'ASC' },
    });
    const listed = people.filter((person): person is EmployeeDomain & { guid: string } => person.guid !== null);
    const notices = await this.notices.find({
      where: { company: scope.company, employeeId: In(listed.map((person) => person.guid)) },
    });
    const pastStatuses: NteStatus[] = scope.isAdmin ? ['closed', 'cancelled'] : ['closed'];
    const managerOf = await appliedManagersOf(this.readers, scope.company, listed.map((person) => person.guid), dayOf(new Date()));
    // Read apart from the list: the list of a manager does not hold the manager.
    const managerNames = await employeeNamesOf(this.employees, scope.company, managerOf.values());
    const count = (employeeId: string, statuses: readonly NteStatus[]) =>
      notices.filter((row) => row.employeeId === employeeId && statuses.includes(row.status)).length;
    return listed.map((person) => ({
      employeeId: person.guid,
      code: person.employeeCode,
      firstName: person.firstName,
      lastName: person.lastName,
      department: person.department,
      position: person.position,
      status: person.status,
      activeCount: count(person.guid, ACTIVE_STATUSES),
      pastCount: count(person.guid, pastStatuses),
      managerName: managerNames.get(managerOf.get(person.guid) ?? '') ?? null,
    }));
  }

  async list(userId: string, filter: { employeeId?: string }): Promise<(NteNotice | NoticeForSubject)[]> {
    const scope = await this.scopeOf(userId);
    const where = { company: scope.company, ...(filter.employeeId ? { employeeId: filter.employeeId } : {}) };
    const rows = await this.notices.find({ where, order: { createdAt: 'DESC' } });
    if (scope.isAdmin) return rows.filter((row) => this.isReadableByHr(scope, row));
    return rows.filter((row) => this.isVisibleTo(scope, row)).map(forSubject);
  }

  async get(userId: string, noticeId: string): Promise<NteNotice | NoticeForSubject> {
    const scope = await this.scopeOf(userId);
    const notice = await this.notices.findOne({ where: { noticeId, company: scope.company } });
    if (!notice) throw new NotFoundException(NOT_FOUND);
    if (scope.isAdmin) {
      if (!this.isReadableByHr(scope, notice)) throw new NotFoundException(NOT_FOUND);
      return notice;
    }
    if (!this.isVisibleTo(scope, notice)) throw new NotFoundException(NOT_FOUND);
    return forSubject(notice);
  }

  async create(userId: string, body: SaveNteRequestDto): Promise<NteNotice> {
    const { company, actorId } = await hrActorOf(this.readers, userId);
    if (body.employeeId === actorId) throw new ForbiddenException(OWN_RECORD);
    return this.dataSource.transaction(async (manager) => {
      await this.requireOpenTarget(manager, company, body.employeeId, body.explanationDeadline);
      const now = new Date();
      const notice = manager.getRepository(NteNotice).create({
        ...draftFields(body),
        noticeId: randomUUID(),
        company,
        status: 'draft',
        explanationText: null,
        explanationSubmittedAt: null,
        earlyCloseReason: null,
        cancelReason: null,
        issuedBy: null,
        issuedAt: null,
        closedBy: null,
        closedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      await manager.getRepository(NteNotice).save(notice);
      await this.audit(manager, notice, 'created', actorId, { before: null });
      return notice;
    });
  }

  async update(userId: string, noticeId: string, body: SaveNteRequestDto): Promise<NteNotice> {
    return this.changeAsHr(userId, noticeId, async (manager, notice, company, actorId) => {
      if (notice.status !== 'draft') throw new ConflictException('Only a draft can be edited.');
      if (body.employeeId === actorId) throw new ForbiddenException(OWN_RECORD);
      await this.requireOpenTarget(manager, company, body.employeeId, body.explanationDeadline);
      Object.assign(notice, draftFields(body));
      return 'updated';
    });
  }

  async issue(userId: string, noticeId: string): Promise<NteNotice> {
    return this.changeAsHr(userId, noticeId, async (manager, notice, company, actorId) => {
      if (notice.status !== 'draft') throw new ConflictException('Only a draft can be issued.');
      await this.requireOpenTarget(manager, company, notice.employeeId, notice.explanationDeadline);
      Object.assign(notice, { status: 'issued', issuedBy: actorId, issuedAt: new Date() });
      const notifications = manager.getRepository(Notification);
      await notifications.save(
        notifications.create({
          notificationId: randomUUID(),
          recipientId: notice.employeeId,
          sourceType: 'nte',
          sourceId: notice.noticeId,
          message: `A notice to explain was issued to you: ${notice.subject} (${notice.category}).`,
          readAt: null,
        }),
      );
      return 'issued';
    });
  }

  async recordRead(userId: string, noticeId: string): Promise<NteReadReceipt> {
    const scope = await this.scopeOf(userId);
    return this.dataSource.transaction(async (manager) => {
      const notice = await this.lockOwnVisible(manager, scope, noticeId);
      const receipts = manager.getRepository(NteReadReceipt);
      const existing = await receipts.findOne({ where: { noticeId, employeeId: notice.employeeId } });
      if (existing) return existing;
      const receipt = receipts.create({ receiptId: randomUUID(), noticeId, employeeId: notice.employeeId, openedAt: new Date() });
      await receipts.save(receipt);
      await this.audit(manager, notice, 'read', notice.employeeId, { before: null });
      return receipt;
    });
  }

  async respond(userId: string, noticeId: string, body: RespondToNteRequestDto): Promise<NoticeForSubject> {
    const scope = await this.scopeOf(userId);
    return this.dataSource.transaction(async (manager) => {
      const notice = await this.lockOwnVisible(manager, scope, noticeId);
      if (notice.status !== 'issued') throw new ConflictException('This notice already has your explanation, or it is closed.');
      const before = snapshot(notice);
      const now = new Date();
      Object.assign(notice, { status: 'responded', explanationText: body.explanationText, explanationSubmittedAt: now, updatedAt: now });
      await manager.getRepository(NteNotice).save(notice);
      await this.audit(manager, notice, 'responded', notice.employeeId, { before });
      return forSubject(notice);
    });
  }

  async close(userId: string, noticeId: string, body: CloseNteRequestDto): Promise<NteNotice> {
    return this.changeAsHr(userId, noticeId, async (_manager, notice, _company, actorId) => {
      const action = closingAction(notice, body);
      Object.assign(notice, {
        status: 'closed',
        closedBy: actorId,
        closedAt: new Date(),
        earlyCloseReason: action === 'close_early' ? (body.earlyCloseReason ?? null) : null,
      });
      return action === 'close_early' ? { action, reason: body.earlyCloseReason } : action;
    });
  }

  async cancel(userId: string, noticeId: string, body: CancelNteRequestDto): Promise<NteNotice> {
    return this.changeAsHr(userId, noticeId, async (_manager, notice) => {
      if (notice.status !== 'draft' && notice.status !== 'issued') {
        throw new ConflictException('Only a draft or an open notice without an explanation can be cancelled.');
      }
      Object.assign(notice, { status: 'cancelled', cancelReason: body.cancelReason });
      return { action: 'cancelled', reason: body.cancelReason };
    });
  }

  async history(userId: string, noticeId: string): Promise<AuditEvent[]> {
    const scope = await this.scopeOf(userId);
    if (!scope.isAdmin) throw new ForbiddenException(HR_ONLY);
    // audit_events has no company: the notice is read in the company first.
    const notice = await this.notices.findOne({ where: { noticeId, company: scope.company } });
    if (!notice) throw new NotFoundException(NOT_FOUND);
    return this.events.find({ where: { entityType: 'nte_notice', entityId: noticeId }, order: { occurredAt: 'ASC' } });
  }

  private scopeOf(userId: string): Promise<Scope> {
    return scopeOf(this.readers, userId);
  }

  /** HR reads every notice of the company, except a draft or a cancelled notice about themselves. */
  private isReadableByHr(scope: Scope, notice: NteNotice): boolean {
    return notice.employeeId !== scope.actorId || SUBJECT_STATUSES.includes(notice.status);
  }

  private isVisibleTo(scope: Scope, notice: NteNotice): boolean {
    if (!SUBJECT_STATUSES.includes(notice.status)) return false;
    return notice.employeeId === scope.actorId || scope.team.has(notice.employeeId);
  }

  /** The employee is an active person of the company, and the deadline is today or later (Doc-003). */
  private async requireOpenTarget(manager: EntityManager, company: string, employeeId: string, deadline: string): Promise<void> {
    const person = await manager.getRepository(EmployeeDomain).findOne({ where: { guid: employeeId, company } });
    if (!person || person.status !== EmployeeStatus.ACTIVE) {
      throw new UnprocessableEntityException('Choose an active employee of your company.');
    }
    if (deadline < dayOf(new Date())) throw new UnprocessableEntityException('The explanation deadline cannot be before today.');
  }

  /** The notice of the company under a write lock, or 404. */
  private async lock(manager: EntityManager, noticeId: string, company: string): Promise<NteNotice> {
    const notice = await manager.getRepository(NteNotice).findOne({ where: { noticeId, company }, lock: { mode: 'pessimistic_write' } });
    if (!notice) throw new NotFoundException(NOT_FOUND);
    return notice;
  }

  /** The caller's own notice that they may see, under a write lock, or 404 for anything else. */
  private async lockOwnVisible(manager: EntityManager, scope: Scope, noticeId: string): Promise<NteNotice> {
    const notice = await this.lock(manager, noticeId, scope.company);
    if (notice.employeeId !== scope.actorId || !SUBJECT_STATUSES.includes(notice.status)) throw new NotFoundException(NOT_FOUND);
    return notice;
  }

  /** Runs one HR change of a notice in a transaction: lock, change, save with the time, audit. */
  private async changeAsHr(
    userId: string,
    noticeId: string,
    change: (manager: EntityManager, notice: NteNotice, company: string, actorId: string) => Promise<string | { action: string; reason?: string }>,
  ): Promise<NteNotice> {
    const { company, actorId } = await hrActorOf(this.readers, userId);
    return this.dataSource.transaction(async (manager) => {
      const notice = await this.lock(manager, noticeId, company);
      if (notice.employeeId === actorId) throw new ForbiddenException(OWN_RECORD);
      const before = snapshot(notice);
      const result = await change(manager, notice, company, actorId);
      const { action, reason } = typeof result === 'string' ? { action: result, reason: undefined } : result;
      notice.updatedAt = new Date();
      await manager.getRepository(NteNotice).save(notice);
      await this.audit(manager, notice, action, actorId, { before, reason });
      return notice;
    });
  }

  private async audit(
    manager: EntityManager,
    notice: NteNotice,
    action: string,
    actorId: string,
    { before, reason }: { before: Record<string, unknown> | null; reason?: string },
  ): Promise<void> {
    await writeAudit(manager, {
      entityType: 'nte_notice',
      entityId: notice.noticeId,
      action,
      actorId,
      reason: reason ?? null,
      beforeJson: before,
      afterJson: snapshot(notice),
    });
  }
}

/**
 * How HR may close a notice (Doc-006): after an explanation, or after the deadline day. Earlier
 * needs a reason, and is recorded as an exception.
 */
function closingAction(notice: NteNotice, body: CloseNteRequestDto): 'closed' | 'close_early' {
  if (notice.status === 'responded') return 'closed';
  if (notice.status !== 'issued') throw new ConflictException('Only an open notice can be closed.');
  if (notice.explanationDeadline < dayOf(new Date())) return 'closed';
  if (!body.earlyCloseReason) {
    throw new UnprocessableEntityException('Closing before the deadline passes needs a reason for the exception.');
  }
  return 'close_early';
}
