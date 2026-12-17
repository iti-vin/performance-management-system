import type { BehavioralTemplateTreeResponseDto } from "@pms/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BehavioralTemplateDetailsView } from "@/features/review-templates/components/behavioral-template-details-view";
import { publishBehavioralTemplate } from "@/features/review-templates/services/manage-behavioral-template";

vi.mock("@/features/review-templates/services/manage-behavioral-template", () => ({
  publishBehavioralTemplate: vi.fn(),
  saveBehavioralTemplateEdits: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const id = (n: number) => `3f2504e0-4f89-41d3-9a0c-0305e82c33${String(n).padStart(2, "0")}`;
const PATH = "/reviews/templates/behavioral-assessment-template";

function tree(status: "draft" | "published" = "draft"): BehavioralTemplateTreeResponseDto {
  return {
    template: {
      templateId: id(1),
      company: "Mayon Consolidated Inc.",
      name: "Quarterly Performance Review",
      description: "Reflect on behaviors.",
      category: "general_performance",
      reviewType: "hr",
      status,
      currentVersion: 1,
      publishedBy: null,
      publishedAt: null,
      createdAt: "2026-11-24T06:00:00.000Z",
      updatedAt: "2026-11-24T06:00:00.000Z",
    },
    version: null,
    sections: [{ sectionId: id(10), versionId: id(2), title: "Job Performance", sortOrder: 0 }],
    questions: [
      { questionId: id(21), sectionId: id(10), prompt: "Meets deadlines?", questionType: "rating_scale", isRequired: true, allowNotObserved: true, sortOrder: 0 },
      { questionId: id(22), sectionId: id(10), prompt: "How often?", questionType: "multiple_choice", isRequired: true, allowNotObserved: null, sortOrder: 1 },
    ],
    options: [
      { optionId: id(31), questionId: id(22), label: "Daily" },
      { optionId: id(32), questionId: id(22), label: "Weekly" },
    ],
  };
}

/** A second section, with a written question that is optional. */
function twoSections(): BehavioralTemplateTreeResponseDto {
  const given = tree();
  return {
    ...given,
    sections: [...given.sections, { sectionId: id(11), versionId: id(2), title: "Growth", sortOrder: 1 }],
    questions: [
      ...given.questions,
      { questionId: id(23), sectionId: id(11), prompt: "What will you improve?", questionType: "paragraph", isRequired: false, allowNotObserved: null, sortOrder: 0 },
    ],
  };
}

beforeEach(() => {
  vi.mocked(publishBehavioralTemplate).mockReset().mockResolvedValue({ message: "" });
});

describe("BehavioralTemplateDetailsView", () => {
  it("is headed Behavioral Assessment Template Details, with the version and the category under it", () => {
    render(<BehavioralTemplateDetailsView tree={tree("published")} />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Behavioral Assessment Template Details");
    expect(screen.getByText("Version 1 · General Performance")).toBeTruthy();
    expect(screen.getByRole("link", { name: /back to behavioral assessment templates/i }).getAttribute("href")).toBe(PATH);
  });

  it("reads the shown version, and Others for a template with no category", () => {
    const given = tree("published");
    render(<BehavioralTemplateDetailsView tree={{ ...given, template: { ...given.template, category: null } }} shownVersion={3} />);

    expect(screen.getByText("Version 3 · Others")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /^edit/i })).toBeNull();
  });

  it("puts the name and the description in a card of their own, with no review type line", () => {
    render(<BehavioralTemplateDetailsView tree={tree()} />);

    const card = screen.getByRole("region", { name: "Quarterly Performance Review" });
    expect(within(card).getByRole("heading", { level: 2, name: "Quarterly Performance Review" })).toBeTruthy();
    expect(within(card).getByText("Reflect on behaviors.")).toBeTruthy();
    expect(within(card).queryByText("HR review")).toBeNull();
    expect(within(card).queryByText("Meets deadlines?")).toBeNull();
  });

  it("numbers each section, counts its questions, and starts the question chips again in each one", () => {
    render(<BehavioralTemplateDetailsView tree={twoSections()} />);

    const first = screen.getByRole("region", { name: "Job Performance" });
    const second = screen.getByRole("region", { name: "Growth" });
    expect(within(first).getByText("01")).toBeTruthy();
    expect(within(first).getByText("2 questions")).toBeTruthy();
    expect(within(first).getByText("Question 1")).toBeTruthy();
    expect(within(first).getByText("Question 2")).toBeTruthy();
    expect(within(second).getByText("02")).toBeTruthy();
    expect(within(second).getByText("1 question")).toBeTruthy();
    expect(within(second).getByText("Question 1")).toBeTruthy();
    expect(within(second).queryByText("Question 2")).toBeNull();
  });

  it("shows a rating question as the five steps, and Not Observed when it is allowed", () => {
    const { unmount } = render(<BehavioralTemplateDetailsView tree={tree()} />);

    const steps = within(screen.getByRole("list", { name: "Rating scale" })).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual(["1Never", "2Rarely", "3Sometimes", "4Often", "5Always", "Not Observed"]);

    unmount();
    const given = tree();
    render(<BehavioralTemplateDetailsView tree={{ ...given, questions: [{ ...given.questions[0]!, allowNotObserved: false }], options: [] }} />);
    expect(within(screen.getByRole("list", { name: "Rating scale" })).getAllByRole("listitem")).toHaveLength(5);
  });

  it("lists the options of a multiple choice question, and says what a written answer holds", () => {
    render(<BehavioralTemplateDetailsView tree={twoSections()} />);

    const options = within(screen.getByRole("list", { name: "Options" })).getAllByRole("listitem");
    expect(options.map((option) => option.textContent)).toEqual(["Daily", "Weekly"]);
    expect(screen.getByText("Paragraph answer")).toBeTruthy();
  });

  it("marks a required question, and no other one", () => {
    render(<BehavioralTemplateDetailsView tree={twoSections()} />);

    const required = screen.getByText("Meets deadlines?");
    expect(within(required.parentElement!).getByText("(required)")).toBeTruthy();
    const optional = screen.getByText("What will you improve?");
    expect(within(optional.parentElement!).queryByText("(required)")).toBeNull();
  });

  it("keeps the history action in the header and the panel beside the scrollable cards", () => {
    render(<BehavioralTemplateDetailsView tree={tree("published")} versions={[
      { version: 1, publishedAt: null, publishedByName: null, isCurrent: true },
    ]} />);

    const header = screen.getByRole("heading", { level: 1 }).closest('[data-slot="record-header"]') as HTMLElement;
    expect(header).toHaveClass("flex", "justify-between");
    expect(within(header).getByRole("link", { name: /back to behavioral assessment templates/i })).toBeVisible();
    expect(within(header).getByRole("link", { name: "Edit Template" })).toBeVisible();
    expect(header.closest(".max-w-pms-detail, .max-w-pms-form")).toBeNull();
    fireEvent.click(within(header).getByRole("button", { name: "History" }));

    const body = screen.getByRole("region", { name: "Template details" });
    const details = within(body).getByRole("region", { name: "Quarterly Performance Review" });
    const panel = screen.getByRole("complementary", { name: "Version History" });
    expect(details.closest('[data-slot="record-body"]')).toHaveClass("mx-auto", "w-full", "max-w-pms-detail");
    expect(body).toHaveAttribute("data-slot", "pinned-body");
    expect(body).not.toContainElement(panel);
    expect(body.parentElement?.nextElementSibling).toBe(panel);
    expect(header).not.toContainElement(body);
  });

  it("has no control to answer with: a details page is read only", () => {
    render(<BehavioralTemplateDetailsView tree={twoSections()} />);

    for (const role of ["textbox", "combobox", "radio", "checkbox"]) {
      expect(screen.queryByRole(role)).toBeNull();
    }
  });

  it("offers Edit Draft and Publish Template for a draft", () => {
    render(<BehavioralTemplateDetailsView tree={tree("draft")} />);

    expect(screen.getByText("Draft")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Edit Draft" }).getAttribute("href")).toBe(`${PATH}/${id(1)}/edit`);
    expect(screen.getByRole("button", { name: "Publish Template" })).toBeTruthy();
  });

  it("offers Edit Template for a published template: the edit publishes its next version", () => {
    render(<BehavioralTemplateDetailsView tree={tree("published")} />);

    // The status is said only when it is not the normal one: a draft.
    expect(screen.queryByText("Published")).toBeNull();
    expect(screen.getByRole("link", { name: "Edit Template" }).getAttribute("href")).toBe(`${PATH}/${id(1)}/edit`);
    expect(screen.queryByRole("button", { name: "Publish Template" })).toBeNull();
    expect(screen.queryByText(/cannot be edited/i)).toBeNull();
  });

  it("publishes the shown draft in one click", async () => {
    const user = userEvent.setup();
    render(<BehavioralTemplateDetailsView tree={tree("draft")} />);

    await user.click(screen.getByRole("button", { name: "Publish Template" }));

    expect(publishBehavioralTemplate).toHaveBeenCalledExactlyOnceWith(id(1));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows the reason when the API refuses to publish", async () => {
    vi.mocked(publishBehavioralTemplate).mockResolvedValue({ message: "The template is already published." });
    const user = userEvent.setup();
    render(<BehavioralTemplateDetailsView tree={tree("draft")} />);

    await user.click(screen.getByRole("button", { name: "Publish Template" }));

    // Beside the header that holds the button: in the scrolled body it can be out of sight.
    const reason = await screen.findByText("The template is already published.");
    expect(screen.getByRole("region", { name: "Template details" }).contains(reason)).toBe(false);
  });
});

describe("BehavioralTemplateDetailsView, no Archive", () => {
  it.each(["draft", "published"] as const)("offers no Archive for a %s template", (status) => {
    render(<BehavioralTemplateDetailsView tree={tree(status)} />);

    expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  });
});
