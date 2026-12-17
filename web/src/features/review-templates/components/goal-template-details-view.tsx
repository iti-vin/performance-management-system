"use client";

import { useState } from "react";
import Link from "next/link";
import type { GoalTemplateDetailResponseDto, TemplateVersionDto } from "@pms/shared-types";

import { StatusBadge } from "@/components/atoms/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { GOAL_TEMPLATE_PATH } from "@/constants/goal-template-path";
import {
  TEMPLATE_VERSION_STATUS_LABELS,
  TEMPLATE_VERSION_STATUS_TONES,
} from "@/constants/domain-labels";
import { KpiGoalTemplateEditor } from "@/features/review-templates/components/kpi-goal-template-editor";
import { fromGoalTemplateDetail } from "@/features/review-templates/services/goal-template-editor-state";
import { useTemplateVersionHistory } from "@/features/review-templates/components/template-version-history";
import { useTemplateWrite } from "@/features/review-templates/hooks/use-template-write";
import { publishGoalTemplate } from "@/features/review-templates/services/manage-goal-template";

interface GoalTemplateDetailsViewProps {
  detail: GoalTemplateDetailResponseDto;
  positions: readonly { value: string; label: string }[];
  /** An older version that the page shows: it has no action. */
  shownVersion?: number;
  versions?: readonly TemplateVersionDto[];
}

/**
 * The details page: the builder layout, read-only. A draft offers Edit Draft and
 * Publish Template. A published template offers Edit Template, and stays
 * editable.
 */
export function GoalTemplateDetailsView({ detail, positions, shownVersion, versions }: GoalTemplateDetailsViewProps) {
  const [message, setMessage] = useState("");
  const { isPending, write } = useTemplateWrite();
  const { templateId, status, currentVersion } = detail.template;
  const editHref = `${GOAL_TEMPLATE_PATH}/${templateId}/edit`;

  const history = useTemplateVersionHistory({ versions, href: `${GOAL_TEMPLATE_PATH}/${templateId}`, shownVersion });

  function publish() {
    setMessage("");
    write(async () => {
      // A success redirects, so a result here is always a failure message.
      setMessage((await publishGoalTemplate(templateId)).message);
    });
  }

  return (
    <>
      {message && (
        <Alert variant="destructive" role="alert" className="mx-auto mb-2 max-w-pms-form">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      <KpiGoalTemplateEditor
        readOnly
        initialTemplate={fromGoalTemplateDetail(detail)}
        positions={positions}
        backHref={GOAL_TEMPLATE_PATH}
        onSave={() => undefined}
        statusLine={
          <span className="inline-flex items-center gap-2 text-pms-label">
            <StatusBadge
              label={TEMPLATE_VERSION_STATUS_LABELS[status]}
              tone={TEMPLATE_VERSION_STATUS_TONES[status]}
            />
            {currentVersion !== null && (
              <span className="text-muted-foreground">Version {shownVersion ?? currentVersion}</span>
            )}
          </span>
        }
        bodyAside={history.panel}
        headerActions={(history.button || !shownVersion) && (
          <>
            {history.button}
            {shownVersion ? null : status === "draft" ? (
                <>
                  <Link
                    href={editHref}
                    className={buttonVariants({ variant: "outline", className: "min-h-pms-touch" })}
                  >
                    Edit Draft
                  </Link>
                  <Button
                    type="button"
                    className="min-h-pms-touch"
                    disabled={isPending}
                    onClick={publish}
                  >
                    Publish Template
                  </Button>
                </>
              ) : (
                <Link href={editHref} className={buttonVariants({ className: "min-h-pms-touch" })}>
                  Edit Template
                </Link>
              )}
          </>
        )}
      />
    </>
  );
}
