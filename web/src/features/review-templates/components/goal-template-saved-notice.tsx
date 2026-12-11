import { CircleCheckIcon } from "lucide-react";

import { SavedToast } from "@/components/molecules/saved-toast";

// One element for every render, so the toast is not added again.
const CHECK = (
  <CircleCheckIcon data-notice="check" aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(color:--pms-review-complete-ink)" />
);

/** The design tints a template notice: green once it is published, amber for a draft. */
const SAVED = {
  draft: {
    type: "template-draft",
    title: "Successfully Saved!",
    description: "The template has been successfully saved as a draft.",
  },
  published: {
    type: "template-published",
    icon: CHECK,
    title: "Successfully Published!",
    description: "The template has been successfully published.",
  },
  updated: {
    type: "template-published",
    icon: CHECK,
    title: "Successfully Updated!",
    description: "The template has been successfully updated. Cycles that already use it keep their version.",
  },
  publish_failed: {
    type: "error",
    title: "Saved as a draft, not published",
    description: "The template was saved, but publishing it failed. It stays a draft.",
  },
} as const;

/** What happened to the template the user just saved. `saved` is the `?saved=` flag. */
export function GoalTemplateSavedNotice({
  saved,
}: {
  saved: string | string[] | undefined;
}) {
  // `in` would also accept inherited keys such as "toString".
  if (typeof saved !== "string" || !Object.hasOwn(SAVED, saved)) return null;

  return <SavedToast flag={saved} {...SAVED[saved as keyof typeof SAVED]} />;
}
