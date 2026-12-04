import { formatWorkspaceDate } from "@/utils/workspace-date";

/** A date column, "YYYY-MM-DD", as the workspace writes a date. */
export const formatDay = (value: string | null) => (value ? formatWorkspaceDate(`${value}T00:00:00+08:00`) : "Not set");
