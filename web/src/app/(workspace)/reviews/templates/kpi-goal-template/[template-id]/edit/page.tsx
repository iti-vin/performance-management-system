import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { KpiEditorSkeleton } from "@/features/review-templates/components/kpi-editor-skeleton";
import { GoalTemplateEditForm } from "@/features/review-templates/components/goal-template-edit-form";
import { GoalTemplateNotice } from "@/features/review-templates/components/goal-template-notice";
import { stateKey } from "@/features/review-templates/services/goal-template-editor-state";
import {
  getGoalTemplate,
  getGoalTemplatePositions,
} from "@/features/review-templates/services/goal-template-reader";
import { toPositionOptions } from "@/features/review-templates/services/goal-template-format";

export const metadata: Metadata = { title: "Edit KPI Goal Template" };

interface EditKpiGoalTemplatePageProps {
  params: Promise<{ "template-id": string }>;
}

async function EditKpiGoalTemplate({ params }: EditKpiGoalTemplatePageProps) {
  const { "template-id": templateId } = await params;
  const [result, positions] = await Promise.all([
    getGoalTemplate(templateId),
    getGoalTemplatePositions(),
  ]);
  if (result.kind === "not_found") notFound();
  if (result.kind !== "ok") return <GoalTemplateNotice kind={result.kind} />;
  if (positions.kind !== "ok") {
    return <GoalTemplateNotice kind={positions.kind === "not_found" ? "unavailable" : positions.kind} />;
  }

  return (
    <GoalTemplateEditForm
      key={stateKey(result.data)}
      detail={result.data}
      positions={toPositionOptions(positions.data, result.data.template.position)}
    />
  );
}

export default function EditKpiGoalTemplatePage(props: EditKpiGoalTemplatePageProps) {
  return (
    <Suspense fallback={<KpiEditorSkeleton />}>
      <EditKpiGoalTemplate {...props} />
    </Suspense>
  );
}
