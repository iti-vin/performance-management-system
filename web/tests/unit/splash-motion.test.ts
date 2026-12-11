import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_LOGO } from "@/constants/brand-logo";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8").replace(/\r\n/g, "\n");
const css = read("src/styles/motion.css");

/** The body of one `@utility`, with its nested blocks. */
function utility(name: string): string {
  const start = css.indexOf(`@utility ${name} {`);
  expect(start, name).toBeGreaterThan(-1);
  let depth = 0;
  for (let index = css.indexOf("{", start); index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}" && --depth === 0) return css.slice(start, index + 1);
  }
  throw new Error(`${name} is not closed`);
}

describe("the build-up of the logo", () => {
  it.each([
    ["logo-sweep", "pms-logo-sweep 800ms var(--ease-pms-move) both"],
    ["logo-spin", "pms-logo-spin 2.2s var(--ease-pms-move) infinite"],
    // On a page load: exactly the turn of the loading screen, one in 2.2 s.
    ["logo-turn-once", "pms-logo-spin 2.2s var(--ease-pms-move)"],
    ["logo-weave", "pms-logo-turn 900ms var(--ease-pms-enter) both"],
    ["logo-ring", "pms-logo-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) calc(350ms + var(--pms-logo-index) * 70ms) both"],
    ["logo-letter", "pms-logo-rise 480ms var(--ease-pms-enter) calc(650ms + var(--pms-logo-index) * 45ms) both"],
    ["logo-rule", "pms-logo-grow 500ms var(--ease-pms-enter) 1.1s both"],
    ["logo-tagline", "pms-logo-rise 320ms var(--ease-pms-enter) calc(1.3s + var(--pms-logo-index) * 30ms) both"],
  ])("times %s so each phase starts before the last one ends, and stills it for reduced motion", (name, animation) => {
    expect(utility(name)).toContain(`animation: ${animation};`);
    expect(utility(name)).toMatch(/prefers-reduced-motion: reduce\) \{\s*animation: none;/);
  });

  it.each([
    ["logo-turn-sidebar", "pms-logo-fifths"],
    ["logo-shrink", "pms-logo-shrink"],
  ])("runs %s for exactly as long, and on the same curve, as the sidebar opens or closes", (name, frames) => {
    expect(utility(name)).toContain(`animation: ${frames} var(--pms-motion-sidebar) var(--ease-pms-sidebar);`);
    expect(utility(name)).toMatch(/prefers-reduced-motion: reduce\) \{\s*animation: none;/);
  });

  it("gives the width of the sidebar that same duration and curve", () => {
    const sidebar = read("src/components/ui/sidebar.tsx");
    const widths = sidebar.match(/transition-\[(?:width|left,right,width)\] [^"]+/g) ?? [];

    // Quick: a menu that is opened many times a day. The curve moves at once and lands softly.
    expect(css).toContain("--pms-motion-sidebar: 400ms;");
    expect(css).toContain("--ease-pms-sidebar: cubic-bezier(0.4, 0, 0.2, 1);");
    expect(widths).toHaveLength(2);
    for (const classes of widths) {
      expect(classes).toContain("duration-(--pms-motion-sidebar) ease-pms-sidebar");
    }
  });

  it("turns whole fifths in the sidebar, so the icon ends looking as it started", () => {
    const degrees = Number(/@keyframes pms-logo-fifths \{\s*to \{\s*transform: rotate\((\d+)deg\);/.exec(css)?.[1]);

    // Less than a full turn: a whole one in 0.4 s moves so far each frame that it seems to shake.
    expect(degrees).toBeGreaterThan(0);
    expect(degrees).toBeLessThan(360);
    expect(degrees % 72).toBe(0);
  });

  it("moves only transform, opacity, and the sweep of the mask", () => {
    const frames = css.match(/@keyframes pms-logo-[\s\S]*?\n\}\n/g) ?? [];

    expect(frames).toHaveLength(8);
    const properties = frames.join("").match(/^\s+([a-z-]+):/gm)?.map((line) => line.trim()) ?? [];
    expect([...new Set(properties)].sort()).toEqual(["opacity:", "stroke-dashoffset:", "transform:"]);
  });

  it("waits for each exit as long as its transition takes", () => {
    const component = read("src/features/auth/components/sign-in-splash.tsx");

    expect(css).toContain("--pms-motion-handoff: 900ms;");
    expect(component).toContain("const HANDOFF_MS = 900;");
    // A gentle start and a long landing: a curve that is fast in the middle reads as a jump.
    expect(css).toContain("--ease-pms-glide: cubic-bezier(0.45, 0, 0.15, 1);");
    expect(component).not.toContain("ease-pms-move");
    expect(css).toContain("--pms-motion-disclosure: 240ms;");
    expect(component).toContain("const FADE_MS = 240;");
  });

  it("turns the icon about its true middle, one whole turn for the time of the story", () => {
    const { x, y } = BRAND_LOGO.center;

    // The middle of the five rings. A turn about another point would wobble.
    expect([x, y]).toEqual([235.3, 225.7]);
    for (const name of ["logo-spin", "logo-weave", "logo-turn-once", "logo-turn-sidebar"]) expect(utility(name)).toContain(`transform-origin: ${x}px ${y}px;`);
    expect(read("src/features/auth/components/sign-in-splash.tsx")).toContain("const STORY_MS = 2200;");
  });

  it("draws the logo in its own colors, readable on the dark card too", () => {
    const colors = read("src/styles/colors.css");

    expect(colors).toContain("--pms-logo-blue: #00adef;");
    expect(colors).toContain("--pms-logo-orange: #ec6a38;");
    expect(colors).toContain("--pms-logo-gray: #6e6e6e;");
    expect(colors).toContain("--pms-logo-gray: #b5b5b5;");
  });
});
