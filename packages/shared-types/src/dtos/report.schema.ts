import { z } from "zod";

import { dateOnlySchema, idSchema, timestampSchema } from "../common.js";
import { accomplishmentStatusSchema } from "../domain/accomplishment-status.enum.js";
import { evaluatorTypeSchema } from "../domain/evaluator-type.enum.js";
import { kpiDirectionSchema } from "../domain/kpi-direction.enum.js";
import { nteStatusSchema } from "../domain/nte-status.enum.js";
import { pipOriginSchema } from "../domain/pip-origin.enum.js";
import { pipStatusSchema } from "../domain/pip-status.enum.js";

/** The reports of the Reports page, in the order of the cards. */
export const REPORT_IDS = [
  "evaluation-summary",
  "kpi-achievement",
  "goal-progress",
  "cycle-completion",
  "behavioral-assessment",
  "accomplishment-verification",
  "improvement-plans",
  "notices-to-explain",
  "journal-coaching",
  "performance-trends",
] as const;
export const reportIdSchema = z.enum(REPORT_IDS);
export type ReportId = (typeof REPORT_IDS)[number];

/** Above this many rows a report asks for narrower filters instead. */
export const REPORT_ROW_LIMIT = 2000;

const freeTextSchema = z.string().trim().min(1).max(500);

/** Every filter a report may take, beside the three dates. */
const filterSchemas = {
  employeeId: idSchema,
  department: freeTextSchema,
  position: freeTextSchema,
  cycleId: idSchema,
  releaseStatus: z.enum(["released", "not_released"]),
  direction: kpiDirectionSchema,
  scoringBasis: z.enum(["scale", "target"]),
  goalStatus: z.enum(["on_track", "overdue", "completed"]),
  verification: accomplishmentStatusSchema,
  stage: evaluatorTypeSchema,
  workStatus: z.enum(["pending", "overdue"]),
  competency: freeTextSchema,
  pipStatus: pipStatusSchema,
  origin: pipOriginSchema,
  noticeStatus: nteStatusSchema,
  category: freeTextSchema,
  entryType: freeTextSchema,
};
export type ReportFilterKey = keyof typeof filterSchemas;

/** The words of each filter, for the dialog and the "Filtered by" line. */
export const REPORT_FILTER_LABELS: Record<ReportFilterKey, string> = {
  employeeId: "Employee",
  department: "Department",
  position: "Position",
  cycleId: "Review Cycle",
  releaseStatus: "Release Status",
  direction: "Indicator Direction",
  scoringBasis: "Scoring Basis",
  goalStatus: "Goal Status",
  verification: "Verification Status",
  stage: "Evaluator Stage",
  workStatus: "Work Status",
  competency: "Competency",
  pipStatus: "PIP Status",
  origin: "Enrollment Origin",
  noticeStatus: "NTE Status",
  category: "NTE Category",
  entryType: "Journal Entry Type",
};

const choices = <Value extends string>(words: Record<Value, string>) =>
  Object.entries<string>(words).map(([value, label]) => ({ value, label }));

/** The choices that do not come from the data of a company. */
export const REPORT_FILTER_CHOICES: Partial<
  Record<ReportFilterKey, readonly { value: string; label: string }[]>
> = {
  releaseStatus: choices({
    released: "Released",
    not_released: "Pending Release",
  }),
  direction: choices({ higher_is_better: "Higher", lower_is_better: "Lower" }),
  scoringBasis: choices({
    scale: "Scoring scale",
    target: "Target met or missed",
  }),
  goalStatus: choices({
    on_track: "On track",
    overdue: "Overdue",
    completed: "Completed",
  }),
  verification: choices({
    draft: "Draft",
    submitted: "Submitted",
    returned: "Returned",
    verified: "Verified",
  }),
  stage: choices({
    self: "Self",
    manager: "Manager",
    hr: "HR",
    peer: "Peer",
    upward: "Upward",
  }),
  workStatus: choices({ pending: "Pending", overdue: "Overdue" }),
  pipStatus: choices({
    awaiting_planning: "Awaiting Planning",
    draft: "Draft",
    active: "Active",
    completed: "Completed",
    not_met: "Not Met",
    cancelled: "Cancelled",
  }),
  origin: choices({
    automatic: "Automatic referral",
    manual: "Manual enrollment",
  }),
  noticeStatus: choices({
    draft: "Draft",
    issued: "Issued",
    responded: "Responded",
    closed: "Closed",
    cancelled: "Cancelled",
  }),
};

interface ReportDefinition {
  title: string;
  description: string;
  filters: readonly ReportFilterKey[];
}

const PEOPLE = ["employeeId", "department", "position"] as const;

export const REPORT_CATALOG: Record<ReportId, ReportDefinition> = {
  "evaluation-summary": {
    title: "Performance Evaluation Summary",
    description:
      "Official employee ratings for a review cycle, with finalization and release status.",
    filters: [...PEOPLE, "cycleId", "releaseStatus"],
  },
  "kpi-achievement": {
    title: "KPI Goal Achievement Report",
    description:
      "Indicator-level targets, verified actuals and scoring evidence.",
    filters: [...PEOPLE, "cycleId", "direction", "scoringBasis"],
  },
  "goal-progress": {
    title: "Goal Progress and Overdue Report",
    description: "KPI goals with progress, deadlines and overdue exceptions.",
    filters: [...PEOPLE, "goalStatus", "verification"],
  },
  "cycle-completion": {
    title: "Review Cycle Completion Report",
    description: "Stage-by-stage review workload and overdue assessments.",
    filters: [...PEOPLE, "cycleId", "stage", "workStatus"],
  },
  "behavioral-assessment": {
    title: "Behavioral Assessment Report",
    description:
      "Competency ratings and response coverage with anonymous-stage protection.",
    filters: [...PEOPLE, "cycleId", "stage", "competency"],
  },
  "accomplishment-verification": {
    title: "Accomplishment Verification Report",
    description:
      "Evidence submission queues, returns and manager verification times.",
    filters: [...PEOPLE, "verification"],
  },
  "improvement-plans": {
    title: "Performance Improvement Plan Report",
    description: "Enrollment provenance, weekly assessments and plan outcomes.",
    filters: [...PEOPLE, "pipStatus", "origin"],
  },
  "notices-to-explain": {
    title: "Notice to Explain Register",
    description:
      "Issued notices, explanation deadlines, response status and dispositions.",
    filters: [...PEOPLE, "noticeStatus", "category"],
  },
  "journal-coaching": {
    title: "Employee Journal and Coaching Report",
    description:
      "Documented achievements, observations and coaching follow-up.",
    filters: [...PEOPLE, "entryType"],
  },
  "performance-trends": {
    title: "Performance Trends and Department Comparison",
    description:
      "Period-over-period released ratings, goal achievement and improvement coverage.",
    filters: ["department", "position", "cycleId"],
  },
};

export type ReportFilters = {
  [Key in ReportFilterKey]?: z.infer<(typeof filterSchemas)[Key]>;
};
export type ReportQueryDto = ReportFilters & {
  from: string;
  to: string;
  asOf: string;
};

/** `GET /reports/:reportId`: the dates, and only the filters of that report. */
export function reportQuerySchema(
  reportId: ReportId,
): z.ZodType<ReportQueryDto> {
  const own = Object.fromEntries(
    REPORT_CATALOG[reportId].filters.map((key) => [
      key,
      filterSchemas[key].optional(),
    ]),
  );
  return z
    .strictObject({
      from: dateOnlySchema,
      to: dateOnlySchema,
      asOf: dateOnlySchema,
      ...own,
    })
    .refine(({ from, to }) => from <= to, {
      path: ["to"],
      message: "Period To must be on or after Period From.",
    }) as unknown as z.ZodType<ReportQueryDto>;
}

/** `score` is a rating on 1 to 5: always two decimals. */
export const REPORT_COLUMN_TYPES = ["text", "number", "score", "date"] as const;

/** One finished table: the preview, the CSV, and the PDF all draw it. */
export const reportTableSchema = z.object({
  reportId: reportIdSchema,
  company: z.string(),
  /** A strong column is drawn heavier, as the design draws names and final ratings. */
  columns: z.array(
    z.object({
      label: z.string(),
      type: z.enum(REPORT_COLUMN_TYPES),
      isStrong: z.boolean().optional(),
    }),
  ),
  rows: z.array(z.array(z.union([z.string(), z.number(), z.null()]))),
  summary: z.string(),
  /** The applied filters in words, for the "Filtered by" line. */
  filters: z.array(z.object({ label: z.string(), value: z.string() })),
  from: dateOnlySchema,
  to: dateOnlySchema,
  asOf: dateOnlySchema,
  generatedAt: timestampSchema,
  /** More rows than the limit: no rows are sent. */
  isOverLimit: z.boolean(),
});
export type ReportTableDto = z.infer<typeof reportTableSchema>;
export type ReportColumnDto = ReportTableDto["columns"][number];
export type ReportCell = ReportTableDto["rows"][number][number];

/** `GET /reports/options`: the choices of the filter dialogs, limited to what the account may read. */
export const reportOptionsSchema = z.object({
  isHr: z.boolean(),
  employees: z.array(
    z.object({ id: idSchema, name: z.string(), code: z.string() }),
  ),
  departments: z.array(z.string()),
  positions: z.array(z.string()),
  cycles: z.array(z.object({ id: idSchema, name: z.string() })),
  competencies: z.array(z.string()),
});
export type ReportOptionsDto = z.infer<typeof reportOptionsSchema>;
