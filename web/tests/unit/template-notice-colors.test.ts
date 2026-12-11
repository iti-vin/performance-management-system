import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const styles = (name: string) => readFileSync(join(__dirname, `../../src/styles/${name}`), "utf8");
const colors = styles("colors.css");
const surfaces = styles("surfaces.css");

const hex = (token: string) => {
  const value = new RegExp(`${token}:\\s*(#[0-9a-f]{6});`, "i").exec(colors)?.[1];
  if (!value) throw new Error(`${token} is missing`);
  return value;
};
const luminance = (color: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(color.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (first: string, second: string) => {
  const [high = 0, low = 0] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};
/** --pms-ink-on-tint is Tailwind slate-950. */
const INK = "#020617";

describe("the template save and publish notices", () => {
  it.each([
    ["template-published", "complete"],
    ["template-draft", "queued"],
  ])("tints %s with its %s tone, and rings it with the same ink", (type, tone) => {
    const rule = new RegExp(`\\[data-type="${type}"\\] \\{[^}]*\\}`).exec(surfaces)?.[0] ?? "";

    expect(rule).toContain(`background-color: var(--pms-review-${tone}-surface)`);
    expect(rule).toContain(`--pms-focus: var(--pms-review-${tone}-ink)`);
  });

  it.each(["complete", "queued"])("reads on the %s tint: words at 4.5 to 1, ring and check at 3 to 1", (tone) => {
    const surface = hex(`--pms-review-${tone}-surface`);

    expect(contrast(INK, surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(hex(`--pms-review-${tone}-ink`), surface)).toBeGreaterThanOrEqual(3);
  });

  // In dark the page tokens are light: the two notices take dark ink for words, X, and hover.
  it("uses dark ink for the words and the close button in both themes", () => {
    const shared = /\[data-type\^="template-"\] \{[^}]*\}/.exec(surfaces)?.[0] ?? "";

    for (const token of ["--foreground", "--muted-foreground", "color"]) {
      expect(shared).toContain(`${token}: var(--pms-ink-on-tint)`);
    }
  });

  it("leaves every other toast as it is", () => {
    for (const [selector] of surfaces.matchAll(/\[data-slot="toast"\][^,{]*/g)) {
      expect(selector).toContain("template-");
    }
  });
});
