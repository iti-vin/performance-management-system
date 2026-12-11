import {
  ChartColumnIcon,
  ClockAlertIcon,
  FileChartColumnIcon,
  FileCheckIcon,
  ListChecksIcon,
  NotebookTextIcon,
  TargetIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { ReportId } from "@pms/shared-types";

/*
 * The icon tile of each card, as the design colors them, with tones the app already has (the color
 * hold). Class names are written out in full so Tailwind can detect them.
 */
const BLUE = "bg-(--pms-review-active-surface) text-(color:--pms-review-active-ink)";
const ORANGE = "bg-(--pms-review-queued-surface) text-(color:--pms-logo-orange)";
const PURPLE = "bg-(--pms-journal-observation-surface) text-(color:--pms-journal-observation-ink)";
const GREEN = "bg-(--pms-review-complete-surface) text-(color:--pms-review-complete-ink)";

export const REPORT_TILES: Record<ReportId, { Icon: LucideIcon; tone: string }> = {
  "evaluation-summary": { Icon: FileChartColumnIcon, tone: BLUE },
  "kpi-achievement": { Icon: TargetIcon, tone: ORANGE },
  "goal-progress": { Icon: ClockAlertIcon, tone: ORANGE },
  "cycle-completion": { Icon: ListChecksIcon, tone: BLUE },
  "behavioral-assessment": { Icon: UsersIcon, tone: BLUE },
  "accomplishment-verification": { Icon: FileCheckIcon, tone: ORANGE },
  "improvement-plans": { Icon: TrendingUpIcon, tone: PURPLE },
  "notices-to-explain": { Icon: TriangleAlertIcon, tone: PURPLE },
  "journal-coaching": { Icon: NotebookTextIcon, tone: PURPLE },
  "performance-trends": { Icon: ChartColumnIcon, tone: GREEN },
};
