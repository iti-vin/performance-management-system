import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GoalTemplateCreateForm } from "@/features/review-templates/components/goal-template-create-form";
import { GoalTemplateNotice } from "@/features/review-templates/components/goal-template-notice";
import { KpiGoalTemplateEditor } from "@/features/review-templates/components/kpi-goal-template-editor";
import { noMatrix } from "@/features/review-templates/services/indicator-matrix";
import { createGoalTemplate } from "@/features/review-templates/services/create-goal-template";

vi.mock("@/features/review-templates/services/create-goal-template", () => ({
  createGoalTemplate: vi.fn(),
}));

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const POSITIONS = [{ value: "12", label: "Engineering Manager" }];
const BACK = "/reviews/templates/kpi-goal-template";

const BLANK_INDICATOR = {
  id: "i-1",
  name: "",
  description: "",
  unit: "",
  direction: "higher_is_better" as const,
  target: "",
  weight: "",
  scoreMet: "",
  scoreBelow: "",
  matrix: noMatrix(),
  borders: ["90", "100", "110", "120"] as [string, string, string, string],
  isOtherScoring: false,
};
const VALID_INDICATOR = {
  ...BLANK_INDICATOR,
  name: "Delivery rate",
  unit: "Percentage",
  target: "90",
  weight: "100",
  scoreMet: "5",
  scoreBelow: "2",
};

beforeEach(() => {
  push.mockReset();
  vi.mocked(createGoalTemplate).mockReset();
});

describe("GoalTemplateCreateForm", () => {
  it("opens as the design: header actions and one empty indicator with the five levels", () => {
    render(<GoalTemplateCreateForm positions={POSITIONS} />);

    expect(screen.getByRole("heading", { level: 1, name: "KPI Goal Template Builder" })).toBeTruthy();
    for (const name of ["Preview", "Save as Draft", "Publish Template"]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
    expect(screen.getByRole("group", { name: "Indicator 1" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Indicator 2" })).toBeNull();
    expect((screen.getByLabelText(/^Weight/) as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText(/^Target Value/) as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Outstanding from") as HTMLInputElement).value).toBe("120");
    expect((screen.getByLabelText("Approaching from") as HTMLInputElement).value).toBe("90");
    expect(screen.getByLabelText("Unsatisfactory from")).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Higher" })).toBeChecked();
    expect(screen.queryByLabelText(/score when target is/i)).toBeNull();
  });

  it("shows Basic Information: the template name, the description, and the position", () => {
    render(<GoalTemplateCreateForm positions={POSITIONS} />);

    const basic = within(screen.getByRole("group", { name: "Basic Information" }));
    expect(basic.getByLabelText(/^Template Name/)).toBeTruthy();
    expect(basic.getByLabelText(/^Description/)).toBeTruthy();
    expect(basic.getByRole("combobox", { name: /applicable position/i })).toBeTruthy();
  });

  const nameIn = (position: number) =>
    (within(screen.getByRole("group", { name: `Indicator ${position}` })).getByLabelText(/^Indicator Name/) as HTMLInputElement).value;

  it("adds and deletes indicators", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Add indicator" }));
    expect(screen.getByRole("group", { name: "Indicator 2" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Delete indicator 2" }));
    expect(screen.queryByRole("group", { name: "Indicator 2" })).toBeNull();
  });

  it("duplicates an indicator below itself, and moves indicators up and down", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);
    await user.type(screen.getByLabelText(/^Indicator Name/), "Delivery");
    await user.click(screen.getByRole("button", { name: "Add indicator" }));
    await user.type(within(screen.getByRole("group", { name: "Indicator 2" })).getByLabelText(/^Indicator Name/), "Quality");

    await user.click(screen.getByRole("button", { name: "Duplicate indicator 1" }));
    expect([nameIn(1), nameIn(2), nameIn(3)]).toEqual(["Delivery", "Delivery", "Quality"]);

    expect(screen.getByRole("button", { name: "Move indicator 1 up" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move indicator 3 up" }));
    expect([nameIn(1), nameIn(2), nameIn(3)]).toEqual(["Delivery", "Quality", "Delivery"]);
  });

  it("moves the levels with the target and direction until a level is edited", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);
    const level = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
    const target = screen.getByLabelText(/^Target Value/);

    await user.clear(target);
    await user.type(target, "50");
    expect(level("Outstanding from").value).toBe("60");

    await user.click(screen.getByRole("radio", { name: "Lower" }));
    expect(level("Outstanding up to").value).toBe("40");

    await user.clear(level("Outstanding up to"));
    await user.type(level("Outstanding up to"), "30");
    expect(level("Above Target from").value).toBe("30");
    await user.clear(target);
    await user.type(target, "80");
    expect(level("Outstanding up to").value).toBe("30");
  });

  // One number sits between two levels. Only one of its two boxes takes input: with both open,
  // typing in one filled the other and read as autofill.
  it("lets each number be typed in one box only, and shows its copy as disabled", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);
    const openBoxes = (names: string[]) => names.filter((name) => !(screen.getByLabelText(name) as HTMLInputElement).disabled);
    const higher = [
      "Outstanding from",
      "Above Target from",
      "Above Target to",
      "On Target from",
      "On Target to",
      "Approaching from",
      "Approaching to",
      "Unsatisfactory from",
      "Unsatisfactory to",
    ];

    expect(openBoxes(higher)).toEqual(["Outstanding from", "Above Target from", "On Target from", "Approaching from"]);
    await user.clear(screen.getByLabelText("Approaching from"));
    await user.type(screen.getByLabelText("Approaching from"), "85");
    expect((screen.getByLabelText("Unsatisfactory to") as HTMLInputElement).value).toBe("85");

    await user.click(screen.getByRole("radio", { name: "Lower" }));
    const lower = [
      "Outstanding up to",
      "Above Target from",
      "Above Target to",
      "On Target from",
      "On Target to",
      "Approaching from",
      "Approaching to",
      "Unsatisfactory from",
    ];
    expect(openBoxes(lower)).toEqual(["Outstanding up to", "Above Target to", "On Target to", "Approaching to"]);
  });

  it("shows the total weight with the Performance Indicators heading, above the indicators", () => {
    render(<GoalTemplateCreateForm positions={POSITIONS} />);
    const isBefore = (first: Node, second: Node) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
    const heading = screen.getByRole("heading", { name: "Performance Indicators" });
    const total = screen.getByText("Total weight: 0% of 100%");

    expect(isBefore(heading, total)).toBe(true);
    expect(isBefore(total, screen.getByRole("group", { name: "Indicator 1" }))).toBe(true);
  });

  it("asks first before it publishes, and calls the server only after the user confirms", async () => {
    vi.mocked(createGoalTemplate).mockResolvedValue({ message: "" });
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);
    await user.type(screen.getByLabelText(/^Template Name/), "Software Engineer Performance Goals");
    await user.click(screen.getByRole("combobox", { name: /applicable position/i }));
    await user.click(await screen.findByRole("option", { name: "Engineering Manager" }));
    await user.type(screen.getByLabelText(/^Description/, { selector: "#template-description" }), "Targets of the position");
    await user.type(screen.getByLabelText(/^Indicator Name/), "Delivery rate");
    const weight = screen.getByLabelText(/^Weight/);
    await user.clear(weight);
    await user.type(weight, "100");

    await user.click(screen.getByRole("button", { name: "Publish Template" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Publish this template?" });
    expect(createGoalTemplate).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Publish Template" }));

    expect(createGoalTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ indicators: [expect.objectContaining({ matrixKind: "scale", useForScoring: true })] }),
      "publish",
    );
  });

  it("opens no dialog for a template that the builder refuses: with no name, Publish Template stops at the builder's own check", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Publish Template" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(createGoalTemplate).not.toHaveBeenCalled();
  });

  it("marks invalid controls inline and focuses the first one, the template name", async () => {
    const user = userEvent.setup();
    render(<GoalTemplateCreateForm positions={POSITIONS} />);

    await user.click(screen.getByRole("button", { name: "Save as Draft" }));

    const templateName = screen.getByLabelText(/^Template Name/);
    expect(templateName).toHaveFocus();
    expect(templateName).toHaveAccessibleDescription("Enter a template name.");
    expect(screen.getByLabelText(/^Description/, { selector: "#template-description" })).toHaveAccessibleDescription("Enter a description.");
    const position = screen.getByRole("combobox", { name: /applicable position/i });
    expect(position).toHaveAccessibleDescription("Choose an applicable position.");
    const indicatorName = screen.getByLabelText(/^Indicator Name/);
    expect(indicatorName).toHaveAttribute("aria-invalid", "true");
    await user.type(templateName, "Software Engineer Performance Goals");
    expect(templateName).not.toHaveAttribute("aria-invalid");
    expect(position).toHaveAttribute("aria-invalid", "true");
    expect(createGoalTemplate).not.toHaveBeenCalled();
  });
});

describe("KpiGoalTemplateEditor", () => {
  function renderEditor(indicator = VALID_INDICATOR, onSave = vi.fn()) {
    render(
      <KpiGoalTemplateEditor
        positions={POSITIONS}
        onSave={onSave}
        backHref={BACK}
        initialTemplate={{
          name: "Software Engineer Performance Goals",
          description: "Targets of the position",
          position: "12",
          indicators: [indicator],
        }}
      />,
    );
    return onSave;
  }

  it("previews the template read-only, and returns to the builder", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.click(screen.getByRole("button", { name: "Preview" }));

    expect(screen.getByRole("heading", { level: 1, name: "KPI Goal Template Preview" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("Delivery rate")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Add indicator" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete indicator 1" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save as Draft" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Back to Builder" }));

    expect(screen.getByRole("heading", { level: 1, name: "KPI Goal Template Builder" })).toBeTruthy();
    expect((screen.getByLabelText(/^Indicator Name/) as HTMLInputElement).disabled).toBe(false);
  });

  it("goes back without a prompt while nothing changed", async () => {
    renderEditor();

    const link = screen.getByRole("link", { name: /back to kpi goal templates/i });
    expect(link.getAttribute("href")).toBe(BACK);
    await userEvent.setup().click(link);

    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("asks before it leaves with unsaved changes, and leaves on confirm", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.type(screen.getByLabelText(/^Indicator Name/), "x");
    await user.click(screen.getByRole("link", { name: /back to kpi goal templates/i }));

    expect(await screen.findByText("Leave without saving?")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Discard Changes" }));

    expect(push).toHaveBeenCalledWith(BACK);
  });

  it("starts over after the user leaves, so a kept page shows no stale dialog or text", async () => {
    const user = userEvent.setup();
    renderEditor();

    await user.type(screen.getByLabelText(/^Indicator Name/), "x");
    await user.click(screen.getByRole("link", { name: /back to kpi goal templates/i }));
    await user.click(await screen.findByRole("button", { name: "Discard Changes" }));

    expect(screen.queryByText("Leave without saving?")).toBeNull();
    expect((screen.getByLabelText(/^Indicator Name/) as HTMLInputElement).value).toBe("Delivery rate");
  });

  it("checks a blank indicator on Save as Draft, and names the indicator", async () => {
    const onSave = renderEditor(BLANK_INDICATOR);

    await userEvent.setup().click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(screen.getByText("Indicator 1: enter a name.")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("requires a unit, as the contract does", async () => {
    const onSave = renderEditor({ ...VALID_INDICATOR, unit: "" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(screen.getByText("Indicator 1: enter a unit.")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it.each([
    ["weight", { weight: "123" }, "Weight (%) must be more than 0 and up to 100."],
    ["weight", { weight: "0" }, "Weight (%) must be more than 0 and up to 100."],
    ["levels out of order", { borders: ["90", "80", "110", "120"] as [string, string, string, string] }, "enter four different numbers that rise from level to level."],
    ["target", { target: "-1" }, "Target Value must be from 0 to 100 when the unit is Percentage."],
    ["percentage target above 100", { target: "150" }, "Target Value must be from 0 to 100 when the unit is Percentage."],
  ])("says the allowed range for a bad %s", async (_name, change, message) => {
    const onSave = renderEditor({ ...VALID_INDICATOR, ...change });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(screen.getByText(`Indicator 1: ${message}`)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("accepts a target above 100 when the unit is not a percentage", async () => {
    const onSave = renderEditor({ ...VALID_INDICATOR, unit: "Count", target: "150" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(onSave).toHaveBeenCalledWith(expect.anything(), "draft");
  });

  it("stops a typed percentage target and weight at 100", async () => {
    const user = userEvent.setup();
    renderEditor();

    const target = screen.getByLabelText(/^Target Value/) as HTMLInputElement;
    await user.clear(target);
    await user.type(target, "250");
    const weight = screen.getByLabelText(/^Weight/) as HTMLInputElement;
    await user.clear(weight);
    await user.type(weight, "170");

    expect(target.value).toBe("100");
    expect(weight.value).toBe("100");
    expect(target.max).toBe("100");
  });

  it("lets a draft keep weights that do not total 100", async () => {
    const onSave = renderEditor({ ...VALID_INDICATOR, weight: "60" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Save as Draft" }));

    expect(onSave).toHaveBeenCalledWith(expect.anything(), "draft");
  });

  it("blocks Publish Template until the weights total 100", async () => {
    const onSave = renderEditor({ ...VALID_INDICATOR, weight: "60" });

    await userEvent.setup().click(screen.getByRole("button", { name: "Publish Template" }));

    expect(screen.getByText("Total weight: 60% of 100%")).toHaveFocus();
    expect(screen.getByText("Allocate the remaining 40% before publishing.")).toBeVisible();
    expect(screen.getByLabelText(/^Weight/)).not.toHaveAttribute("aria-invalid", "true");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows a save error at the top and blocks a second submit while it saves", () => {
    render(
      <KpiGoalTemplateEditor
        positions={POSITIONS}
        onSave={vi.fn()}
        backHref={BACK}
        submitError="The template could not be saved. Try again."
        isPending
      />,
    );

    expect(screen.getByText("The template could not be saved. Try again.")).toBeTruthy();
    for (const name of ["Save as Draft", "Publish Template"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe("GoalTemplateNotice forbidden", () => {
  it("covers both causes: the HR role and a linked company record", () => {
    render(<GoalTemplateNotice kind="forbidden" />);

    expect(screen.getByRole("alert").textContent).toMatch(/company/i);
  });
});
