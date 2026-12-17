import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcknowledgeButton } from "@/features/pip/components/acknowledge-button";
import { AssessForm } from "@/features/pip/components/assess-form";
import { PlanRecord } from "@/features/pip/components/plan-record";
import { ProgressForm } from "@/features/pip/components/progress-form";
import { ReturnButton } from "@/features/pip/components/return-button";

const TAKEN = { message: null, fieldErrors: {}, blockers: [] };
const onSave = vi.fn();

beforeEach(() => {
  onSave.mockReset().mockResolvedValue(TAKEN);
});

describe("ProgressForm (Pip-009)", () => {
  it("saves a draft during the week, and offers no submit before the last day", async () => {
    const user = userEvent.setup();
    render(<ProgressForm canSubmit={false} onSave={onSave} />);

    await user.type(screen.getByRole("spinbutton", { name: /^Actual/ }), "2");
    await user.type(screen.getByRole("textbox", { name: /^Remarks/ }), "Halfway.");
    await user.click(screen.getByRole("button", { name: "Save Draft" }));

    expect(onSave).toHaveBeenCalledWith({ progressActual: 2, remarks: "Halfway.", isFinal: false });
    expect(screen.queryByRole("button", { name: "Submit Progress" })).toBeNull();
    expect(screen.getByText(/You can submit on or after the last day of the week/)).toBeVisible();
  });

  it("submits from the last day, starting from a saved draft", async () => {
    const user = userEvent.setup();
    render(<ProgressForm canSubmit draft={{ progressActual: 1, remarks: "Started." }} onSave={onSave} />);

    await user.click(screen.getByRole("button", { name: "Submit Progress" }));

    expect(onSave).toHaveBeenCalledWith({ progressActual: 1, remarks: "Started.", isFinal: true });
  });

  it("names a missing actual instead of sending zero", async () => {
    render(<ProgressForm canSubmit onSave={onSave} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Submit Progress" }));

    expect(await screen.findByText("Enter the actual result.")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("AssessForm (Pip-010)", () => {
  it("assesses a submitted update with a verified actual of 0, and asks no missed reason", async () => {
    const user = userEvent.setup();
    render(<AssessForm hasSubmittedUpdate onAssess={onSave} />);

    expect(screen.queryByRole("textbox", { name: /^Missed Update Reason/ })).toBeNull();
    await user.type(screen.getByRole("spinbutton", { name: /^Verified Actual/ }), "0");
    await user.type(screen.getByRole("textbox", { name: /^Remarks/ }), "Checked the log.");
    await user.click(screen.getByRole("button", { name: "Assess Week" }));

    expect(onSave).toHaveBeenCalledWith({ verifiedActual: 0, remarks: "Checked the log.", missedReason: null });
  });

  it("requires the reason of a missed update", async () => {
    const user = userEvent.setup();
    render(<AssessForm hasSubmittedUpdate={false} onAssess={onSave} />);

    expect(screen.getByText(/No update was submitted/)).toBeVisible();
    await user.type(screen.getByRole("spinbutton", { name: /^Verified Actual/ }), "1");
    await user.type(screen.getByRole("textbox", { name: /^Remarks/ }), "Checked.");
    await user.click(screen.getByRole("button", { name: "Assess Week" }));

    expect(await screen.findByText("Explain why the weekly update is missing.")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe("PlanRecord (Pip-012)", () => {
  const onClose = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    onClose.mockReset().mockResolvedValue({ message: "The plan cannot close yet.", fieldErrors: {}, blockers: ["Assess this week.", "Assess this week."] });
    onCancel.mockReset().mockResolvedValue(TAKEN);
  });

  it("closes an active plan with a note, and lists every blocker", async () => {
    const user = userEvent.setup();
    render(<PlanRecord title="Improvement Plan" state="active" actions={{ close: onClose, cancel: onCancel }}>{null}</PlanRecord>);

    await user.click(screen.getByRole("button", { name: "Review Final Outcome" }));
    await user.type(within(await screen.findByRole("dialog")).getByRole("textbox"), "All weeks met.");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close Plan" }));

    expect(onClose).toHaveBeenCalledWith({ completionNote: "All weeks met." });
    const alert = await screen.findByRole("alert");
    expect(within(alert).getAllByRole("listitem")).toHaveLength(2);
  });

  it("cancels an open plan with a reason, and offers no close before the plan starts", async () => {
    const user = userEvent.setup();
    render(<PlanRecord title="Improvement Plan" state="awaiting_planning" actions={{ cancel: onCancel }}>{null}</PlanRecord>);

    expect(screen.queryByRole("button", { name: "Review Final Outcome" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Cancel Plan" }));
    await user.type(within(await screen.findByRole("dialog")).getByRole("textbox"), "Enrolled by mistake.");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Confirm" }));

    expect(onCancel).toHaveBeenCalledWith({ cancelReason: "Enrolled by mistake." });
  });
});

describe("ReturnButton and AcknowledgeButton", () => {
  it("returns an update with its reason", async () => {
    const user = userEvent.setup();
    render(<ReturnButton onReturn={onSave} />);

    await user.click(screen.getByRole("button", { name: "Return Update" }));
    await user.type(within(await screen.findByRole("dialog")).getByRole("textbox"), "Attach the log.");
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Return Update" }));

    expect(onSave).toHaveBeenCalledWith({ returnedReason: "Attach the log." });
  });

  it("acknowledges the plan once", async () => {
    const user = userEvent.setup();
    render(<AcknowledgeButton onAcknowledge={onSave} />);

    await user.click(screen.getByRole("button", { name: "Acknowledge Plan" }));

    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
