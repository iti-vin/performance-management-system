import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceLayout } from "@/layouts/workspace-layout";
import type { WorkspaceRole } from "@/types/role";
import { useSignInSplash } from "@/stores/sign-in-splash";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname }));
vi.mock("next/image", () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={typeof src === "string" ? src : "static"} alt={alt} className={className} />
  ),
}));

beforeEach(() => usePathname.mockReturnValue("/"));

function renderWorkspace(role: WorkspaceRole = "hr", companyName: string | null = "Mayon Consolidated Inc.") {
  render(
    <WorkspaceLayout role={role} companyName={companyName} accountName="Sam Reyes" firstName="Sam">
      <p>Page content</p>
    </WorkspaceLayout>,
  );
  return userEvent.setup();
}

const menu = () => screen.getByRole("navigation", { name: "Workspace navigation" });
const search = () => screen.getByRole("searchbox", { name: "Search menu" });
const trigger = () => screen.getByRole("button", { name: /(Collapse|Expand) sidebar/ });

describe("the sidebar header", () => {
  it("shows the new logo", () => {
    renderWorkspace();

    // Drawn as shapes, so the icon can turn without the words.
    const logo = screen.getByRole("img", { name: "HRDotNet Performance" });
    expect(logo).toHaveAttribute("viewBox", "0 0 1651 453");
    expect(logo).toHaveAttribute("data-brand-logo");
    expect(logo.querySelectorAll("path")).toHaveLength(26);
  });

  const turning = (name: string) => screen.getByRole("img", { name }).querySelector("g[class*='logo-turn']");

  it("turns the icon, and only the icon, once as it appears and each time the sidebar closes or opens", async () => {
    const user = renderWorkspace();
    const open = screen.getByRole("img", { name: "HRDotNet Performance" });
    expect(turning("HRDotNet Performance")?.querySelectorAll("path")).toHaveLength(6);
    // As the page appears there is nothing to keep step with: a slower turn, easy to see.
    expect(turning("HRDotNet Performance")).toHaveClass("logo-turn-once");

    await user.click(trigger());
    // Closing: the icon turns the way it does on the loading screen, and shrinks into the rail.
    expect(turning("HRDotNet")).toHaveClass("logo-turn-sidebar");
    expect(screen.getByRole("img", { name: "HRDotNet" })).toHaveClass("logo-shrink");

    await user.click(trigger());
    // A new logo each time: a new element starts its animation again.
    expect(screen.getByRole("img", { name: "HRDotNet Performance" })).not.toBe(open);
    expect(turning("HRDotNet Performance")).toHaveClass("logo-turn-sidebar");
    expect(screen.getByRole("img", { name: "HRDotNet Performance" })).not.toHaveClass("logo-shrink");
  });

  it("stays still after a login, where the splash lands its own upright logo on it", () => {
    useSignInSplash.setState({ isOpen: true });

    renderWorkspace();

    expect(turning("HRDotNet Performance")).toBeNull();
    useSignInSplash.setState({ isOpen: false });
  });

  it("caps the logo at 278px wide, the width in the design", () => {
    renderWorkspace();

    const logo = screen.getByRole("img", { name: "HRDotNet Performance" });
    expect(logo).toHaveClass("max-w-69.5");
    expect(logo).not.toHaveClass("max-w-55");
  });

  it("aligns the logo to the start, in line with the company and the search", () => {
    renderWorkspace();

    const row = screen.getByRole("img", { name: "HRDotNet Performance" }).parentElement;
    expect(row).toHaveClass("justify-between");
    expect(row).not.toHaveClass("justify-center");
  });

  it("shows the company as text that cannot be activated", () => {
    renderWorkspace();

    const company = screen.getByText("Main Company").closest("[data-slot='workspace-company']") as HTMLElement;
    expect(company).toHaveTextContent("Mayon Consolidated Inc.");
    expect(company).toHaveTextContent("MC");
    expect(company.querySelector("button, a, [tabindex]")).toBeNull();
  });

  it("shows no company block for an account without a company", () => {
    renderWorkspace("hr", null);

    expect(screen.queryByText("Main Company")).toBeNull();
  });

  it("puts the logo at the start and the close button at the end of the phone and tablet menu", async () => {
    const matchMedia = window.matchMedia.bind(window);
    const spy = vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...matchMedia(query),
      matches: query === "(width < 1024px)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const user = renderWorkspace();

    await user.click(screen.getByRole("button", { name: "Open navigation" }));

    const row = (await screen.findByRole("button", { name: "Collapse navigation" })).parentElement;
    expect(row).toContainElement(screen.getByRole("img", { name: "HRDotNet Performance" }));
    expect(row).toHaveClass("justify-between");
    expect(row).not.toHaveClass("justify-center");
    spy.mockRestore();
  });
});

describe("the sidebar menu", () => {
  it("lists the menu of the role without group labels", () => {
    renderWorkspace();

    const links = within(menu()).getAllByRole("link").map((link) => link.getAttribute("aria-label"));
    expect(links).toEqual(["Dashboard", "202 Files", "PIP", "Reports", "Employees"]);
    expect(within(menu()).queryByText("Management")).toBeNull();
    expect(within(menu()).queryByText("Workspace")).toBeNull();
  });

  it("marks the open parents and the current page", () => {
    usePathname.mockReturnValue("/reviews/templates/kpi-goal-template");
    renderWorkspace();

    const reviews = within(menu()).getByRole("button", { name: "Reviews" });
    expect(reviews).toHaveAttribute("data-active");
    // White text and icons on the brand gradient, as in Figma.
    expect(reviews).toHaveClass("data-active:bg-(image:--pms-nav-active-gradient)", "data-active:text-(color:--pms-nav-active-text)");
    expect(within(menu()).getByRole("button", { name: "Templates" })).toHaveAttribute("data-active");
    const current = within(menu()).getByRole("link", { name: "KPI Goals" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveAttribute("data-active");
    expect(within(menu()).getByRole("link", { name: "Behavioral Assessment" })).not.toHaveAttribute("aria-current");
  });

  it.each(["/reviews/7a1c", "/reviews/results/7a1c"])("keeps All Reviews active on %s, a page under it", (pathname) => {
    usePathname.mockReturnValue(pathname);
    renderWorkspace();

    expect(within(menu()).getByRole("button", { name: "Reviews" })).toHaveAttribute("data-active");
    const all = within(menu()).getByRole("link", { name: "All Reviews" });
    expect(all).toHaveAttribute("data-active");
    // Only the page itself is the current one.
    expect(all).not.toHaveAttribute("aria-current");
  });

  it.each(["manager", "employee"] as const)("keeps Reviews active on a review of the %s menu", (role) => {
    usePathname.mockReturnValue("/reviews/7a1c");
    renderWorkspace(role);

    expect(within(menu()).getByRole("link", { name: "Reviews" })).toHaveAttribute("data-active");
  });

  it("does not mark All Reviews on a template page", () => {
    usePathname.mockReturnValue("/reviews/templates/kpi-goal-template/7a1c");
    renderWorkspace();

    expect(within(menu()).getByRole("link", { name: "All Reviews" })).not.toHaveAttribute("data-active");
    expect(within(menu()).getByRole("link", { name: "KPI Goals" })).toHaveAttribute("data-active");
  });

  // The class merger reads a custom size such as text-pms-table as a text color and drops the color.
  it("keeps the text color of each row and writes nested items at 13px", () => {
    usePathname.mockReturnValue("/reviews");
    renderWorkspace();

    const top = within(menu()).getByRole("link", { name: "Dashboard" });
    const nested = within(menu()).getByRole("link", { name: "All Reviews" });
    for (const row of [top, nested]) {
      expect(row).toHaveClass("text-(color:--pms-nav-text)");
    }
    expect(within(nested).getByText("All Reviews")).toHaveClass("text-pms-label", "[font-weight:inherit]");
    expect(within(top).getByText("Dashboard")).not.toHaveClass("text-pms-label");
  });

  it("searches the menu, opens the parent of a match, and says when nothing matches", async () => {
    const user = renderWorkspace();

    await user.type(search(), "behavioral");
    expect(within(menu()).getByRole("link", { name: "Behavioral Assessment" })).toBeVisible();
    expect(within(menu()).queryByRole("link", { name: "Dashboard" })).toBeNull();
    expect(within(menu()).queryByRole("link", { name: "KPI Goals" })).toBeNull();

    await user.clear(search());
    await user.type(search(), "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("No matches");
    expect(within(menu()).queryAllByRole("link")).toHaveLength(0);
  });
});

describe("the collapse button", () => {
  it("is the one trigger of the header and collapses and expands the sidebar", async () => {
    const user = renderWorkspace();

    expect(screen.getAllByRole("button", { name: /sidebar|navigation/i })).toHaveLength(1);
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(trigger().closest("header")).not.toBeNull();

    await user.click(trigger());
    expect(trigger()).toHaveAccessibleName("Expand sidebar");
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the icon logo and the whole menu in the rail, with no search and no company", async () => {
    const user = renderWorkspace();
    await user.type(search(), "pip");

    await user.click(trigger());

    const mark = screen.getByRole("img", { name: "HRDotNet" });
    // A square about the middle of the icon, so the turn is not clipped.
    expect(mark).toHaveAttribute("viewBox", "19.3 9.7 432 432");
    expect(mark.querySelectorAll("path")).toHaveLength(6);
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(screen.queryByText("Main Company")).toBeNull();
    expect(within(menu()).getByRole("link", { name: "Dashboard" })).toBeInTheDocument();
  });
});

// The user took the skip link out on 2026-12-01. The landmarks are the way past the menu: web/DESIGN.md.
describe("the way past the menu", () => {
  it("offers no skip link, and keeps the menu and the content in landmarks", async () => {
    const user = renderWorkspace();

    expect(screen.queryByRole("link", { name: "Skip to content" })).toBeNull();
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
    expect(menu()).toBeInTheDocument();
    // The first Tab goes into the menu.
    await user.tab();
    expect(document.activeElement?.closest('[data-slot="sidebar"]')).not.toBeNull();
  });
});

describe("the scrolling content", () => {
  // A hidden label is positioned absolutely. Without a positioned scroller it stretches the document, which then scrolls twice.
  it("holds the absolutely positioned content that is inside it", () => {
    renderWorkspace();

    const content = document.getElementById("workspace-content");
    expect(content).toHaveClass("relative", "overflow-y-auto");
    // Nothing sends the focus here any more.
    expect(content).not.toHaveAttribute("tabindex");
  });
});
