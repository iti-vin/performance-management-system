import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import NewLoading from "@/app/(workspace)/reviews/templates/kpi-goal-template/new/loading";
import DetailsLoading from "@/app/(workspace)/reviews/templates/kpi-goal-template/[template-id]/loading";
import EditLoading from "@/app/(workspace)/reviews/templates/kpi-goal-template/[template-id]/edit/loading";

describe("the loading state of the KPI builder pages", () => {
  it.each([
    ["new", NewLoading],
    ["details", DetailsLoading],
    ["edit", EditLoading],
  ])("mirrors the builder of the design on the %s page", (_name, Loading) => {
    render(<Loading />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Basic Information")).toBeTruthy();
    expect(screen.getByText("Performance Indicators")).toBeTruthy();
    // The header with its buttons stands over the form, not under it.
    expect(document.querySelector("[data-slot=form-actions]")).toBeNull();
  });
});
