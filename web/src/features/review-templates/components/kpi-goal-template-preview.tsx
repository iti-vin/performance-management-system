import { PERCENTAGE_UNIT } from "@pms/shared-types";
import { TargetIcon } from "lucide-react";

import { SectionCard } from "@/components/molecules/section-card";
import { DataTable } from "@/components/organisms/data-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { Indicator, KpiGoalTemplate } from "@/features/review-templates/services/kpi-goal-template-model";

function targetOf({ target, unit }: Indicator) {
  if (!target.trim()) return "-";
  if (unit === PERCENTAGE_UNIT || unit === "%") return `${target}%`;
  return [target, unit].filter(Boolean).join(" ");
}

export function KpiGoalTemplatePreview({ template }: { template: KpiGoalTemplate }) {
  return (
    <SectionCard title="Goals Performance" icon={TargetIcon} description={template.name.trim()}>
      <div className="min-w-0 overflow-hidden rounded-pms-control border border-border">
        <DataTable
          caption="KPI goal template indicators"
          density="compact"
          rows={template.indicators}
          getRowId={(indicator) => indicator.id}
          emptyMessage="No indicators yet"
          columns={[
            {
              id: "indicator",
              heading: "Indicator",
              renderCell: ({ name }) => <span className="font-semibold whitespace-normal wrap-anywhere">{name.trim() || "Not set"}</span>,
            },
            {
              id: "weight",
              heading: "Weight",
              renderCell: ({ weight }) => <span className="tabular-nums">{weight.trim() ? `${weight}%` : "-"}</span>,
            },
            {
              id: "target",
              heading: "Target",
              renderCell: (indicator) => <span className="whitespace-normal wrap-anywhere tabular-nums">{targetOf(indicator)}</span>,
            },
            {
              id: "actual",
              heading: "Actual Result",
              renderCell: ({ name }) => (
                <Input type="number" disabled aria-label={`Actual result for ${name.trim() || "unnamed indicator"}`} placeholder="0" className="max-w-24 tabular-nums" />
              ),
            },
            {
              id: "achievement",
              heading: "Achievement",
              renderCell: () => <span className="text-pms-label text-(color:--pms-subtitle)">Pending input</span>,
            },
            { id: "score", heading: "Score", renderCell: () => <Badge variant="secondary">- / 5.0</Badge> },
          ]}
        />
      </div>
    </SectionCard>
  );
}
