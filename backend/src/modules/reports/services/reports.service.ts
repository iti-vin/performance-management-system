import { Injectable } from '@nestjs/common';
import { REPORT_ROW_LIMIT, type ReportId, type ReportOptionsDto, type ReportQueryDto, type ReportTableDto } from '@pms/shared-types';
import { DataSource, In } from 'typeorm';
import type { FileScope } from '../../202-files/services/file-scope.js';
import { BehavioralQuestion } from '../../behavioral-assessment/entities/behavioral-question.entity.js';
import { BehavioralSection } from '../../behavioral-assessment/entities/behavioral-section.entity.js';
import { CompanyResolver } from '../../kpi-goals/services/company-resolver.service.js';
import { CycleParticipant } from '../../review-cycles/entities/cycle-participant.entity.js';
import { Cycle } from '../../review-cycles/entities/cycle.entity.js';
import { nameOf } from '../../review-cycles/services/reviews.service.js';
import { PARTICIPANT_CYCLE_STATES } from '../../review-cycles/services/viewer.js';
import { filterWords, findIn, selectRecords, type ReportLoader } from './report-kit.js';
import { readerOf, subjectsOf } from './report-reader.js';
import { accomplishmentVerification } from './reports/accomplishment-verification.js';
import { behavioralAssessment } from './reports/behavioral-assessment.js';
import { cycleCompletion } from './reports/cycle-completion.js';
import { evaluationSummary } from './reports/evaluation-summary.js';
import { goalProgress } from './reports/goal-progress.js';
import { improvementPlans } from './reports/improvement-plans.js';
import { journalCoaching } from './reports/journal-coaching.js';
import { kpiAchievement } from './reports/kpi-achievement.js';
import { noticesToExplain } from './reports/notices-to-explain.js';
import { performanceTrends } from './reports/performance-trends.js';

const LOADERS: Record<ReportId, ReportLoader> = {
  'evaluation-summary': evaluationSummary,
  'kpi-achievement': kpiAchievement,
  'goal-progress': goalProgress,
  'cycle-completion': cycleCompletion,
  'behavioral-assessment': behavioralAssessment,
  'accomplishment-verification': accomplishmentVerification,
  'improvement-plans': improvementPlans,
  'notices-to-explain': noticesToExplain,
  'journal-coaching': journalCoaching,
  'performance-trends': performanceTrends,
};

const byWord = (a: string, b: string) => a.localeCompare(b);
const uniqueWords = (values: (string | null)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))].sort(byWord);

/** The reports of the Reports page. Read only; the company, team, and role come from the account. */
@Injectable()
export class ReportsService {
  constructor(
    private readonly db: DataSource,
    private readonly companies: CompanyResolver,
  ) {}

  async table(userId: string, reportId: ReportId, query: ReportQueryDto): Promise<ReportTableDto> {
    const reader = await readerOf(this.db, this.companies, userId);
    const people = await subjectsOf(this.db, reader);
    const [draft, cycles] = await Promise.all([LOADERS[reportId]({ db: this.db, reader, people, query }), this.cyclesOf(reader)]);
    const selected = draft.isSelected ? draft.records : selectRecords(reportId, draft.records, query);
    const isOverLimit = selected.length > REPORT_ROW_LIMIT;
    const names = new Map([
      ...[...people].map(([id, person]) => [id, nameOf(person)] as const),
      ...cycles.map((cycle) => [cycle.cycleId, cycle.name] as const),
    ]);

    return {
      reportId,
      company: reader.company,
      columns: draft.columns,
      rows: isOverLimit ? [] : selected.map((record) => record.cells),
      summary: draft.summarize(selected),
      filters: filterWords(reportId, query, names),
      from: query.from,
      to: query.to,
      asOf: query.asOf,
      generatedAt: new Date().toISOString(),
      isOverLimit,
    };
  }

  async options(userId: string): Promise<ReportOptionsDto> {
    const reader = await readerOf(this.db, this.companies, userId);
    const [people, companyCycles] = await Promise.all([subjectsOf(this.db, reader), this.cyclesOf(reader)]);
    const participants = (await findIn(this.db, CycleParticipant, 'cycleId', companyCycles.map((cycle) => cycle.cycleId))).filter((row) =>
      people.has(row.employeeId),
    );
    // A manager is offered the cycles of the team only; HR administers every one of them.
    const joined = new Set(participants.map((row) => row.cycleId));
    const cycles = reader.isAdmin ? companyCycles : companyCycles.filter((cycle) => joined.has(cycle.cycleId));
    const employees = [...people]
      .map(([id, person]) => ({ id, name: nameOf(person), code: person.employeeCode }))
      .sort((a, b) => byWord(a.name, b.name));

    return {
      isHr: reader.isAdmin,
      employees,
      departments: uniqueWords([...people.values()].map((person) => person.department)),
      positions: uniqueWords([...people.values()].map((person) => person.position)),
      cycles: cycles.map((cycle) => ({ id: cycle.cycleId, name: cycle.name })),
      competencies: await this.competenciesOf(participants),
    };
  }

  /** The cycles with work to report: never a draft or a cancelled one; a manager sees no scheduled one. */
  private async cyclesOf({ company, isAdmin }: FileScope): Promise<Cycle[]> {
    const states: Cycle['state'][] = isAdmin ? ['scheduled', ...PARTICIPANT_CYCLE_STATES] : [...PARTICIPANT_CYCLE_STATES];
    const cycles = await this.db.getRepository(Cycle).find({ where: { company, state: In(states) } });
    return cycles.sort((a, b) => byWord(a.evaluationStart, b.evaluationStart) || byWord(a.name, b.name));
  }

  /** The rating questions of the frozen forms that the subjects were assessed on. */
  private async competenciesOf(participants: CycleParticipant[]): Promise<string[]> {
    const versionIds = participants.map((row) => row.behavioralVersionId);
    const sections = await findIn(this.db, BehavioralSection, 'versionId', versionIds);
    const questions = await findIn(this.db, BehavioralQuestion, 'sectionId', sections.map((row) => row.sectionId));
    return uniqueWords(questions.filter((row) => row.questionType === 'rating_scale').map((row) => row.prompt));
  }
}
