import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { ACCOMPLISHMENT_STATUS_TONES, GOAL_STATUS_TONES, NTE_STATUS_TONES } from "@/constants/domain-labels";

const colors = readFileSync(join(__dirname, "../../src/styles/colors.css"), "utf8");
const [light = "", dark = ""] = colors.split("\n.dark {");

function token(block: string, name: string): string {
  const value = new RegExp(`${name}:\\s*([^;]+);`).exec(block)?.[1];
  if (!value) throw new Error(`${name} is missing`);
  const raw = value.trim();
  const reference = /^var\((--[a-z-]+)\)$/.exec(raw)?.[1];
  return reference ? token(light, reference) : raw;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first: string, second: string): number {
  const [high = 0, low = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

// The surfaces that the user gave on 2026-12-01.
describe.each([
  ["active", "#ebf6fa"],
  ["neutral", "#f5f5f5"],
  ["complete", "#daffea"],
  ["alert", "#ffe3e0"],
  ["queued", "#fffbeb"],
])("the %s status badge", (tone, surface) => {
  it("has the given surface, with ink at 4.5 to 1 or better in both themes", () => {
    expect(token(light, `--pms-review-${tone}-surface`)).toBe(surface);
    expect(dark).not.toContain(`--pms-review-${tone}-`);
    expect(contrast(token(light, `--pms-review-${tone}-ink`), surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the table and tab colors", () => {
  // The canvas of surfaces.css in each theme.
  it.each([
    ["light", light, "#f8fafc"],
    ["dark", dark, "#111827"],
  ])("keeps the %s header and active tab text at 4.5 to 1 or better", (_theme, block, canvas) => {
    expect(contrast(token(block, "--pms-table-header-text"), token(block, "--pms-table-header"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(block, "--pms-tab-active-text"), canvas)).toBeGreaterThanOrEqual(4.5);
  });

  it("tints the light header as in Figma", () => {
    expect(token(light, "--pms-table-header")).toBe("#e6f0fa");
  });

  // The user chose the Figma blue for buttons. White on it measures 2.9 to 1: web/DESIGN.md records it.
  it("fills light buttons with the Figma blue, and leaves the action color for links", () => {
    expect(token(light, "--pms-button")).toBe("#559cda");
    expect(token(light, "--pms-action")).toBe("#205b99");
    expect(/--pms-button:\s*var\(--pms-action\);/.test(dark)).toBe(true);
  });
});

describe("the Pending tone", () => {
  it("covers work that waits for another person", () => {
    expect(GOAL_STATUS_TONES.pending_approval).toBe("queued");
    expect(ACCOMPLISHMENT_STATUS_TONES.submitted).toBe("queued");
    expect(ACCOMPLISHMENT_STATUS_TONES.draft).toBe("neutral");
  });
});

// The stage cards wash the accent of their tone over the panel. Text on them is the subtitle color.
describe("the stage card washes", () => {
  const source = readFileSync(join(__dirname, "../../src/features/review-cycles/components/review-assessment-header.tsx"), "utf8");
  const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const blend = (accent: string, panel: string, share: number) =>
    "#" +
    rgb(accent)
      .map((value, at) => Math.round(value * share + (rgb(panel)[at] ?? 0) * (1 - share)).toString(16).padStart(2, "0"))
      .join("");

  it("gives the card in progress the border that the user named", () => {
    expect(token(light, "--pms-review-active-border")).toBe("#bfdbfecc");
    expect(dark).not.toContain("--pms-review-active-border");
  });

  // Panels and subtitle colors: --pms-surface (white) and #475569 in light; #1b2534 and oklch(0.708 0 0), which is #a3a3a3, in dark.
  it.each([
    ["light", "#ffffff", token(light, "--pms-subtitle")],
    ["dark", "#1b2534", "#a3a3a3"],
  ])("keeps the subtitle text at 4.5 to 1 or better on every tone in the %s theme", (_theme, panel, text) => {
    // A card in progress has no wash: the pale badge of its tone is nearly the wash itself.
    expect(source).toMatch(/active: "border-\(--pms-review-active-border\) bg-card"/);
    expect(contrast(text, panel)).toBeGreaterThanOrEqual(4.5);
    for (const tone of ["neutral", "queued", "complete"]) {
      const share = Number(new RegExp(`bg-\\(--pms-review-${tone}-accent\\)/(\\d+)`).exec(source)?.[1]) / 100;
      expect(share, tone).toBeGreaterThan(0);
      expect(contrast(text, blend(token(light, `--pms-review-${tone}-accent`), panel, share)), tone).toBeGreaterThanOrEqual(4.5);
    }
  });
});

// 202 Files, from the design of 2026-12-04: Issued green, Closed blue, and a purple chip for an observation.
describe("the 202 Files colors", () => {
  it("shows an issued notice green and a closed one blue", () => {
    expect(NTE_STATUS_TONES.issued).toBe("complete");
    expect(NTE_STATUS_TONES.closed).toBe("active");
  });

  it("keeps the observation chip ink at 4.5 to 1 or better, the same in both themes", () => {
    const surface = token(light, "--pms-journal-observation-surface");

    expect(contrast(token(light, "--pms-journal-observation-ink"), surface)).toBeGreaterThanOrEqual(4.5);
    expect(dark).not.toContain("--pms-journal-observation-");
  });
});
