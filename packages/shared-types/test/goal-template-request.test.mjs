// The request schema must produce the body the Nest /kpi-goals routes accept:
// the scoring flag is `useForScoring`. The server sets the company.
import assert from "node:assert/strict";
import { test } from "node:test";

import * as shared from "../dist/index.js";

const indicator = {
  name: "Sales",
  description: "",
  unit: "PHP",
  direction: "higher_is_better",
  target: 0,
  weight: 100,
};

test("save request uses useForScoring and defaults it to false: a matrix is for reference unless it scores", () => {
  const body = shared.saveGoalTemplateRequestSchema.parse({
    name: "Template",
    description: "Targets",
    position: 'Software Engineer',
    indicators: [indicator],
  });
  assert.equal(body.indicators[0].useForScoring, false);
  assert.equal(body.indicators[0].matrixKind, "none");
  assert.equal("isUsedForScoring" in body.indicators[0], false);
});

test("save request carries the template name and description", () => {
  const body = shared.saveGoalTemplateRequestSchema.parse({
    name: "  Software Engineer Performance Goals ",
    description: "  Position targets ",
    position: 'Software Engineer',
    indicators: [indicator],
  });
  assert.equal(body.name, "Software Engineer Performance Goals");
  assert.equal(body.description, "Position targets");
});

test("save request requires a name and a description", () => {
  for (const description of [undefined, "", "   "]) {
    const result = shared.saveGoalTemplateRequestSchema.safeParse({
      name: "Template",
      description,
      position: 'Software Engineer',
      indicators: [indicator],
    });
    assert.equal(result.success, false, `description ${JSON.stringify(description)}`);
  }

  for (const name of [undefined, "", "   ", "x".repeat(121)]) {
    const result = shared.saveGoalTemplateRequestSchema.safeParse({
      name,
      description: "Targets",
      position: 'Software Engineer',
      indicators: [indicator],
    });
    assert.equal(result.success, false, `name ${JSON.stringify(name)}`);
  }
  assert.equal(
    shared.saveGoalTemplateRequestSchema.safeParse({
      name: "Template",
      description: "x".repeat(2001),
      position: 'Software Engineer',
      indicators: [indicator],
    }).success,
    false,
  );
});

test("save request accepts a score with up to two decimals", () => {
  const body = shared.saveGoalTemplateRequestSchema.parse({
    name: "Template",
    description: "Targets",
    position: 'Software Engineer',
    indicators: [{ ...indicator, scoreTargetMet: 5, scoreBelowTarget: 3.5 }],
  });
  assert.equal(body.indicators[0].scoreBelowTarget, 3.5);
  assert.equal(
    shared.saveGoalTemplateRequestSchema.safeParse({
      name: "Template",
      description: "Targets",
      position: 'Software Engineer',
      indicators: [{ ...indicator, scoreBelowTarget: 3.25 }],
    }).success,
    true,
  );
});

test("save request rejects a score outside 1 to 5 or with more than two decimals", () => {
  for (const score of [0.5, 5.5, 3.555, 0]) {
    const result = shared.saveGoalTemplateRequestSchema.safeParse({
      name: "Template",
      description: "Targets",
      position: 'Software Engineer',
      indicators: [{ ...indicator, scoreBelowTarget: score }],
    });
    assert.equal(result.success, false, `score ${score}`);
  }
});

test("save request has no company: the server resolves it", () => {
  const body = shared.saveGoalTemplateRequestSchema.parse({
    name: "Template",
    description: "Targets",
    company: 'Other Company',
    position: null,
    indicators: [indicator],
  });
  assert.equal("company" in body, false);
});

test("positions response is a list of position names", () => {
  const positions = shared.goalTemplatePositionListResponseSchema.parse(["Software Engineer"]);
  assert.deepEqual(positions, ["Software Engineer"]);
});
