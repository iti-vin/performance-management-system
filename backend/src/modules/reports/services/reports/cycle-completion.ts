import type { EvaluatorType } from '@pms/shared-types';
import { In } from 'typeorm';
import { employeeNamesOf } from '../../../202-files/services/file-scope.js';
import { EmployeeDomain } from '../../../employees/entities/employee-domain.entity.js';
import { Assignment } from '../../../review-cycles/entities/assignment.entity.js';
import { CycleParticipant } from '../../../review-cycles/entities/cycle-participant.entity.js';
import { CycleStage } from '../../../review-cycles/entities/cycle-stage.entity.js';
import { Cycle } from '../../../review-cycles/entities/cycle.entity.js';
import { dayOf } from '../../../review-cycles/services/cycle-facts.js';
import { PARTICIPANT_CYCLE_STATES } from '../../../review-cycles/services/viewer.js';
import {
  NOT_SET,
  choiceWord,
  countOf,
  dateColumn,
  daysPast,
  findIn,
  numberColumn,
  nameColumn,
  textColumn,
  type ReportLoader,
  type ReportRecord,
} from '../report-kit.js';

const ANONYMOUS: readonly EvaluatorType[] = ['peer', 'upward'];
const [SUBMITTED, FINALIZED] = [6, 7];
const isDone = ({ state }: Assignment) => state === 'submitted' || state === 'completed';

/** The first stage, in order, that still waits for an answer. */
function currentStageOf(stages: CycleStage[], own: Assignment[]) {
  for (const stage of [...stages].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const pending = own.filter((row) => row.stageId === stage.stageId && !isDone(row));
    if (pending.length === 0) continue;
    const deadlines = pending.flatMap((row) => row.deadline ?? stage.deadline ?? []).map(dayOf).sort();
    return { stage, pending, deadline: deadlines[0] ?? null };
  }
  return null;
}

/** One row per evaluation of a running or finished cycle: where it stands and who it waits for. */
export const cycleCompletion: ReportLoader = async ({ db, reader, people, query }) => {
  const cycles = await db.getRepository(Cycle).find({ where: { company: reader.company, state: In([...PARTICIPANT_CYCLE_STATES]) } });
  const cycleById = new Map(cycles.map((cycle) => [cycle.cycleId, cycle]));
  const participants = (await findIn(db, CycleParticipant, 'cycleId', cycleById.keys())).filter((row) => people.has(row.employeeId));
  const [assignments, stages] = await Promise.all([
    findIn(db, Assignment, 'participantId', participants.map((row) => row.participantId)),
    findIn(db, CycleStage, 'cycleId', cycleById.keys()),
  ]);
  const names = await employeeNamesOf(db.getRepository(EmployeeDomain), reader.company, assignments.map((row) => row.evaluatorId));

  const records = participants.flatMap((participant): ReportRecord[] => {
    const cycle = cycleById.get(participant.cycleId);
    const own = assignments.filter((row) => row.participantId === participant.participantId);
    if (!cycle || own.length === 0) return [];
    const person = people.get(participant.employeeId)!;
    const employeeName = `${person.firstName} ${person.lastName}`;
    const current = currentStageOf(stages.filter((stage) => stage.cycleId === cycle.cycleId), own);
    const daysOverdue = current?.deadline && current.deadline < query.asOf ? daysPast(current.deadline, query.asOf) : 0;
    const perspective = current?.stage.perspective;
    let evaluator = '';
    if (current && perspective) {
      evaluator = ANONYMOUS.includes(perspective)
        ? countOf(current.pending.length, 'reviewer')
        : current.pending.map((row) => names.get(row.evaluatorId) ?? NOT_SET).join(', ');
    }
    const waiting = daysOverdue > 0 ? 'overdue' : 'pending';

    return [
      {
        employeeId: participant.employeeId,
        employeeName,
        department: person.department,
        position: person.position,
        date: current?.deadline ?? cycle.evaluationEnd,
        match: { cycleId: cycle.cycleId, stage: perspective, workStatus: current ? waiting : undefined },
        cells: [
          person.employeeCode ?? NOT_SET,
          employeeName,
          person.department,
          cycle.name,
          perspective ? choiceWord('stage', perspective) : 'Completed',
          own.length,
          own.filter(isDone).length,
          cycle.finalizedAt ? 'Yes' : 'No',
          current?.deadline ?? NOT_SET,
          daysOverdue,
          evaluator,
        ],
      },
    ];
  });

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Cycle'), textColumn('Current stage'),
      numberColumn('Required responses'), numberColumn('Submitted responses'), textColumn('Finalized'), dateColumn('Stage deadline'),
      numberColumn('Days overdue'), textColumn('Responsible evaluator'),
    ],
    records,
    summarize: (rows) => {
      const submitted = rows.reduce((sum, row) => sum + Number(row.cells[SUBMITTED]), 0);
      const finalized = rows.filter((row) => row.cells[FINALIZED] === 'Yes').length;
      return `${countOf(rows.length, 'evaluation')} · ${countOf(submitted, 'submitted response')} · Finalized: ${finalized}`;
    },
  };
};
