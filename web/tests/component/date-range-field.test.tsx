import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DateRangeField, type DateRangeValue } from "@/components/molecules/date-range-field";

const TODAY = "2026-10-26";

function Field({ onChange, initial = null }: { onChange: (value: DateRangeValue | null) => void; initial?: DateRangeValue | null }) {
  const [value, setValue] = useState(initial);
  return (
    <DateRangeField
      label="Entry date range"
      today={TODAY}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: /Entry date range/ }));
  return within(await screen.findByRole("dialog"));
};

describe("DateRangeField", () => {
  it("uses the same control border as the select filter", () => {
    render(<Field onChange={vi.fn()} />);

    const trigger = screen.getByRole("button", { name: /Entry date range/ });
    expect(trigger).toHaveClass("border-input", "min-h-pms-touch", "rounded-pms-control", "bg-card");
    expect(trigger).not.toHaveClass("border-border");
  });

  it("asks for a date while no range is chosen", () => {
    render(<Field onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Entry date range/ })).toHaveTextContent("Select Date");
  });

  it.each([
    ["This month", { from: "2026-10-01", to: "2026-10-31" }],
    ["Last 30 days", { from: "2026-09-27", to: "2026-10-26" }],
  ])("applies %s, counted from the day that the server gives", async (preset, range) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Field onChange={onChange} />);
    const popup = await open(user);

    await user.click(popup.getByRole("button", { name: preset }));
    // A preset only marks the days: Apply sets the filter.
    expect(onChange).not.toHaveBeenCalled();
    await user.click(popup.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith(range);
  });

  // The calendar holds local midnight: a conversion through UTC would give the day before in Manila.
  it("applies the days that were picked, as calendar days, and shows them", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Field onChange={onChange} />);
    const popup = await open(user);

    await user.click(popup.getByRole("button", { name: /October 5th, 2026/ }));
    await user.click(popup.getByRole("button", { name: /October 16th, 2026/ }));
    await user.click(popup.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith({ from: "2026-10-05", to: "2026-10-16" });
    expect(screen.getByRole("button", { name: /Entry date range/ })).toHaveTextContent("Oct 5, 2026 - Oct 16, 2026");
  });

  it("applies one picked day as a range of that day", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Field onChange={onChange} />);
    const popup = await open(user);

    await user.click(popup.getByRole("button", { name: /October 5th, 2026/ }));
    await user.click(popup.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith({ from: "2026-10-05", to: "2026-10-05" });
  });

  it("clears the range with Reset", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Field onChange={onChange} initial={{ from: "2026-10-05", to: "2026-10-16" }} />);
    const popup = await open(user);

    await user.click(popup.getByRole("button", { name: "Reset" }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.getByRole("button", { name: /Entry date range/ })).toHaveTextContent("Select Date");
  });
});
