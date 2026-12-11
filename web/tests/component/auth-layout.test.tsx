import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SCANNER_COLORS } from "@/constants/auth-visual";
import { AuthLayout } from "@/layouts/auth-layout";

// Next gives a static image its size at build time. The test gives it the same.
vi.mock("../../public/assets/hrdotnet-logo-full.png", () => ({
  default: { src: "/hrdotnet-logo-full.png", width: 2104, height: 747 },
}));

/** A window of one width: jsdom has no layout, so the test answers the media query. */
function windowIs(width: "wide" | "narrow") {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({ matches: width === "narrow", media: query, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList,
  );
  // jsdom draws nothing: the Scanner must cope with a browser that has no WebGL2.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
}

const page = () =>
  render(
    <AuthLayout>
      <h1>Log into your workspace</h1>
    </AuthLayout>,
  );

afterEach(() => vi.restoreAllMocks());

describe("AuthLayout", () => {
  it("shows the logo and the form beside the blue panel of the design", () => {
    windowIs("wide");
    page();

    expect(screen.getByRole("img", { name: "HRDotNet Performance" })).toBeInTheDocument();
    const panel = screen.getByRole("complementary");
    expect(within(panel).getByText("Built for clarity, accountability, and growth.")).toBeInTheDocument();
    expect(within(panel).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Aligned goals",
      "Collaborative reviews",
      "Team growth",
    ]);
    // Decoration: neither the dashboard picture nor the moving lines are read aloud.
    expect(panel.querySelector('img[src*="floating-dashboard"]')).toHaveAttribute("alt", "");
    expect(panel.querySelector("canvas")?.closest("[aria-hidden='true']")).not.toBeNull();
    // One heading on the page, the one of the form.
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it("starts no animation below the two column width", () => {
    windowIs("narrow");
    page();

    expect(document.querySelector("canvas")).toBeNull();
  });
});

describe("auth colors", () => {
  const css = readFileSync(join(process.cwd(), "src/styles/colors.css"), "utf8");

  it("gives the Scanner the colors of the panel tokens", () => {
    expect(css).toContain(`--pms-auth-line: ${SCANNER_COLORS.color1};`);
    expect(css).toContain(`--pms-auth-line-lit: ${SCANNER_COLORS.color2};`);
    expect(css).toContain(`--pms-auth-line-hot: ${SCANNER_COLORS.color3};`);
  });

  /** WCAG relative luminance contrast of two six digit colors. */
  function contrast(first: string, second: string) {
    const light = (hex: string) =>
      [1, 3, 5]
        .map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
        .reduce((sum, channel, index) => sum + channel * ([0.2126, 0.7152, 0.0722][index] ?? 0), 0);
    const [high, low] = [light(first), light(second)].sort((a, b) => b - a) as [number, number];
    return (high + 0.05) / (low + 0.05);
  }

  const token = (name: string) => new RegExp(`${name}: (#[0-9a-f]{6});`).exec(css)?.[1] ?? "";

  it.each([
    ["--pms-auth-action", "#ffffff"],
    ["--pms-auth-action-hover", "#ffffff"],
    ["--pms-auth-action-pressed", "#ffffff"],
    ["--pms-auth-link", "#ffffff"],
  ])("keeps %s readable at 4.5 to 1", (name, against) => {
    expect(contrast(token(name), against)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("auth panel finish", () => {
  const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

  it("rounds the header of the dashboard picture with its card, so no square corner sticks out", () => {
    const header = [...read("public/login/floating-dashboard.svg").matchAll(/<path d="([^"]+)"(?: fill="#F8FAFC")?\/>/g)]
      .map(([, shape]) => shape ?? "")
      .filter((shape) => shape.includes("H1128V76H49"));

    // The mask and the fill: both follow the 15 px inner corner of the card.
    expect(header).toEqual(Array(2).fill("M49 40C49 31.7157 55.7157 25 64 25H1128V76H49V40Z"));
  });

  it("keeps the backing of the headline faint, so it does not read as a box over the moving lines", () => {
    const alpha = Number(/--pms-auth-scrim: rgb\(29 78 216 \/ ([\d.]+)\);/.exec(read("src/styles/colors.css"))?.[1]);

    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThanOrEqual(0.4);
  });
});
