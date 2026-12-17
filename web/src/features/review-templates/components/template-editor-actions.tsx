import { EyeIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

interface TemplateEditorActionsProps {
  isPublished: boolean;
  isPending: boolean;
  onPreview: () => void;
  onSave: (intent: "draft" | "publish" | "update") => void;
}

/** The Preview and save buttons in the header of a template builder. */
export function TemplateEditorActions({
  isPublished,
  isPending,
  onPreview,
  onSave,
}: TemplateEditorActionsProps) {
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="min-h-pms-touch"
        onClick={onPreview}
      >
        <EyeIcon aria-hidden="true" data-icon="inline-start" />
        Preview
      </Button>
      {!isPublished && (
        <Button
          type="button"
          variant="outline"
          className="min-h-pms-touch"
          disabled={isPending}
          onClick={() => onSave("draft")}
        >
          Save as Draft
        </Button>
      )}
      <Button
        type="button"
        className="min-h-pms-touch"
        disabled={isPending}
        onClick={() => onSave(isPublished ? "update" : "publish")}
      >
        {isPublished ? "Update Template" : "Publish Template"}
      </Button>
    </>
  );
}
