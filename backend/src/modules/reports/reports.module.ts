import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditEvent } from '../../common/entities/audit-event.entity.js';
import { JournalEntry } from '../202-files/entities/journal-entry.entity.js';
import { NteNotice } from '../202-files/entities/nte-notice.entity.js';
import { UserRole } from '../auth/entities/user-role.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { BehavioralQuestion } from '../behavioral-assessment/entities/behavioral-question.entity.js';
import { BehavioralSection } from '../behavioral-assessment/entities/behavioral-section.entity.js';
import { EmployeeDomain } from '../employees/entities/employee-domain.entity.js';
import { KpiIndicator } from '../kpi-goals/entities/kpi-indicator.entity.js';
import { KpiGoalsModule } from '../kpi-goals/kpi-goals.module.js';
import { PipPlan } from '../pip/entities/pip-plan.entity.js';
import { PipSource } from '../pip/entities/pip-source.entity.js';
import { PipWeekAssessment } from '../pip/entities/pip-week-assessment.entity.js';
import { PipWeekUpdate } from '../pip/entities/pip-week-update.entity.js';
import { PipWeek } from '../pip/entities/pip-week.entity.js';
import { AccomplishmentActual } from '../review-cycles/entities/accomplishment-actual.entity.js';
import { AccomplishmentVersion } from '../review-cycles/entities/accomplishment-version.entity.js';
import { Accomplishment } from '../review-cycles/entities/accomplishment.entity.js';
import { Assignment } from '../review-cycles/entities/assignment.entity.js';
import { CycleParticipant } from '../review-cycles/entities/cycle-participant.entity.js';
import { CycleResultVisibility } from '../review-cycles/entities/cycle-result-visibility.entity.js';
import { CycleStage } from '../review-cycles/entities/cycle-stage.entity.js';
import { Cycle } from '../review-cycles/entities/cycle.entity.js';
import { EvaluationSnapshot } from '../review-cycles/entities/evaluation-snapshot.entity.js';
import { ManagerAssignment } from '../review-cycles/entities/manager-assignment.entity.js';
import { ReportsController } from './controllers/reports.controller.js';
import { ReportsService } from './services/reports.service.js';

/** The reports of the Reports page (PRD section 15). Read only. */
@Module({
  imports: [
    // CompanyResolver: the company and the actor come from the account, never from the request.
    KpiGoalsModule,
    // The entities of the other modules are read only here, and every query filters by company.
    TypeOrmModule.forFeature([
      User,
      UserRole,
      EmployeeDomain,
      ManagerAssignment,
      Cycle,
      CycleParticipant,
      CycleStage,
      CycleResultVisibility,
      Assignment,
      Accomplishment,
      AccomplishmentActual,
      AccomplishmentVersion,
      EvaluationSnapshot,
      KpiIndicator,
      BehavioralSection,
      BehavioralQuestion,
      PipPlan,
      PipSource,
      PipWeek,
      PipWeekUpdate,
      PipWeekAssessment,
      NteNotice,
      JournalEntry,
      AuditEvent,
    ]),
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
