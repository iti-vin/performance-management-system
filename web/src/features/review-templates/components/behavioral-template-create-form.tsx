"use client";

import { useState } from "react";

import { BEHAVIORAL_TEMPLATE_PATH } from "@/constants/behavioral-template-path";
import { BehavioralTemplateEditor } from "@/features/review-templates/components/behavioral-template-editor";
import type { BehavioralTemplate } from "@/features/review-templates/services/behavioral-template-state";
import { useTemplateWrite } from "@/features/review-templates/hooks/use-template-write";
import { createBehavioralTemplate } from "@/features/review-templates/services/save-behavioral-template";
import { toSaveBehavioralTemplateRequest } from "@/features/review-templates/services/template-requests";

type Intent = "draft" | "publish" | "update";

export function BehavioralTemplateCreateForm() {
  const [message, setMessage] = useState("");
  const { isPending, write } = useTemplateWrite();

  /** Checks the template, then saves a draft or publishes it. */
  function save(template: BehavioralTemplate, intent: Intent) {
    // A new template is a draft: the update intent belongs to a published template.
    if (intent === "update") return;
    const body = toSaveBehavioralTemplateRequest(template);
    if (!body.success) {
      setMessage(body.error.issues[0]?.message ?? "Check the template and try again.");
      return;
    }
    setMessage("");
    write(async () => {
      // A success redirects, so a result here is always a failure message.
      const result = await createBehavioralTemplate(body.data, intent);
      setMessage(result.message);
    });
  }

  return (
    <BehavioralTemplateEditor
      backHref={BEHAVIORAL_TEMPLATE_PATH}
      onSave={save}
      submitError={message}
      onEdit={() => setMessage("")}
      isPending={isPending}
    />
  );
}
