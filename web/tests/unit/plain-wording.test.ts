import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { launchConfirmation, scheduleConfirmation } from "@/features/review-cycles/services/launch-confirmation";

const SRC = resolve(__dirname, "../../src");
const files = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    return entry.isDirectory() ? files(path) : /.tsx?$/.test(path) ? [path] : [];
  });

describe("the words of a confirmation", () => {
  it.each([
    ["launch", launchConfirmation("CY", 2).description],
    ["schedule", scheduleConfirmation("CY", "2027-01-05").description],
  ])("are plain for %s: no system words", (_name, words) => {
    expect(words).not.toMatch(/frozen|assignments|the system|activates|read only/i);
  });

  // Phrases a person does not say, from the dialogs before this change.
  it.each(["The content locks", "becomes read only", "Early Closure Exception", "activates by itself", "accepts no new work", "is frozen"])(
    "no longer says %s",
    (phrase) => {
      const offenders = files(SRC).filter((file) => readFileSync(file, "utf8").includes(phrase));
      expect(offenders.map((file) => file.slice(SRC.length + 1))).toEqual([]);
    },
  );
});
