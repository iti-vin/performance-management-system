import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/toast";
import { GoalTemplateSavedNotice } from "@/features/review-templates/components/goal-template-saved-notice";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/templates" }));

const renderNotice = (saved: string | string[] | undefined) =>
  render(
    <Toaster>
      <GoalTemplateSavedNotice saved={saved} />
    </Toaster>,
  );

beforeEach(() => {
  replace.mockReset();
  window.history.replaceState(null, "", "/templates");
});

describe("GoalTemplateSavedNotice", () => {
  it.each([
    ["draft", "Successfully Saved!", "The template has been successfully saved as a draft.", "status"],
    ["published", "Successfully Published!", "The template has been successfully published.", "status"],
    ["updated", "Successfully Updated!", "The template has been successfully updated. Cycles that already use it keep their version.", "status"],
    ["publish_failed", "Saved as a draft, not published", "The template was saved, but publishing it failed. It stays a draft.", "alert"],
  ])("shows a toast after a %s save", async (saved, title, description, role) => {
    renderNotice(saved);

    await waitFor(() => expect(screen.getByRole(role)).toHaveTextContent(title));
    expect(screen.getByRole(role)).toHaveTextContent(description);
    expect(screen.getByRole(role)).toHaveAttribute("data-slot", "toast");
  });

  it.each([
    ["draft", "template-draft", false],
    ["published", "template-published", true],
    ["updated", "template-published", true],
    ["publish_failed", "error", false],
  ])("tints a %s notice as %s", async (saved, type, hasCheck) => {
    renderNotice(saved);

    const toast = await waitFor(() => screen.getByRole(type === "error" ? "alert" : "status"));
    expect(toast).toHaveAttribute("data-type", type);
    expect(toast.querySelector("[data-notice=check]") !== null).toBe(hasCheck);
  });

  it("takes the flag out of the address, and keeps the other parameters", async () => {
    window.history.replaceState(null, "", "/templates?tab=draft&saved=draft");

    renderNotice("draft");

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/templates?tab=draft", { scroll: false }));
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, "", "other", "archived", "toString", ["draft", "published"]])("says nothing for %j", async (saved) => {
    renderNotice(saved);

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByText(/successfully|not published/i)).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });
});
