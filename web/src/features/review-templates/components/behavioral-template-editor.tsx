"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { BackLink } from "@/components/molecules/back-link";
import { ErrorSummary, type ErrorSummaryItem } from "@/components/molecules/error-summary";
import { PageHeader } from "@/components/molecules/page-header";
import { UnsavedChangesDialog } from "@/components/molecules/unsaved-changes-dialog";
import { BehavioralPalette } from "@/features/review-templates/components/behavioral-palette";
import { BehavioralSectionEditor } from "@/features/review-templates/components/behavioral-section-editor";
import { BehavioralSortable } from "@/features/review-templates/components/behavioral-sortable";
import { BehavioralTemplateInformation } from "@/features/review-templates/components/behavioral-template-information";
import { BehavioralTemplatePreview } from "@/features/review-templates/components/behavioral-template-preview";
import { TemplateEditorActions } from "@/features/review-templates/components/template-editor-actions";
import { FORM_ID, NAME_ID, findErrors } from "@/features/review-templates/services/behavioral-template-errors";
import {
  addQuestion,
  addSection,
  moveCard,
  moveItem,
  newBehavioralTemplate,
  type BehavioralTemplate,
  type BuilderTarget,
  type Section,
} from "@/features/review-templates/services/behavioral-template-state";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";

interface BehavioralTemplateEditorProps {
  backHref: string;
  initialTemplate?: BehavioralTemplate;
  onSave: (template: BehavioralTemplate, intent: "draft" | "publish" | "update") => void;
  /** A failure that the server reports after a save, shown in the error summary. */
  submitError?: string;
  /** Called when the user edits the template, so the caller can clear its message. */
  onEdit?: () => void;
  isPending?: boolean;
  /** "edit" opens an existing template: the back link goes to its details page. */
  mode?: "create" | "edit";
  /** A published template offers Update Template, which publishes its next version, and no draft buttons. */
  status?: "draft" | "published";
}


export function BehavioralTemplateEditor({
  backHref,
  initialTemplate,
  onSave,
  submitError = "",
  onEdit,
  isPending = false,
  mode = "create",
  status = "draft",
}: BehavioralTemplateEditorProps) {
  const router = useRouter();
  // The template the page opened with, kept so the page can start over from it.
  const [startingTemplate] = useState<BehavioralTemplate>(
    () => initialTemplate ?? newBehavioralTemplate(),
  );
  const [template, setTemplate] = useState<BehavioralTemplate>(startingTemplate);
  const [formErrors, setFormErrors] = useState<ErrorSummaryItem[]>([]);
  const [isPreview, setIsPreview] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  useUnsavedChangesWarning(isDirty);
  // The card chosen last, by focus or by a click: the menu adds after it.
  const [target, setTarget] = useState<BuilderTarget | null>(null);
  const chooseCard = (card: BuilderTarget) =>
    setTarget((current) => (current?.sectionId === card.sectionId && current.questionId === card.questionId ? current : card));
  // A field to show: what the menu added, or the first problem of a save. A new object asks again.
  const [shownField, setShownField] = useState<{ id: string } | null>(null);
  useEffect(() => {
    const field = shownField ? document.getElementById(shownField.id) : null;
    field?.focus();
    // In the middle, so the rest of its card shows too. jsdom has no scrollIntoView.
    field?.scrollIntoView?.({ block: "center" });
  }, [shownField]);

  // Next keeps the state of a page you leave, and shows it again when you return.
  // Start again from the saved template (or a blank one) whenever the user leaves.
  const startOver = useCallback(() => {
    setTemplate(startingTemplate);
    setFormErrors([]);
    setIsPreview(false);
    setIsDirty(false);
    setIsLeaving(false);
    setShownField(null);
    setTarget(null);
  }, [startingTemplate]);
  useEffect(() => startOver, [startOver]);

  // What the last save found and is still wrong: a fixed field drops its message, and a card
  // added since then shows none.
  const stillWrong = formErrors.length
    ? findErrors(template).filter((now) => formErrors.some((found) => found.fieldId === now.fieldId && found.message === now.message))
    : [];
  const errorOf = (fieldId: string) =>
    stillWrong
      .filter((error) => error.fieldId === fieldId)
      .map((error) => error.message)
      .join(" ") || undefined;
  // The box on top is for what belongs to no field. Stable, so it takes the focus once.
  const formWide = `${errorOf(FORM_ID) ?? ""} ${submitError}`.trim();
  const errors = useMemo<ErrorSummaryItem[]>(() => (formWide ? [{ fieldId: FORM_ID, message: formWide }] : []), [formWide]);

  function update(changes: Partial<BehavioralTemplate>) {
    setTemplate({ ...template, ...changes });
    setIsDirty(true);
    onEdit?.();
  }

  function updateSection(id: string, changes: Partial<Section>) {
    update({
      sections: template.sections.map((section) =>
        section.id === id ? { ...section, ...changes } : section,
      ),
    });
  }

  function add(added: { id: string; sections: Section[] }, field: "section" | "question") {
    update({ sections: added.sections });
    setShownField({ id: `${field}-${added.id}` });
  }


  function drop(from: BuilderTarget, to: BuilderTarget) {
    const sections = moveCard(template.sections, from, to);
    if (sections !== template.sections) update({ sections });
  }

  const isPublished = status === "published";

  function save(intent: "draft" | "publish" | "update") {
    const found = findErrors(template);
    setFormErrors(found);
    if (!found.length) onSave(template, intent);
    else if (found[0]!.fieldId !== FORM_ID) setShownField({ id: found[0]!.fieldId });
  }

  if (isPreview) return <BehavioralTemplatePreview template={template} onBack={() => setIsPreview(false)} />;

  const heading = mode === "edit" ? "Edit Behavioral Assessment Template" : "Create Behavioral Assessment Template";
  const purpose =
    mode === "edit"
      ? isPublished
        ? "Change the template. The update publishes the next version."
        : "Change the draft, then save it or publish it."
      : "Build a reusable form with clear questions and consistent rating labels.";

  return (
    // The header stays in place. On a wide screen the form scrolls beside the menu, which stays too.
    <div className="fade-reveal grid w-full min-w-0 gap-6 px-pms-gutter pt-6 pinned:flex pinned:h-full pinned:flex-col pinned:gap-4">
      <div data-slot="record-header" className="grid min-w-0 gap-1">
        <BackLink
          href={backHref}
          label={mode === "edit" ? "Back to Template Details" : "Back to Behavioral Assessment Templates"}
          onClick={(event) => {
            if (!isDirty) return;
            event.preventDefault();
            setIsLeaving(true);
          }}
        />
        <PageHeader
          title={heading}
          description={purpose}
          actions={
            <TemplateEditorActions
              isPublished={isPublished}
              isPending={isPending}
              onPreview={() => setIsPreview(true)}
              onSave={save}
            />
          }
        />
      </div>
      <div
        data-slot="builder-body"
        className="flex min-w-0 flex-col gap-4 pinned:min-h-0 pinned:flex-1 pinned:overflow-y-auto split:grid split:grid-cols-[minmax(0,1fr)_var(--container-pms-palette)] split:grid-rows-[minmax(0,1fr)] split:overflow-hidden"
      >
        <form
          id={FORM_ID}
          noValidate
          className="relative grid min-w-0 shrink-0 content-start gap-4 pb-6 split:min-h-0 split:overflow-y-auto split:pr-1.5 split:pl-1.5"
          onSubmit={(event) => event.preventDefault()}
        >
          <ErrorSummary errors={errors} />
          <BehavioralTemplateInformation template={template} nameError={errorOf(NAME_ID)} onChange={update} />

          <BehavioralSortable sections={template.sections} onMove={drop}>
            {template.sections.map((section, sectionIndex) => (
              <BehavioralSectionEditor
                key={section.id}
                section={section}
                index={sectionIndex}
                sectionCount={template.sections.length}
                onChange={(changes) => updateSection(section.id, changes)}
                onMove={(by) => update({ sections: moveItem(template.sections, sectionIndex, by) })}
                onDelete={() => update({ sections: template.sections.filter((item) => item.id !== section.id) })}
                onChooseCard={chooseCard}
                chosen={target?.sectionId === section.id ? target : null}
                errorOf={errorOf}
              />
            ))}
          </BehavioralSortable>
        </form>
        <BehavioralPalette
          onAddSection={() => add(addSection(template.sections, target), "section")}
          onAddQuestion={(type) => add(addQuestion(template.sections, target, type), "question")}
        />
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
