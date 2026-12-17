"use client";

import { useState } from "react";
import type { GoalTemplateDetailResponseDto, saveGoalTemplateRequestSchema } from "@pms/shared-types";
import type { output } from "zod";

import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { KpiGoalTemplateEditor } from "@/features/review-templates/components/kpi-goal-template-editor";
import type { KpiGoalTemplate } from "@/features/review-templates/services/kpi-goal-template-model";
import { GOAL_TEMPLATE_PATH } from "@/constants/goal-template-path";
import { fromGoalTemplateDetail } from "@/features/review-templates/services/goal-template-editor-state";
import { useTemplateWrite } from "@/features/review-templates/hooks/use-template-write";
import { saveGoalTemplateEdits } from "@/features/review-templates/services/manage-goal-template";
import { toSaveGoalTemplateRequest } from "@/features/review-templates/services/template-requests";

interface GoalTemplateEditFormProps {
  detail: GoalTemplateDetailResponseDto;
  positions: readonly { value: string; label: string }[];
}

type GoalTemplateRequest = output<typeof saveGoalTemplateRequestSchema>;
type Intent = "draft" | "publish" | "update";

/** Edits a draft (Save as Draft, Publish Template) or a published template (Update Template). */
export function GoalTemplateEditForm({ detail, positions }: GoalTemplateEditFormProps) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<GoalTemplateRequest | null>(null);
  const { isPending, write } = useTemplateWrite();
  const { templateId, status, currentVersion } = detail.template;
  const isPublished = status === "published";

  function save(template: KpiGoalTemplate, intent: Intent) {
    // Existing indicators keep their ids, so the API can tell which ones are new.
    const body = toSaveGoalTemplateRequest(template, { keepIds: true });
    if (!body.success) {
      setMessage(body.error.issues[0]?.message ?? "Check the template and try again.");
      return;
    }
    setMessage("");
    if (intent === "update") {
      setPending(body.data);
      return;
    }
    send(body.data, intent);
  }

  function send(body: GoalTemplateRequest, intent: Intent) {
    write(async () => {
      // A success redirects, so a result here is always a failure message.
      const result = await saveGoalTemplateEdits(templateId, body, intent);
      setMessage(result.message);
    });
  }

  return (
    <>
      <KpiGoalTemplateEditor
        initialTemplate={fromGoalTemplateDetail(detail)}
        status={isPublished ? "published" : "draft"}
        positions={positions}
        backHref={`${GOAL_TEMPLATE_PATH}/${templateId}`}
        onSave={save}
        submitError={message}
        onEdit={() => setMessage("")}
        isPending={isPending}
      />
      <ConfirmationDialog
        open={pending !== null}
        title="Update this template?"
        description={`Your changes will be published as version ${(currentVersion ?? 0) + 1}. Review cycles already using version ${currentVersion} won't change.`}
        confirmLabel="Update Template"
        onClose={() => setPending(null)}
        onConfirm={() => {
          if (pending) send(pending, "update");
          setPending(null);
        }}
      />
    </>
  );
}
