import {
  createJournalEntryRequestSchema,
  saveNteRequestSchema,
  type CreateJournalEntryRequestDto,
  type SaveNteRequestDto,
} from "@pms/shared-types";

/** The fields of a notice form as typed: empty text is a field left blank. */
export interface NoticeDraft {
  category: string;
  subject: string;
  body: string;
  explanationDeadline: string;
  incidentDate: string;
  incidentReference: string;
}

export interface JournalDraft {
  entryDate: string;
  entryType: string;
  title: string;
  description: string;
  /** Empty for no related cycle. */
  cycleId: string;
}

/** A body for the API, or the problem of each field. */
export type Checked<Body> = { body: Body; errors?: undefined } | { body?: undefined; errors: Record<string, string> };

const blankToNull = (value: string) => (value.trim() === "" ? null : value.trim());

/** The first problem of each field, from the shared schema. A date left blank reads as a missing value. */
function errorsOf(issues: readonly { path: PropertyKey[]; message: string }[], blankDate: string | undefined) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "");
    errors[field] ??= field === blankDate ? "Choose a date." : issue.message;
  }
  return errors;
}

/** The request of a notice draft (PRD Doc-003). The deadline cannot be before today in Manila. */
export function noticeRequestOf(employeeId: string, draft: NoticeDraft, today: string): Checked<SaveNteRequestDto> {
  const parsed = saveNteRequestSchema.safeParse({
    employeeId,
    category: draft.category,
    subject: draft.subject,
    body: draft.body,
    explanationDeadline: draft.explanationDeadline,
    incidentDate: blankToNull(draft.incidentDate),
    incidentReference: blankToNull(draft.incidentReference),
  });
  const errors = parsed.success ? {} : errorsOf(parsed.error.issues, draft.explanationDeadline === "" ? "explanationDeadline" : undefined);
  if (draft.explanationDeadline !== "" && draft.explanationDeadline < today) {
    errors.explanationDeadline ??= "The deadline cannot be before today.";
  }
  return parsed.success && Object.keys(errors).length === 0 ? { body: parsed.data } : { errors };
}

/** The request of a new journal entry (PRD 11.5): every field but the cycle is required. */
export function journalRequestOf(employeeId: string, draft: JournalDraft): Checked<CreateJournalEntryRequestDto> {
  const parsed = createJournalEntryRequestSchema.safeParse({ employeeId, ...draft, cycleId: draft.cycleId || null });
  return parsed.success ? { body: parsed.data } : { errors: errorsOf(parsed.error.issues, draft.entryDate === "" ? "entryDate" : undefined) };
}
