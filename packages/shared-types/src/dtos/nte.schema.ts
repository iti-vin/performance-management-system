import { z } from "zod";
import {
  dateOnlySchema,
  idSchema,
  requiredTextSchema,
  storableTextSchema,
} from "../common.js";
import {
  auditEventsRowSchema,
  nteNoticesRowSchema,
  nteReadReceiptsRowSchema,
} from "../rows/index.js";
import { employeeStatusSchema } from "../domain/employee-status.enum.js";

/**
 * Length limits of the 202 Files texts. The columns are plain `text` with no length CHECK:
 * these limits hold at the API boundary only.
 */
const CATEGORY_MAX = 100;
const SUBJECT_MAX = 200;
const BODY_MAX = 20_000;
const REFERENCE_MAX = 200;
const REASON_MAX = 2000;

/** Required text that PostgreSQL can store. */
const storedText = (max: number) =>
  requiredTextSchema.max(max).pipe(storableTextSchema);

/** The employee's explanation is in `explanationText` on the notice itself. */
export const nteNoticeDtoSchema = nteNoticesRowSchema;
export type NteNoticeDto = z.infer<typeof nteNoticeDtoSchema>;

/** A notice as its employee or a manager reads it: no issuer, no closer, no company. */
export const nteNoticeForSubjectSchema = nteNoticeDtoSchema.omit({
  issuedBy: true,
  closedBy: true,
  company: true,
});
export type NteNoticeForSubjectDto = z.infer<typeof nteNoticeForSubjectSchema>;

export const nteReadReceiptDtoSchema = nteReadReceiptsRowSchema;
export type NteReadReceiptDto = z.infer<typeof nteReadReceiptDtoSchema>;

export const nteHistoryDtoSchema = auditEventsRowSchema;
export type NteHistoryDto = z.infer<typeof nteHistoryDtoSchema>;

/** Save draft or issue. Issue the same body; the server sets the status. */
export const saveNteRequestSchema = z.object({
  employeeId: idSchema,
  category: storedText(CATEGORY_MAX),
  subject: storedText(SUBJECT_MAX),
  body: storedText(BODY_MAX),
  explanationDeadline: dateOnlySchema,
  incidentDate: dateOnlySchema.nullable().default(null),
  incidentReference: z
    .string()
    .trim()
    .max(REFERENCE_MAX)
    .pipe(storableTextSchema)
    .nullable()
    .default(null),
});
export type SaveNteRequestDto = z.infer<typeof saveNteRequestSchema>;

/** "Submit Explanation?" */
export const respondToNteRequestSchema = z.object({
  explanationText: storedText(BODY_MAX),
});
export type RespondToNteRequestDto = z.infer<typeof respondToNteRequestSchema>;

export const closeNteRequestSchema = z.object({
  /** Required by the "Early Closure Exception" dialog when closing before the deadline. */
  earlyCloseReason: storedText(REASON_MAX).optional(),
});
export type CloseNteRequestDto = z.infer<typeof closeNteRequestSchema>;

export const cancelNteRequestSchema = z.object({
  cancelReason: storedText(REASON_MAX),
});
export type CancelNteRequestDto = z.infer<typeof cancelNteRequestSchema>;

/**
 * One employee of the NTE masterlist. Active counts issued and responded notices; past counts
 * closed ones, and for HR also cancelled ones.
 */
export const nteEmployeeSummarySchema = z.object({
  employeeId: idSchema,
  code: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  department: z.string(),
  position: z.string().nullable(),
  status: employeeStatusSchema,
  activeCount: z.number().int().min(0),
  pastCount: z.number().int().min(0),
  /** The performance manager of today, or null when none is assigned. */
  managerName: z.string().nullable().default(null),
});
export type NteEmployeeSummaryDto = z.infer<typeof nteEmployeeSummarySchema>;

/** The filter of `GET /nte-notices` and `GET /journal-entries`: one employee, or none. */
export const fileListQuerySchema = z.strictObject({
  employeeId: idSchema.optional(),
});
export type FileListQueryDto = z.infer<typeof fileListQuerySchema>;
