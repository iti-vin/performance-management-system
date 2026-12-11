import { describe, expect, it } from "vitest";

import { toCsv } from "@/utils/csv";

describe("toCsv", () => {
  it("keeps a negative number a number", () => {
    expect(toCsv(["Change"], [[-0.34]])).toBe("Change\r\n-0.34");
  });

  it("still defuses text that a spreadsheet would run", () => {
    expect(toCsv(["Note"], [["=1+1"], ["-2+3"], ["@cmd"]])).toBe("Note\r\n'=1+1\r\n'-2+3\r\n'@cmd");
  });
});
