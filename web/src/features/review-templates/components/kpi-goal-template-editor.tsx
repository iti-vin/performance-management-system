"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeftIcon } from "lucide-react";
import { arrayMove } from "@dnd-kit/sortable";

import {
  ErrorSummary,
  type ErrorSummaryItem,
} from "@/components/molecules/error-summary";
import { PageHeader } from "@/components/molecules/page-header";
import { UnsavedChangesDialog } from "@/components/molecules/unsaved-changes-dialog";
import { KpiBasicInformation } from "@/features/review-templates/components/kpi-basic-information";
import { KpiIndicatorList } from "@/features/review-templates/components/kpi-indicator-list";
import { TemplateEditorActions } from "@/features/review-templates/components/template-editor-actions";
import {
  applyChanges,
  copyIndicator,
  newIndicator,
  type Indicator,
  type KpiGoalTemplate,
  type SaveIntent,
} from "@/features/review-templates/services/kpi-goal-template-model";
import { kpiTemplateErrors } from "@/features/review-templates/services/kpi-template-errors";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";

interface KpiGoalTemplateEditorProps {
  initialTemplate?: KpiGoalTemplate;
  /**
   * The state of the template being edited. A published template shows Update
   * Template, and its saved indicators keep their measurement unit and
   * achievement direction. Left out, the template is new.
   */
  status?: "draft" | "published";
  /** The details page: the same layout, read-only, with these header actions. */
  readOnly?: boolean;
  headerActions?: ReactNode;
  /** The state and version of a saved template, beside the back link. */
  statusLine?: ReactNode;
  positions: readonly { value: string; label: string }[];
  /** Where the back link goes: the list. */
  backHref: string;
  onSave: (template: KpiGoalTemplate, intent: SaveIntent) => void;
  /** An error from saving, shown in the summary at the top. */
  submitError?: string;
  /** Called when the user edits, so the caller can clear its save error. */
  onEdit?: () => void;
  isPending?: boolean;
}

const FORM_ID = "kpi-goal-template-form";

/**
 * The KPI Goal Template builder of the design: a back link and a header with
 * Preview, Save as Draft and Publish Template that stay in place, a Basic
 * Information card, and one card per indicator. Preview shows it read-only.
 */
export function KpiGoalTemplateEditor({
  initialTemplate,
  status,
  readOnly = false,
  headerActions,
  statusLine,
  positions,
  backHref,
  onSave,
  submitError = "",
  onEdit,
  isPending = false,
}: KpiGoalTemplateEditorProps) {
  const router = useRouter();
  // The template the page opened with, kept so the page can start over from it.
  const [startingTemplate] = useState<KpiGoalTemplate>(
    () =>
      initialTemplate ?? {
        name: "",
        position: "",
        description: "",
        indicators: [newIndicator("indicator-1")],
      },
  );
  const [template, setTemplate] = useState<KpiGoalTemplate>(startingTemplate);
  const [validationIntent, setValidationIntent] = useState<SaveIntent | null>(
    null,
  );
  const [isPreviewing, setIsPreviewing] = useState(false);
  const isPreview = readOnly || isPreviewing;
  const setIsPreview = setIsPreviewing;
  const isPublished = status === "published";
  // The indicators a published template already has: their unit and direction are fixed.
  const [lockedIds] = useState(
    () =>
      new Set(
        isPublished
          ? (initialTemplate?.indicators ?? []).map((item) => item.id)
          : [],
      ),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  // Ids are counted, not random, so the server and the browser render the same ones.
  const nextIndicator = useRef(template.indicators.length + 1);
  useUnsavedChangesWarning(isDirty);

  // Next keeps the state of a page you leave, and shows it again when you return.
  // Start again from the saved template (or a blank one) whenever the user leaves.
  const startOver = useCallback(() => {
    setTemplate(startingTemplate);
    nextIndicator.current = startingTemplate.indicators.length + 1;
    setValidationIntent(null);
    setIsPreviewing(false);
    setIsDirty(false);
    setIsLeaving(false);
  }, [startingTemplate]);
  useEffect(() => startOver, [startOver]);

  // Stable between renders, so the summary takes focus once per error, not per keystroke.
  const errors = useMemo<ErrorSummaryItem[]>(
    () => [
      ...(submitError ? [{ fieldId: FORM_ID, message: submitError }] : []),
    ],
    [submitError],
  );

  function update(changes: Partial<KpiGoalTemplate>) {
    setTemplate({ ...template, ...changes });
    setIsDirty(true);
    onEdit?.();
  }

  function updateIndicator(id: string, changes: Partial<Indicator>) {
    update({
      indicators: template.indicators.map((item) =>
        item.id === id ? applyChanges(item, changes) : item,
      ),
    });
  }

  function placeIndicator(from: string, to: string) {
    const ids = template.indicators.map((item) => item.id);
    update({ indicators: arrayMove(template.indicators, ids.indexOf(from), ids.indexOf(to)) });
  }

  function duplicateIndicator(id: string) {
    const copyId = `indicator-${nextIndicator.current++}`;
    update({
      indicators: template.indicators.flatMap((item) => (item.id === id ? [item, copyIndicator(item, copyId)] : [item])),
    });
  }

  const messages =
    validationIntent && !isPreview
      ? kpiTemplateErrors({ template, positions, lockedIds, intent: validationIntent })
      : {};

  function save(intent: SaveIntent) {
    setValidationIntent(intent);
    const [first] = Object.keys(kpiTemplateErrors({ template, positions, lockedIds, intent }));
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    onSave({ ...template, name: template.name.trim() }, intent);
  }

  function addIndicator() {
    const id = `indicator-${nextIndicator.current++}`;
    update({ indicators: [...template.indicators, newIndicator(id)] });
  }

  function removeIndicator(id: string) {
    update({ indicators: template.indicators.filter((item) => item.id !== id) });
  }

  return (
    // The header stays in place and the form scrolls under it, as in the behavioral builder.
    <div className="grid w-full min-w-0 content-start pinned:flex pinned:h-full pinned:flex-col">
      <div data-slot="record-header" className="grid min-w-0 gap-1 border-b border-border px-pms-gutter pt-4 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={backHref}
            className="inline-flex min-h-pms-touch w-fit items-center gap-1 rounded-pms-control text-pms-label text-primary"
            onClick={(event) => {
              if (!isDirty) return;
              event.preventDefault();
              setIsLeaving(true);
            }}
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            {status && !readOnly ? "Back to Template Details" : "Back to KPI Goal Templates"}
          </Link>
          {statusLine}
        </div>
        <PageHeader
          title={
            readOnly
              ? "KPI Goal Template Details"
              : isPreview
                ? "KPI Goal Template Preview"
                : status
                  ? "Edit KPI Goal Template"
                  : "KPI Goal Template Builder"
          }
          description={
            isPreview && !readOnly
              ? "Preview the quantitative assessment indicators."
              : "Configure measurable performance outcomes and explicit scoring criteria."
          }
          actions={
            readOnly ? (
              headerActions
            ) : (
              <TemplateEditorActions
                isPreview={isPreview}
                isPublished={isPublished}
                isPending={isPending}
                onPreview={setIsPreview}
                onSave={save}
              />
            )
          }
        />
      </div>
      <div className="relative min-w-0 px-pms-gutter pinned:min-h-0 pinned:flex-1 pinned:overflow-y-auto">
        <form
          id={FORM_ID}
          noValidate
          className="mx-auto grid w-full min-w-0 max-w-pms-form gap-4 py-6"
          onSubmit={(event) => event.preventDefault()}
        >
          <ErrorSummary errors={errors} />
          <KpiBasicInformation
            template={template}
            positions={positions}
            isPreview={isPreview}
            messages={messages}
            onChange={update}
          />
          <KpiIndicatorList
            template={template}
            isPreview={isPreview}
            isReadOnly={readOnly}
            lockedIds={lockedIds}
            messages={messages}
            onChange={updateIndicator}
            onPlace={placeIndicator}
            onDuplicate={duplicateIndicator}
            onRemove={removeIndicator}
            onAdd={addIndicator}
          />
        </form>
      </div>
      <UnsavedChangesDialog
        open={isLeaving}
        onStay={() => setIsLeaving(false)}
        onLeave={() => {
          startOver();
          router.push(backHref);
        }}
      />
    </div>
  );
}
