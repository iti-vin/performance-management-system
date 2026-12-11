import { describe, expect, it } from "vitest";

import { toPdfText } from "@/features/reports/services/pdf-text";

describe("toPdfText", () => {
  it("keeps the letters of Filipino names and ordinary punctuation", () => {
    expect(toPdfText("Peña, Niño · “quoted” – 50%")).toBe("Peña, Niño · “quoted” – 50%");
  });

  it("writes the peso sign and arrows in words that the font draws", () => {
    expect(toPdfText("₱1,000 → ₱2,000")).toBe("PHP 1,000  to  PHP 2,000");
  });

  it("marks any other character instead of drawing a wrong one", () => {
    expect(toPdfText("Great job 🎉\tdone")).toBe("Great job ? done");
  });
});
