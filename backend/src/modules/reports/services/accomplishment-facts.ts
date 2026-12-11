import { In } from 'typeorm';
import { KpiIndicator } from '../../kpi-goals/entities/kpi-indicator.entity.js';
import { byPlace } from '../../kpi-goals/services/indicator-order.js';
import { AccomplishmentActual } from '../../review-cycles/entities/accomplishment-actual.entity.js';
import { Accomplishment } from '../../review-cycles/entities/accomplishment.entity.js';
import { CycleParticipant } from '../../review-cycles/entities/cycle-participant.entity.js';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { PARTICIPANT_CYCLE_STATES } from '../../review-cycles/services/viewer.js';
import { findIn, type ReportContext } from './report-kit.js';

/** The KPI reports of the subjects in running and finished cycles, with their frozen indicators. */
export async function accomplishmentFacts({ db, reader, people }: ReportContext) {
  const cycles = await db.getRepository(Cycle).find({ where: { company: reader.company, state: In([...PARTICIPANT_CYCLE_STATES]) } });
  const cycleById = new Map(cycles.map((cycle) => [cycle.cycleId, cycle]));
  const records = (await findIn(db, Accomplishment, 'cycleId', cycleById.keys())).filter((row) => people.has(row.employeeId));
  const [participants, actuals] = await Promise.all([
    findIn(db, CycleParticipant, 'participantId', records.map((row) => row.participantId)),
    findIn(db, AccomplishmentActual, 'accomplishmentId', records.map((row) => row.accomplishmentId)),
  ]);
  const indicators = await findIn(db, KpiIndicator, 'versionId', participants.map((row) => row.kpiVersionId));
  const versionOf = new Map(participants.map((row) => [row.participantId, row.kpiVersionId]));

  return records.flatMap((record) => {
    const cycle = cycleById.get(record.cycleId);
    const versionId = versionOf.get(record.participantId);
    if (!cycle) return [];
    return [
      {
        record,
        cycle,
        indicators: indicators.filter((row) => row.versionId === versionId).sort(byPlace),
        actuals: new Map(actuals.filter((row) => row.accomplishmentId === record.accomplishmentId).map((row) => [row.indicatorId, row])),
      },
    ];
  });
}

/** Values that the employee has not submitted are for the employee only (the rule of the record page). */
export function isSubmitted(status: Accomplishment['status']): boolean {
  return status === 'submitted' || status === 'verified';
}
