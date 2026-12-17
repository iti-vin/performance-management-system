import { render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { REVIEW_PAGE_SIZES } from "@pms/shared-types";

import ReviewsLoading from "@/app/(workspace)/reviews/(list)/loading";
import ReviewLoading from "@/app/(workspace)/reviews/[assignment-id]/loading";
import { SkeletonRegion } from "@/components/molecules/skeleton-region";
import { ListingPageSkeleton } from "@/components/templates/listing-page-template";
import { ReviewDetailsSkeleton } from "@/features/review-cycles/components/review-details-skeleton";
import { ReviewListSkeleton } from "@/features/review-cycles/components/review-list-skeleton";
import { ReviewsTable } from "@/features/review-cycles/components/reviews-table";
import { WorkspaceLayout } from "@/layouts/workspace-layout";
import { WorkspaceRoleProvider } from "@/hooks/use-workspace-role";
import type { WorkspaceRole } from "@/types/role";

const search = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/reviews", useSearchParams: () => search.params }));
vi.mock("next/image", () => ({ default: () => null }));

const motion = readFileSync(join(__dirname, "../../src/styles/motion.css"), "utf8");

const asRole = (role: WorkspaceRole, node: ReactNode) => <WorkspaceRoleProvider value={role}>{node}</WorkspaceRoleProvider>;

describe("the skeleton delay", () => {
  // A load that ends sooner never shows one. The boxes hold their space the whole time, so nothing moves.
  it("hides a skeleton for 200 ms, then fades it in, and drops the fade for reduced motion", () => {
    expect(motion).toMatch(/--pms-skeleton-delay:\s*200ms/);
    expect(motion).toMatch(/@utility skeleton-reveal\s*{[^}]*opacity:\s*0/);
    expect(motion).toMatch(/animation:\s*pms-skeleton-reveal[^;]*var\(--pms-skeleton-delay\)/);
    expect(motion).toMatch(/@keyframes pms-skeleton-reveal/);
    expect(motion).toMatch(/prefers-reduced-motion:\s*reduce/);
  });

  it("is a status region that says it is busy, with the delayed fade", () => {
    render(
      <SkeletonRegion label="Loading the reviews" className="grid">
        <div aria-hidden="true" />
      </SkeletonRegion>,
    );

    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveClass("skeleton-reveal", "grid");
    expect(within(region).getByText("Loading the reviews")).toHaveClass("sr-only");
  });

  it("applies to the shared listing skeleton too", () => {
    render(<ListingPageSkeleton />);

    expect(screen.getByRole("status")).toHaveClass("skeleton-reveal");
  });
});

describe("the review list skeleton", () => {
  const headings = (root: HTMLElement) => within(root).getAllByRole("columnheader", { hidden: true }).map((cell) => cell.textContent?.trim());

  it("has the headings of the real table, and the rows of one page", () => {
    const real = render(<ReviewsTable rows={[]} emptyMessage="" />);
    const realHeadings = headings(real.container);
    real.unmount();

    const { container } = render(asRole("hr", <ReviewListSkeleton />));

    expect(headings(container)).toEqual(realHeadings);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(REVIEW_PAGE_SIZES[0]);
  });

  // My Reviews has no cycle filter and adds the Review Type column, as the real list does.
  it("follows the My Reviews tab: one filter fewer, and the column of the review type", () => {
    const real = render(<ReviewsTable rows={[]} emptyMessage="" showsReviewType />);
    const realHeadings = headings(real.container);
    real.unmount();
    search.params = new URLSearchParams("view=mine");

    const { container } = render(asRole("employee", <ReviewListSkeleton />));
    search.params = new URLSearchParams();

    expect(headings(container)).toEqual(realHeadings);
    expect(container.querySelectorAll('[class~="sm:w-48"]')).toHaveLength(1);
  });

  it("keeps both filters on All Reviews", () => {
    const { container } = render(asRole("hr", <ReviewListSkeleton />));

    expect(container.querySelectorAll('[class~="sm:w-48"]')).toHaveLength(2);
  });

  // A person who chose 20 rows gets a skeleton of 20: the pager does not jump down when the list arrives.
  it("draws the rows per page that the person chose, and ten before they chose", () => {
    document.cookie = "pms-page-size=20";
    const chosen = render(asRole("hr", <ReviewListSkeleton />));
    expect(chosen.container.querySelectorAll("tbody tr")).toHaveLength(20);
    chosen.unmount();

    document.cookie = "pms-page-size=7";
    const bad = render(asRole("hr", <ReviewListSkeleton />));
    expect(bad.container.querySelectorAll("tbody tr")).toHaveLength(10);
    bad.unmount();

    document.cookie = "pms-page-size=; max-age=0";
  });

  it("takes the box of the list, so that the header and the table stay where they are", () => {
    render(asRole("hr", <ReviewListSkeleton />));

    expect(screen.getByRole("status")).toHaveClass("grid", "min-w-0", "gap-5", "pinned:flex", "pinned:min-h-0", "pinned:flex-1", "pinned:flex-col");
  });

  // The role decides the tabs and the sentence over the filters, as in the real list.
  it.each([
    ["hr", 2, false],
    ["manager", 3, true],
    ["employee", 2, true],
  ] as const)("holds the places of a %s: %i tabs, a scope sentence: %s", (role, tabs, hasScope) => {
    const { container } = render(asRole(role, <ReviewListSkeleton />));

    expect(container.querySelectorAll('[data-slot="skeleton-tab"]')).toHaveLength(tabs);
    expect(container.querySelectorAll('[data-slot="skeleton-scope"]')).toHaveLength(hasScope ? 1 : 0);
  });

  it("is the loading state of the Reviews route, under the real heading", () => {
    render(asRole("hr", <ReviewsLoading />));

    expect(screen.getByRole("heading", { level: 1, name: "Reviews" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "View Results" })).toBeNull();
    expect(screen.getByRole("status")).toHaveClass("skeleton-reveal");
  });
});

describe("the review details skeleton", () => {
  it("shows the heading and the titles of the cards that the page always has, as text", () => {
    render(<ReviewDetailsSkeleton />);

    expect(screen.getByRole("heading", { level: 1, name: "Review Details" })).toBeTruthy();
    for (const title of ["Evaluation Overview", "Goals Performance", "Behavioral Performance", "Review Progress"]) {
      expect(screen.getByRole("heading", { name: title, hidden: true })).toBeTruthy();
    }
  });

  it("has the columns of the goals table, and the progress panel beside the review from the split size", () => {
    const { container } = render(<ReviewDetailsSkeleton />);

    const cells = within(container).getAllByRole("columnheader", { hidden: true }).map((cell) => cell.textContent?.trim());
    expect(cells).toEqual(["Indicator", "Weight", "Target", "Actual Result", "Achievement", "Score"]);
    expect(container.querySelector('[data-slot="skeleton-body"]')).toHaveClass("split:grid-cols-[minmax(0,1fr)_18rem]");
  });

  it("holds the place of the way back and of the line under the heading", () => {
    const { container } = render(<ReviewDetailsSkeleton />);

    expect(container.querySelector('[data-slot="skeleton-back"]')).toHaveClass("h-pms-touch");
    expect(container.querySelector('[data-slot="skeleton-subtitle"]')).not.toBeNull();
  });

  it("is the loading state of the review route", () => {
    render(<ReviewLoading />);

    expect(screen.getByRole("status")).toHaveClass("skeleton-reveal");
  });
});

describe("the role of the workspace", () => {
  it("reaches a loading state under the layout, so it can hold the places of that role", () => {
    const { container } = render(
      <WorkspaceLayout role="manager" accountName="Iging ManagerDotTech" firstName="Iging">
        <ReviewListSkeleton />
      </WorkspaceLayout>,
    );

    expect(container.querySelectorAll('[data-slot="skeleton-tab"]')).toHaveLength(3);
  });
});
