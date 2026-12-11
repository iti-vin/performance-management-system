import { employeeNamesOf } from '../../../202-files/services/file-scope.js';
import { JournalEntry } from '../../../202-files/entities/journal-entry.entity.js';
import { EmployeeDomain } from '../../../employees/entities/employee-domain.entity.js';
import { Cycle } from '../../../review-cycles/entities/cycle.entity.js';
import { NOT_SET, countOf, dateColumn, findIn, nameColumn,
  textColumn, type ReportLoader, type ReportRecord } from '../report-kit.js';

/** Journal entries of the subjects. Nobody reads the journal about themselves, HR included. */
export const journalCoaching: ReportLoader = async ({ db, reader, people }) => {
  const found = await db.getRepository(JournalEntry).find({ where: { company: reader.company } });
  const entries = found.filter((entry) => people.has(entry.employeeId) && entry.employeeId !== reader.actorId);
  const [authors, cycles] = await Promise.all([
    employeeNamesOf(db.getRepository(EmployeeDomain), reader.company, entries.map((entry) => entry.authorId)),
    findIn(db, Cycle, 'cycleId', entries.map((entry) => entry.cycleId), { company: reader.company }),
  ]);
  const cycleNames = new Map(cycles.map((cycle) => [cycle.cycleId, cycle.name]));

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), dateColumn('Entry date'), textColumn('Entry type'),
      textColumn('Title'), textColumn('Observation / coaching note'), textColumn('Author'), textColumn('Related cycle'),
    ],
    records: entries.map((entry): ReportRecord => {
      const person = people.get(entry.employeeId)!;
      const employeeName = `${person.firstName} ${person.lastName}`;
      return {
        employeeId: entry.employeeId,
        employeeName,
        department: person.department,
        position: person.position,
        date: entry.entryDate,
        match: { entryType: entry.entryType },
        cells: [
          person.employeeCode ?? NOT_SET,
          employeeName,
          person.department,
          entry.entryDate,
          entry.entryType,
          entry.title,
          entry.description ?? '',
          authors.get(entry.authorId) ?? NOT_SET,
          cycleNames.get(entry.cycleId ?? '') ?? '',
        ],
      };
    }),
    summarize: (rows) => countOf(rows.length, 'journal entry', 'journal entries'),
  };
};
