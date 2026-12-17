import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import { KpiGoalTemplateEditor } from "@/features/review-templates/components/kpi-goal-template-editor";
import { newIndicator } from "@/features/review-templates/services/kpi-goal-template-model";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const initialTemplate = {
  name: "Delivery Goals",
  description: "Targets for the delivery team.",
  position: "",
  indicators: [
    { ...newIndicator("first"), name: "On-time delivery", target: "95", weight: "60" },
    { ...newIndicator("second"), name: "Escaped defects", target: "0", unit: "Count", weight: "40" },
  ],
};

function renderEditor(template = initialTemplate, readOnly = false) {
  const onSave = vi.fn();
  render(<KpiGoalTemplateEditor
    positions={[]}
    onSave={onSave}
    backHref="/reviews/templates/kpi-goal-template"
    initialTemplate={template}
    readOnly={readOnly}
  />);
  return onSave;
}

it("previews the unsaved KPI values without scoring them and returns to the same draft", async () => {
  const user = userEvent.setup();
  const onSave = renderEditor();
  const name = screen.getByLabelText(/^Template Name/);
  await user.clear(name);
  await user.type(name, "Updated Delivery Goals");
  const target = within(screen.getByRole("group", { name: "Indicator 1" })).getByLabelText(/^Target Value/);
  await user.clear(target);
  await user.type(target, "98");
  await user.click(screen.getByRole("button", { name: "Preview" }));

  const heading = screen.getByRole("heading", { level: 1, name: "KPI Goal Template Builder" });
  const back = screen.getByRole("button", { name: "Back to Edit Template" });
  expect(back.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText("Preview the quantitative assessment indicators.")).toBeVisible();
  expect(screen.queryByText("Basic Information")).not.toBeInTheDocument();
  expect(screen.getAllByRole("button")).toEqual([back]);
  const card = within(screen.getByRole("region", { name: "Goals Performance" }));
  expect(card.getByText("Updated Delivery Goals")).toBeVisible();
  const table = within(card.getByRole("table"));
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
    "Indicator", "Weight", "Target", "Actual Result", "Achievement", "Score",
  ]);
  const rows = table.getAllByRole("row").slice(1);
  expect(rows).toHaveLength(2);
  for (const [row, [indicator, weight, formattedTarget]] of [
    [rows[0]!, ["On-time delivery", "60%", "98%"]],
    [rows[1]!, ["Escaped defects", "40%", "0 Count"]],
  ] as const) {
    const cells = within(row);
    for (const text of [indicator, weight, formattedTarget, "Pending input", "- / 5.0"]) {
      expect(cells.getByText(text)).toBeVisible();
    }
    const actual = cells.getByLabelText(`Actual result for ${indicator}`);
    expect(actual).toBeDisabled();
    expect(actual).toHaveDisplayValue("");
    expect(actual).toHaveAttribute("placeholder", "0");
  }

  back.focus();
  await user.keyboard("{Enter}");

  expect(screen.getByLabelText(/^Template Name/)).toHaveValue("Updated Delivery Goals");
  expect(within(screen.getByRole("group", { name: "Indicator 1" })).getByLabelText(/^Target Value/)).toHaveValue(98);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(onSave).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
});

it("shows the table empty state for a draft without indicators", async () => {
  renderEditor({ ...initialTemplate, indicators: [] });
  await userEvent.setup().click(screen.getByRole("button", { name: "Preview" }));

  const card = within(screen.getByRole("region", { name: "Goals Performance" }));
  expect(card.getByText("No indicators yet")).toBeVisible();
  expect(card.queryByRole("spinbutton")).not.toBeInTheDocument();
});

it("keeps KPI details in the existing read-only layout", () => {
  renderEditor(initialTemplate, true);

  expect(screen.getByRole("heading", { level: 1, name: "KPI Goal Template Details" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Basic Information" })).toBeVisible();
  expect(screen.getByText("On-time delivery")).toBeVisible();
  expect(screen.queryByRole("button", { name: /preview|back to edit template/i })).not.toBeInTheDocument();
});
