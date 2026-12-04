"use client";

import type { CreateJournalEntryRequestDto } from "@pms/shared-types";
import { format, parse } from "date-fns";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { DateField } from "@/components/molecules/date-field";
import { FormField } from "@/components/molecules/form-field";
import { FormSelect } from "@/components/molecules/form-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { JOURNAL_ENTRY_TYPES } from "@/constants/domain-labels";
import { RecordFormShell } from "@/features/employee-files/components/record-form-shell";
import { employeeHref } from "@/features/employee-files/services/employee-names";
import { journalRequestOf, type JournalDraft } from "@/features/employee-files/services/file-requests";
import { useProblemFocus } from "@/hooks/use-problem-focus";
import type { FormActionResult } from "@/types/form-action";

interface JournalEntryFormProps {
  employeeId: string;
  /** The signed-in HR account, to show. */
  recordedBy: string;
  /** Null when the cycles could not be read. */
  cycles: readonly { cycleId: string; name: string }[] | null;
  onAdd: (body: CreateJournalEntryRequestDto) => Promise<FormActionResult>;
}

const NO_CYCLE = "none";
const EMPTY: JournalDraft = { entryDate: "", entryType: "", title: "", description: "", cycleId: "" };
const NO_PROBLEMS: FormActionResult = { message: null, fieldErrors: {} };

/** A new journal entry of HR (Doc-002). It informs context only and never creates a rating. */
export function JournalEntryForm({ employeeId, recordedBy, cycles, onAdd }: JournalEntryFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<JournalDraft>(EMPTY);
  const [problems, setProblems] = useState<FormActionResult>(NO_PROBLEMS);
  const [isPending, startTransition] = useTransition();
  const showProblems = useProblemFocus(formRef, problems, setProblems);
  const set = (name: keyof JournalDraft) => (value: string) => setValues((current) => ({ ...current, [name]: value }));
  const back = `${employeeHref(employeeId)}?tab=journal`;
  const errors = problems.fieldErrors;

  function submit() {
    const checked = journalRequestOf(employeeId, values);
    if (!checked.body) {
      showProblems({ message: null, fieldErrors: checked.errors });
      return;
    }
    const body = checked.body;
    setProblems(NO_PROBLEMS);
    startTransition(async () => {
      const result = await onAdd(body);
      if (result.message || Object.keys(result.fieldErrors).length > 0) {
        showProblems(result);
        return;
      }
      // The page may be kept for a way back: it starts empty again.
      setValues(EMPTY);
      router.push(`${back}&saved=entry`);
    });
  }

  return (
    <RecordFormShell
      formRef={formRef}
      title="New Journal Entry"
      description="Record a performance observation."
      submitLabel="Save Entry"
      backHref={back}
      isDirty={Object.values(values).some((value) => value !== "")}
      isPending={isPending}
      message={problems.message ?? ""}
      onSubmit={submit}
    >
      <FormField label="Entry Date" required error={errors.entryDate}>
        {(control) => (
          <DateField
            {...control}
            placeholder="Select Date"
            value={values.entryDate ? parse(values.entryDate, "yyyy-MM-dd", new Date()) : null}
            onChange={(day) => set("entryDate")(day ? format(day, "yyyy-MM-dd") : "")}
          />
        )}
      </FormField>
      <FormSelect
        label="Entry Type"
        required
        placeholder="Select entry type"
        error={errors.entryType}
        value={values.entryType || null}
        options={JOURNAL_ENTRY_TYPES.map((value) => ({ value, label: value }))}
        onChange={set("entryType")}
      />
      <div className="md:col-span-2">
        <FormField label="Title" required error={errors.title}>
          {(control) => (
            <Input {...control} placeholder="Enter title" className="min-h-pms-touch rounded-pms-control" value={values.title} onChange={(event) => set("title")(event.currentTarget.value)} />
          )}
        </FormField>
      </div>
      <div className="grid gap-2 md:col-span-2">
        <FormField label="Description/ Observation" required error={errors.description}>
          {(control) => (
            <Textarea {...control} rows={3} placeholder="Enter description" value={values.description} onChange={(event) => set("description")(event.currentTarget.value)} />
          )}
        </FormField>
        <p className="text-pms-label text-muted-foreground">An entry cannot be edited or deleted after you add it.</p>
      </div>
      <FormField label="Recorded By">
        {(control) => <Input {...control} disabled value={recordedBy} className="min-h-pms-touch rounded-pms-control bg-muted" />}
      </FormField>
      <FormSelect
        label="Related Evaluation Cycle"
        placeholder="Select evaluation cycle"
        description={cycles ? undefined : "The cycles could not be loaded. You can save the entry without one."}
        disabled={!cycles}
        error={errors.cycleId}
        value={values.cycleId || null}
        options={[{ value: NO_CYCLE, label: "No related cycle" }, ...(cycles ?? []).map((cycle) => ({ value: cycle.cycleId, label: cycle.name }))]}
        onChange={(value) => set("cycleId")(value === NO_CYCLE ? "" : value)}
      />
    </RecordFormShell>
  );
}
