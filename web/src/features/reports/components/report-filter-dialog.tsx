"use client";

import { useState, type FormEvent } from "react";
import { XIcon } from "lucide-react";
import { format, parse } from "date-fns";
import {
  REPORT_CATALOG,
  REPORT_FILTER_LABELS,
  reportQuerySchema,
  type ReportFilterKey,
  type ReportId,
  type ReportOptionsDto,
  type ReportQueryDto,
} from "@pms/shared-types";

import { DateField } from "@/components/molecules/date-field";
import {
  DIALOG_BOX_CLASS,
  DIALOG_CLOSE_CLASS,
  DIALOG_FOOTER_CLASS,
  DIALOG_HEAD_CLASS,
  DIALOG_TITLE_CLASS,
} from "@/components/molecules/dialog-layout";
import { FormField } from "@/components/molecules/form-field";
import { FormSelect } from "@/components/molecules/form-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { ALL_CHOICE, filterOptions } from "@/features/reports/services/report-filter-options";
import { DAY_FORMAT, defaultReportQuery } from "@/features/reports/services/report-query";

const PEOPLE: readonly ReportFilterKey[] = ["employeeId", "department", "position"];
const DATES = [
  ["from", "Period From"],
  ["to", "Period To"],
  ["asOf", "As of Date"],
] as const;
const FORM_ID = "report-filters";

interface ReportFilterDialogProps {
  reportId: ReportId;
  options: ReportOptionsDto;
  initial: ReportQueryDto;
  /** The day in Manila: what Clear Filters goes back to. */
  today: string;
  open?: boolean;
  onClose: () => void;
  /** The filters passed their checks: show the report. */
  onGenerate: (query: ReportQueryDto) => void;
}

const toDate = (day: string) => (day ? parse(day, DAY_FORMAT, new Date()) : null);

/** The filters of one report, as the design draws them. */
export function ReportFilterDialog({ reportId, options, initial, today, open = true, onClose, onGenerate }: ReportFilterDialogProps) {
  const [draft, setDraft] = useState<ReportQueryDto>(initial);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const { title, filters } = REPORT_CATALOG[reportId];

  function set(key: string, value: string | undefined) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors({});
  }

  function generate(event: FormEvent) {
    event.preventDefault();
    const missing = DATES.filter(([key]) => !draft[key]).map(([key]) => [key, "Choose a date."]);
    const result = reportQuerySchema(reportId).safeParse(draft);
    if (missing.length > 0 || !result.success) {
      const issues = result.success ? [] : result.error.issues.map((issue) => [String(issue.path[0]), issue.message]);
      setErrors(Object.fromEntries([...issues, ...missing]));
      return;
    }
    onGenerate(result.data);
  }

  const selectOf = (key: ReportFilterKey) => (
    <FormSelect
      key={key}
      label={REPORT_FILTER_LABELS[key]}
      value={draft[key] ?? ALL_CHOICE}
      options={filterOptions(key, options)}
      onChange={(value) => set(key, value === ALL_CHOICE ? undefined : value)}
    />
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={`${DIALOG_BOX_CLASS} max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-3xl`}
      >
        <div data-slot="dialog-head" className={DIALOG_HEAD_CLASS}>
          <div className="min-w-0 py-2">
            <DialogTitle className={`${DIALOG_TITLE_CLASS} leading-snug`}>Filter {title}</DialogTitle>
            <DialogDescription className="text-pms-label text-muted-foreground">
              Select a report type you want to configure and generate
            </DialogDescription>
          </div>
          <DialogClose render={<Button type="button" variant="ghost" size="icon" aria-label="Close" className={DIALOG_CLOSE_CLASS} />}>
            <XIcon aria-hidden="true" />
          </DialogClose>
        </div>
        <form id={FORM_ID} noValidate onSubmit={generate} className="grid min-h-0 content-start gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {filters.filter((key) => PEOPLE.includes(key)).map(selectOf)}
          {DATES.map(([key, label]) => (
            <FormField key={key} label={label} required error={errors[key]}>
              {(control) => (
                <DateField
                  {...control}
                  value={toDate(draft[key])}
                  placeholder="MM/DD/YYYY"
                  displayFormat="MM/dd/yyyy"
                  onChange={(date) => set(key, date ? format(date, DAY_FORMAT) : "")}
                />
              )}
            </FormField>
          ))}
          {filters.filter((key) => !PEOPLE.includes(key)).map(selectOf)}
        </form>
        <DialogFooter className={`${DIALOG_FOOTER_CLASS} flex-row justify-end`}>
          <Button
            type="button"
            variant="outline"
            className="min-h-pms-touch rounded-pms-control"
            onClick={() => {
              setDraft(defaultReportQuery(today));
              setErrors({});
            }}
          >
            Clear Filters
          </Button>
          <Button type="submit" form={FORM_ID} className="min-h-pms-touch rounded-pms-control">
            Generate Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
