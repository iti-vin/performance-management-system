import { AuditEvent } from '../../../../common/entities/audit-event.entity.js';
import { employeeNamesOf } from '../../../202-files/services/file-scope.js';
import { EmployeeDomain } from '../../../employees/entities/employee-domain.entity.js';
import { AccomplishmentVersion } from '../../../review-cycles/entities/accomplishment-version.entity.js';
import type { Accomplishment } from '../../../review-cycles/entities/accomplishment.entity.js';
import { ManagerAssignment } from '../../../review-cycles/entities/manager-assignment.entity.js';
import { readSnapshot } from '../../../review-cycles/services/accomplishment-rules.js';
import { appliedManagersOf, dayOf } from '../../../review-cycles/services/cycle-facts.js';
import { accomplishmentFacts } from '../accomplishment-facts.js';
import {
  NOT_AVAILABLE,
  NOT_SET,
  average,
  choiceWord,
  countOf,
  dateColumn,
  findIn,
  numberColumn,
  round,
  nameColumn,
  textColumn,
  type ReportContext,
  type ReportLoader,
  type ReportRecord,
} from '../report-kit.js';

const TURNAROUND = 10;
const PENDING = 'Pending';
const HOUR = 3_600_000;

type Fact = Awaited<ReturnType<typeof accomplishmentFacts>>[number];

/** What a return needs: the submitted values it judged, and when it was made, by whom. */
async function returnsOf({ db }: ReportContext, facts: Fact[]) {
  const ids = facts.filter(({ record }) => record.status === 'returned').map(({ record }) => record.accomplishmentId);
  const [versions, events] = await Promise.all([
    findIn(db, AccomplishmentVersion, 'accomplishmentId', ids),
    findIn(db, AuditEvent, 'entityId', ids, { entityType: 'accomplishment', action: 'returned' }),
  ]);
  const submitted = new Map(
    [...versions].sort((a, b) => a.version - b.version).map((row) => [row.accomplishmentId, readSnapshot(row.actualsJson)]),
  );
  const decisions = new Map(
    [...events].sort((a, b) => Number(a.occurredAt) - Number(b.occurredAt)).map((row) => [row.entityId, row]),
  );
  return { submitted, decisions };
}

/**
 * The values of a row: the current ones of a submitted or verified report, and the last submitted
 * ones of a returned report. The employee's later draft is never read out.
 */
function valuesOf({ record, actuals }: Fact, submitted: Map<string, ReturnType<typeof readSnapshot>>) {
  if (record.status !== 'returned') return actuals;
  return new Map((submitted.get(record.accomplishmentId) ?? []).map((row) => [row.indicatorId, row]));
}

/** One row per indicator of each submitted report, with the decision and the time it took. */
export const accomplishmentVerification: ReportLoader = async (context) => {
  const { db, reader, people } = context;
  const facts = (await accomplishmentFacts(context)).filter(({ record }) => record.status !== 'draft' && record.submittedAt);
  const { submitted, decisions } = await returnsOf(context, facts);
  const employees = db.getRepository(EmployeeDomain);
  const managers = await appliedManagersOf(
    { employees, managers: db.getRepository(ManagerAssignment) },
    reader.company,
    facts.map(({ record }) => record.employeeId),
    dayOf(new Date()),
  );
  const deciderOf = (record: Accomplishment) => {
    if (record.status === 'verified') return record.verifiedBy;
    if (record.status === 'returned') return decisions.get(record.accomplishmentId)?.actorId;
    return managers.get(record.employeeId);
  };
  const names = await employeeNamesOf(employees, reader.company, facts.flatMap(({ record }) => deciderOf(record) ?? []));

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Goal'), numberColumn('Actual'),
      textColumn('Employee note'), dateColumn('Submitted at'), textColumn('Verification'), textColumn('Manager'),
      dateColumn('Decision at'), numberColumn('Turnaround hours'), textColumn('Return / decision note'),
    ],
    records: facts.flatMap((fact): ReportRecord[] => {
      const { record, indicators } = fact;
      const person = people.get(record.employeeId)!;
      const employeeName = `${person.firstName} ${person.lastName}`;
      const decidedAt = record.status === 'verified' ? record.verifiedAt : decisions.get(record.accomplishmentId)?.occurredAt;
      const isDecided = record.status !== 'submitted' && Boolean(decidedAt);
      const values = valuesOf(fact, submitted);

      return indicators.map((indicator) => {
        const value = values.get(indicator.indicatorId);
        return {
          employeeId: record.employeeId,
          employeeName,
          department: person.department,
          position: person.position,
          date: dayOf(record.submittedAt!),
          match: { verification: record.status },
          group: record.accomplishmentId,
          cells: [
            person.employeeCode ?? NOT_SET,
            employeeName,
            person.department,
            indicator.name,
            value?.actualValue === null || value?.actualValue === undefined ? NOT_AVAILABLE : Number(value.actualValue),
            value?.remarks ?? '',
            dayOf(record.submittedAt!),
            choiceWord('verification', record.status),
            names.get(deciderOf(record) ?? '') ?? NOT_SET,
            isDecided ? dayOf(decidedAt!) : PENDING,
            isDecided ? round((Number(decidedAt) - Number(record.submittedAt)) / HOUR) : PENDING,
            record.status === 'returned' ? (record.returnReason ?? '') : '',
          ],
        };
      });
    }),
    summarize: (records) => {
      // One report, one decision: its hours count once, however many indicators it has.
      const hours = new Map(records.map((row) => [row.group, row.cells[TURNAROUND]]));
      const mean = average([...hours.values()].filter((value): value is number => typeof value === 'number'));
      return `${countOf(records.length, 'goal')} · Average completed turnaround: ${mean === null ? NOT_AVAILABLE : `${mean.toFixed(2)} hours`}`;
    },
  };
};
