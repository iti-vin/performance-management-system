/**
 * The heading and the line under it of the listing pages that have a loading state. A page and its
 * `loading.tsx` both read them, so the heading never changes when the list arrives.
 */
export const EMPLOYEES_PAGE = { title: "Employees", description: "Employee records of the company." } as const;
export const MY_TEAM_PAGE = { title: "My Team", description: "Employees who report to you." } as const;
export const FILES_PAGE = {
  title: "202 Files",
  description: "Confidential employee documentation, journals, and NTE records.",
} as const;
export const PIP_PAGE = {
  title: "Performance Improvement Plan",
  description: "Weekly improvement goals, progress and assessments.",
} as const;
/** The heading of the page of one plan: its loading state shows the same one. */
export const PIP_PLAN_TITLE = "Improvement Plan";

export const GOALS_PAGE = { title: "Goals" } as const;
export const CYCLES_PAGE = { title: "Review Cycles", description: "Plan, launch, and monitor employee performance review cycles." } as const;
export const CYCLE_DETAILS_TITLE = "Cycle Details";
export const RESULTS_PAGE = { title: "Results", description: "Finalized performance results that you may read." } as const;
export const RESULT_TITLE = "Employee Evaluation Results";
export const KPI_TEMPLATES_PAGE = { title: "KPI Goal Templates", description: "Define measurable, role-specific performance indicators." } as const;
export const BEHAVIORAL_TEMPLATES_PAGE = {
  title: "Behavioral Assessment Templates",
  description: "Create and manage reusable forms for employee performance evaluations.",
} as const;
export const REPORTS_PAGE = {
  title: "Reports",
  description: "Measure review completion and finalized performance outcomes in your permitted scope.",
} as const;
