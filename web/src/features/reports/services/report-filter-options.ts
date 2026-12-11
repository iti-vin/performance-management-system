import { REPORT_FILTER_CHOICES, type ReportFilterKey, type ReportOptionsDto } from "@pms/shared-types";

import { JOURNAL_ENTRY_TYPES, NTE_CATEGORIES } from "@/constants/domain-labels";

/** The select value that means no filter. */
export const ALL_CHOICE = "__all__";

/** A manager reads no draft or cancelled notice, and no unreleased result: those choices stay with HR. */
const HR_ONLY: Partial<Record<ReportFilterKey, readonly string[]>> = {
  releaseStatus: ["not_released"],
  noticeStatus: ["draft", "cancelled"],
};

const same = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

function listOf(key: ReportFilterKey, options: ReportOptionsDto): readonly { value: string; label: string }[] {
  switch (key) {
    case "employeeId":
      return options.employees.map((employee) => ({ value: employee.id, label: employee.name }));
    case "cycleId":
      return options.cycles.map((cycle) => ({ value: cycle.id, label: cycle.name }));
    case "department":
      return same(options.departments);
    case "position":
      return same(options.positions);
    case "competency":
      return same(options.competencies);
    case "category":
      return same(NTE_CATEGORIES);
    case "entryType":
      return same(JOURNAL_ENTRY_TYPES);
    default: {
      const hidden = options.isHr ? [] : (HR_ONLY[key] ?? []);
      return (REPORT_FILTER_CHOICES[key] ?? []).filter((choice) => !hidden.includes(choice.value));
    }
  }
}

export function filterOptions(key: ReportFilterKey, options: ReportOptionsDto) {
  return [{ value: ALL_CHOICE, label: "All" }, ...listOf(key, options)];
}
