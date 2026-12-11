import type { EvaluatorType, ReportCell, ResultBehaviorDto } from '@pms/shared-types';
import { Assignment } from '../../../review-cycles/entities/assignment.entity.js';
import { CycleStage } from '../../../review-cycles/entities/cycle-stage.entity.js';
import { readableResults } from '../readable-results.js';
import { NOT_AVAILABLE, NOT_SET, choiceWord, countOf, findIn, numberColumn, round, scoreColumn, nameColumn,
  textColumn, type ReportLoader } from '../report-kit.js';

const ANONYMOUS: readonly EvaluatorType[] = ['peer', 'upward'];

/** The average of one competency from one stage, as the finalization stored it. */
function ratingOf(question: ResultBehaviorDto['questions'][number], perspective: EvaluatorType, isWithheld: boolean): ReportCell {
  if (isWithheld) return 'Withheld';
  const rating = question.ratings.find((row) => row.perspective === perspective)?.rating;
  if (rating !== undefined) return round(rating);
  // An anonymous group may have dropped a thin rating: that is not the same as nobody observing it.
  return ANONYMOUS.includes(perspective) ? NOT_AVAILABLE : 'Not observed';
}

/**
 * One row per competency and stage. It reads only the stored evidence, which the finalization
 * already suppressed below the anonymity threshold: raw responses are never read here.
 */
export const behavioralAssessment: ReportLoader = async (context) => {
  const results = (await readableResults(context)).filter(({ snapshot }) => snapshot.evidenceJson.behavioral);
  const assignments = await findIn(context.db, Assignment, 'participantId', results.map((row) => row.snapshot.participantId));
  const stages = await findIn(context.db, CycleStage, 'stageId', assignments.map((row) => row.stageId));
  const perspectiveOf = new Map(stages.map((stage) => [stage.stageId, stage.perspective]));
  const assigned = (participantId: string, perspective: EvaluatorType) =>
    assignments.filter((row) => row.participantId === participantId && perspectiveOf.get(row.stageId) === perspective).length;

  return {
    columns: [
      textColumn('Code'), nameColumn(), textColumn('Department'), textColumn('Cycle'), textColumn('Competency'),
      textColumn('Evaluator stage'), numberColumn('Assigned'), numberColumn('Submitted'), scoreColumn('Average / 5'), textColumn('Visibility'),
    ],
    records: results.flatMap(({ snapshot, cycle, employeeId }) => {
      const { employeeName, department, position, behavioral } = snapshot.evidenceJson;
      const { questions, assessments } = behavioral!;
      const perspectives = [...new Set(assessments.map((row) => row.perspective))];
      return questions.flatMap((question) =>
        perspectives.map((perspective) => {
          const group = assessments.filter((row) => row.perspective === perspective);
          const isWithheld = group.some((row) => row.isWithheld);
          const release = snapshot.releasedAt ? 'Released' : 'Not released';
          return {
            employeeId,
            employeeName,
            department,
            position,
            date: cycle.evaluationEnd,
            match: { cycleId: cycle.cycleId, stage: perspective, competency: question.prompt },
            cells: [
              context.people.get(employeeId)?.employeeCode ?? NOT_SET,
              employeeName,
              department ?? NOT_SET,
              cycle.name,
              question.prompt,
              choiceWord('stage', perspective),
              assigned(snapshot.participantId, perspective),
              group.reduce((sum, row) => sum + row.submittedCount, 0),
              ratingOf(question, perspective, isWithheld),
              isWithheld ? 'Withheld' : release,
            ],
          };
        }),
      );
    }),
    summarize: (records) => `${countOf(records.length, 'row')} · Do not average these rows without weighting by responses`,
  };
};
