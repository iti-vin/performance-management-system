"use client";

import { useState } from "react";
import type { BehavioralTemplateTreeResponseDto, SaveBehavioralTemplateRequestDto } from "@pms/shared-types";

import { ConfirmationDialog } from "@/components/molecules/confirmation-dialog";
import { BEHAVIORAL_TEMPLATE_PATH } from "@/constants/behavioral-template-path";
import { BehavioralTemplateEditor } from "@/features/review-templates/components/behavioral-template-editor";
import type { BehavioralTemplate } from "@/features/review-templates/services/behavioral-template-state";
import { fromBehavioralTemplateTree } from "@/features/review-templates/services/behavioral-template-editor-state";
import { useTemplateWrite } from "@/features/review-templates/hooks/use-template-write";
import { saveBehavioralTemplateEdits } from "@/features/review-templates/services/manage-behavioral-template";
import { toSaveBehavioralTemplateRequest } from "@/features/review-templates/services/template-requests";

type Intent = "draft" | "publish" | "update";

/**
 * Edits a draft (Save as Draft, Publish Template) or a published template
 * (Update Template, which publishes its next version and keeps the old one).
 */
export function BehavioralTemplateEditForm({ tree }: { tree: BehavioralTemplateTreeResponseDto }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<SaveBehavioralTemplateRequestDto | null>(null);
  const { isPending, write } = useTemplateWrite();
  const { templateId, status, currentVersion } = tree.template;
  const isPublished = status === "published";

  function save(template: BehavioralTemplate, intent: Intent) {
    const body = toSaveBehavioralTemplateRequest(template);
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

  function send(body: SaveBehavioralTemplateRequestDto, intent: Intent) {
    write(async () => {
      // A success redirects, so a result here is always a failure message.
      const result = await saveBehavioralTemplateEdits(templateId, body, intent);
      setMessage(result.message);
    });
  }

  return (
    <>
      <BehavioralTemplateEditor
        mode="edit"
        status={isPublished ? "published" : "draft"}
        initialTemplate={fromBehavioralTemplateTree(tree)}
        backHref={`${BEHAVIORAL_TEMPLATE_PATH}/${templateId}`}
        onSave={save}
        submitError={message}
        onEdit={() => setMessage("")}
        isPending={isPending}
      />
      <ConfirmationDialog
        open={pending !== null}
        title="Update this template?"
        description={`Your changes will be published as version ${currentVersion + 1}. Review cycles already using version ${currentVersion} won't change.`}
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
