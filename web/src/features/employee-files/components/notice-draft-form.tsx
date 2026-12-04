"use client";

import type { SaveNteRequestDto } from "@pms/shared-types";
import { format, parse } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { DateField } from "@/components/molecules/date-field";
import { FormField } from "@/components/molecules/form-field";
import { FormSelect } from "@/components/molecules/form-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NTE_CATEGORIES } from "@/constants/domain-labels";
import { RecordFormShell } from "@/features/employee-files/components/record-form-shell";
import { employeeHref } from "@/features/employee-files/services/employee-names";
import { noticeRequestOf, type NoticeDraft } from "@/features/employee-files/services/file-requests";
import { useProblemFocus } from "@/hooks/use-problem-focus";
import type { FormActionResult } from "@/types/form-action";

interface NoticeDraftFormProps {
  employeeId: string;
  /** Today in Manila, "YYYY-MM-DD": the earliest deadline. */
  today: string;
  /** A saved draft to edit. Without it the form starts a new draft. */
  draft?: { [Key in keyof NoticeDraft]: string | null };
  onSave: (body: SaveNteRequestDto) => Promise<FormActionResult>;
}

const EMPTY: NoticeDraft = { category: "", subject: "", body: "", explanationDeadline: "", incidentDate: "", incidentReference: "" };
const NO_PROBLEMS: FormActionResult = { message: null, fieldErrors: {} };

const startOf = (draft: NoticeDraftFormProps["draft"]): NoticeDraft =>
  draft
    ? {
        category: draft.category ?? "",
        subject: draft.subject ?? "",
        body: draft.body ?? "",
        explanationDeadline: draft.explanationDeadline ?? "",
        incidentDate: draft.incidentDate ?? "",
        incidentReference: draft.incidentReference ?? "",
      }
    : EMPTY;

// Calendar days, read and written at local midnight: `new Date(text)` would read UTC.
const dayOf = (value: string) => (value ? parse(value, "yyyy-MM-dd", new Date()) : null);
const textOf = (day: Date | null) => (day ? format(day, "yyyy-MM-dd") : "");

/** A notice draft of HR (Doc-003). Saving keeps it hidden from the employee until HR issues it. */
export function NoticeDraftForm({ employeeId, today, draft, onSave }: NoticeDraftFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [start] = useState(() => startOf(draft));
  const [values, setValues] = useState(start);
  const [problems, setProblems] = useState<FormActionResult>(NO_PROBLEMS);
  const [isPending, startTransition] = useTransition();
  const showProblems = useProblemFocus(formRef, problems, setProblems);
  const set = (name: keyof NoticeDraft) => (value: string) => setValues((current) => ({ ...current, [name]: value }));
  const back = `${employeeHref(employeeId)}?tab=nte`;
  const errors = problems.fieldErrors;
  // A category from before the fixed list stays choosable on its own draft.
  const categories: readonly string[] =
    !start.category || (NTE_CATEGORIES as readonly string[]).includes(start.category) ? NTE_CATEGORIES : [...NTE_CATEGORIES, start.category];

  function submit() {
    const checked = noticeRequestOf(employeeId, values, today);
    if (!checked.body) {
      showProblems({ message: null, fieldErrors: checked.errors });
      return;
    }
    const body = checked.body;
    setProblems(NO_PROBLEMS);
    startTransition(async () => {
      const result = await onSave(body);
      if (result.message || Object.keys(result.fieldErrors).length > 0) {
        showProblems(result);
        return;
      }
      if (!draft) setValues(EMPTY);
      router.push(`${back}&saved=${draft ? "updated" : "draft"}`);
    });
  }

  return (
    <RecordFormShell
      formRef={formRef}
      title={draft ? "Edit Notice to Explain" : "New Notice to Explain"}
      description="Record a confidential performance log."
      submitLabel={draft ? "Save Changes" : "Save Draft For Review"}
      backHref={back}
      isDirty={Object.entries(values).some(([name, value]) => value !== start[name as keyof NoticeDraft])}
      isPending={isPending}
      message={problems.message ?? ""}
      onSubmit={submit}
    >
      <FormSelect
        label="Category"
        required
        placeholder="Select Category"
        error={errors.category}
        value={values.category || null}
        options={categories.map((value) => ({ value, label: value }))}
        onChange={set("category")}
      />
      <FormField label="Explanation Deadline" required error={errors.explanationDeadline}>
        {(control) => (
          <DateField
            {...control}
            placeholder="MM/DD/YYYY"
            displayFormat="MM/dd/yyyy"
            minDate={dayOf(today) ?? undefined}
            value={dayOf(values.explanationDeadline)}
            onChange={(day) => set("explanationDeadline")(textOf(day))}
          />
        )}
      </FormField>
      <FormField label="Incident Date" error={errors.incidentDate}>
        {(control) => (
          <DateField
            {...control}
            placeholder="MM/DD/YYYY"
            displayFormat="MM/dd/yyyy"
            value={dayOf(values.incidentDate)}
            onChange={(day) => set("incidentDate")(textOf(day))}
          />
        )}
      </FormField>
      <FormField label="Reference" error={errors.incidentReference}>
        {(control) => (
          <Input {...control} placeholder="Enter reference" className="min-h-pms-touch rounded-pms-control" value={values.incidentReference} onChange={(event) => set("incidentReference")(event.currentTarget.value)} />
        )}
      </FormField>
      <div className="md:col-span-2">
        <FormField label="Subject" required error={errors.subject}>
          {(control) => (
            <Input {...control} placeholder="Enter Subject" className="min-h-pms-touch rounded-pms-control" value={values.subject} onChange={(event) => set("subject")(event.currentTarget.value)} />
          )}
        </FormField>
      </div>
      <div className="md:col-span-2">
        <FormField label="Notice Body" required error={errors.body}>
          {(control) => (
            <Textarea {...control} rows={4} placeholder="Describe the matter, relevant facts, and what the employee needs to explain" value={values.body} onChange={(event) => set("body")(event.currentTarget.value)} />
          )}
        </FormField>
      </div>
    </RecordFormShell>
  );
}
