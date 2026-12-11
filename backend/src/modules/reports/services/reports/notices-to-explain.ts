import type { NteStatus } from '@pms/shared-types';
import { NteNotice } from '../../../202-files/entities/nte-notice.entity.js';
import { isReadableByHr, isVisibleTo } from '../../../202-files/services/notice-readers.js';
import { dayOf } from '../../../review-cycles/services/cycle-facts.js';
import {
  NOT_SET,
  choiceWord,
  countOf,
  dateColumn,
  daysPast,
  numberColumn,
  shortId,
  nameColumn,
  textColumn,
  type ReportLoader,
  type ReportRecord,
} from '../report-kit.js';

const STATUS = 8;
const DAYS_OVERDUE = 10;
const DISPOSITIONS: Record<NteStatus, string> = {
  draft: 'Not issued',
  issued: 'Awaiting explanation',
  responded: 'Explanation received',
  closed: 'Closed',
  cancelled: 'Cancelled',
};
const isOpen = (status: NteStatus) => status === 'issued' || status === 'responded';

/** The register of notices: no body and no explanation text ever leaves with it. */
export const noticesToExplain: ReportLoader = async ({ db, reader, people, query }) => {
  const found = await db.getRepository(NteNotice).find({ where: { company: reader.company } });
  const notices = found.filter(
    (notice) => people.has(notice.employeeId) && (reader.isAdmin ? isReadableByHr(reader, notice) : isVisibleTo(reader, notice)),
  );

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('NTE reference'), textColumn('Category'),
      textColumn('Subject'), dateColumn('Issued date'), dateColumn('Response deadline'), textColumn('Status'), dateColumn('Responded date'),
      numberColumn('Days overdue'), dateColumn('Closed date'), textColumn('Disposition'),
    ],
    records: notices.map((notice): ReportRecord => {
      const person = people.get(notice.employeeId)!;
      const employeeName = `${person.firstName} ${person.lastName}`;
      const daysOverdue = notice.status === 'issued' && notice.explanationDeadline < query.asOf ? daysPast(notice.explanationDeadline, query.asOf) : 0;
      const waiting = notice.status === 'issued' ? 'Pending' : '';
      const stillOpen = isOpen(notice.status) ? 'Open' : '';
      return {
        employeeId: notice.employeeId,
        employeeName,
        department: person.department,
        position: person.position,
        date: dayOf(notice.issuedAt ?? notice.createdAt),
        match: { noticeStatus: notice.status, category: notice.category },
        cells: [
          person.employeeCode ?? NOT_SET,
          employeeName,
          person.department,
          shortId('NTE', notice.noticeId),
          notice.category,
          notice.subject,
          notice.issuedAt ? dayOf(notice.issuedAt) : 'Not issued',
          notice.explanationDeadline,
          choiceWord('noticeStatus', notice.status),
          notice.explanationSubmittedAt ? dayOf(notice.explanationSubmittedAt) : waiting,
          daysOverdue,
          notice.closedAt ? dayOf(notice.closedAt) : stillOpen,
          notice.cancelReason ?? notice.earlyCloseReason ?? DISPOSITIONS[notice.status],
        ],
      };
    }),
    summarize: (rows) => {
      const active = rows.filter((row) => row.cells[STATUS] === 'Issued' || row.cells[STATUS] === 'Responded').length;
      const overdue = rows.filter((row) => Number(row.cells[DAYS_OVERDUE]) > 0).length;
      return `${countOf(rows.length, 'notice')} · Active: ${active} · Overdue awaiting response: ${overdue}`;
    },
  };
};
