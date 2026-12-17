import type { GoalTemplateDetailResponseDto } from "@pms/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoalTemplateDetailsView } from "@/features/review-templates/components/goal-template-details-view";
import { GoalTemplateEditForm } from "@/features/review-templates/components/goal-template-edit-form";
import {
  publishGoalTemplate,
  saveGoalTemplateEdits,
} from "@/features/review-templates/services/manage-goal-template";

vi.mock("@/features/review-templates/services/manage-goal-template", () => ({
  publishGoalTemplate: vi.fn(),
  saveGoalTemplateEdits: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ID = (suffix: string) => `3f2504e0-4f89-41d3-9a0c-0305e82c33${suffix}`;
const POSITIONS = [{ value: "Software Engineer", label: "Software Engineer" }];

function detail(status: "draft" | "published" = "draft"): GoalTemplateDetailResponseDto {
  return {
    template: {
      templateId: ID("01"),
      position: "Software Engineer",
      company: "Mayon Consolidated Inc.",
      name: "Engineering Performance Goals",
      description: "Position targets",
      status,
      currentVersion: 1,
      publishedBy: null,
      publishedAt: null,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-05T00:00:00.000Z",
    },
    version: null,
    indicators: [
      {
        indicatorId: ID("03"),
        versionId: ID("02"),
        name: "Delivery rate",
        description: null,
        unit: "Percentage",
        target: 90,
        direction: "higher_is_better",
        weight: 100,
        scoreTargetMet: 5,
        scoreBelowTarget: 3.5,
        matrixKind: "none",
        matrixTitle: null,
        scaleBound: null,
        useForScoring: false,
        sortOrder: null,
      },
    ],
    scales: [],
    matrixRows: [],
    matrixColumns: [],
    matrixCells: [],
  };
}

beforeEach(() => {
  vi.mocked(saveGoalTemplateEdits).mockReset().mockResolvedValue({ message: "" });
  vi.mocked(publishGoalTemplate).mockReset().mockResolvedValue({ message: "" });
});

describe("KPI edit form, Publish Template", () => {
  it("publishes the edited draft in one click", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateEditForm detail={detail("draft")} positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Publish Template" }));

    expect(saveGoalTemplateEdits).toHaveBeenCalledExactlyOnceWith(ID("01"), expect.anything(), "publish");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("still asks before Update Template, and sends the update intent once the user confirms", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateEditForm detail={detail("published")} positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Update Template" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Update this template?" });
    expect(dialog.textContent).toContain("Your changes will be published as version 2. Review cycles already using version 1 won't change.");
    expect(saveGoalTemplateEdits).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Update Template" }));

    expect(saveGoalTemplateEdits).toHaveBeenCalledWith(ID("01"), expect.anything(), "update");
  });

  it("saves a draft without asking", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateEditForm detail={detail("draft")} positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(saveGoalTemplateEdits).toHaveBeenCalledWith(ID("01"), expect.anything(), "draft");
  });
});

describe("KPI details view, Publish Template", () => {
  it("publishes once across rapid clicks and allows retry after a refusal", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<{ message: string }>();
    vi.mocked(publishGoalTemplate).mockReturnValueOnce(pending.promise);
    render(<GoalTemplateDetailsView detail={detail("draft")} positions={POSITIONS} />);
    const publish = screen.getByRole("button", { name: "Publish Template" });

    act(() => {
      fireEvent.click(publish);
      fireEvent.click(publish);
    });

    expect(publishGoalTemplate).toHaveBeenCalledExactlyOnceWith(ID("01"));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(publish).toBeDisabled();
    await user.click(publish);
    expect(publishGoalTemplate).toHaveBeenCalledTimes(1);

    await act(async () => pending.resolve({ message: "The template could not be published." }));

    expect(screen.getByRole("alert")).toHaveTextContent("The template could not be published.");
    expect(publish).toBeEnabled();
    await user.click(publish);
    expect(publishGoalTemplate).toHaveBeenCalledTimes(2);
  });
});

describe("KPI details, no Archive", () => {
  it.each(["draft", "published"] as const)("offers no Archive for a %s template", (status) => {
    render(<GoalTemplateDetailsView detail={detail(status)} positions={POSITIONS} />);

    expect(screen.queryByRole("button", { name: "Archive" })).toBeNull();
  });
});

it("opens KPI history beside the details and shows an unpublished version first", async () => {
  const user = userEvent.setup();
  const currentDetail = detail("published");
  const versions = [
    { version: 1, publishedAt: "2025-01-01T04:00:00Z", publishedByName: "Past publisher", isCurrent: false },
    { version: 2, publishedAt: null, publishedByName: null, isCurrent: true },
  ];
  const view = render(<GoalTemplateDetailsView detail={currentDetail} positions={POSITIONS} versions={versions} />);

  await user.click(screen.getByRole("button", { name: "History" }));
  const panel = screen.getByRole("complementary", { name: "Version History" });
  expect(within(panel).getAllByRole("heading").map((heading) => heading.textContent)).toEqual([
    "Version History", "Not published", "Older",
  ]);
  const [current, older] = within(panel).getAllByRole("link");
  expect(current).toHaveAccessibleName(/Version 2/);
  expect(current).toHaveAttribute("aria-current", "page");
  expect(within(current!).queryByText(/AM|PM|Jan 1/)).toBeNull();
  expect(older).toHaveAttribute("href", `/reviews/templates/kpi-goal-template/${ID("01")}?version=1`);
  expect(within(older!).getByText("Jan 1")).toBeVisible();
  expect(screen.getByRole("link", { name: "Edit Template" })).toBeVisible();

  const olderDetail = { ...currentDetail, indicators: [{ ...currentDetail.indicators[0]!, name: "Previous delivery rate" }] };
  view.rerender(<GoalTemplateDetailsView detail={olderDetail} positions={POSITIONS} versions={versions} shownVersion={1} />);
  expect(screen.getByRole("complementary", { name: "Version History" })).toBe(panel);
  expect(screen.getByText("Previous delivery rate")).toBeVisible();
  expect(screen.queryByRole("link", { name: "Edit Template" })).not.toBeInTheDocument();
});
