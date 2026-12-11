import assert from "node:assert/strict";
import { test } from "node:test";

import * as shared from "../dist/index.js";

const guid = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const period = { from: "2026-10-01", to: "2026-12-31", asOf: "2026-12-11" };
const query = (reportId, value) => shared.reportQuerySchema(reportId).safeParse(value);

test("the catalog holds the ten reports of the design, each with the common filters", () => {
  assert.equal(shared.REPORT_IDS.length, 10);
  assert.equal(shared.REPORT_CATALOG["evaluation-summary"].title, "Performance Evaluation Summary");
  for (const id of shared.REPORT_IDS) {
    const { filters } = shared.REPORT_CATALOG[id];
    assert.ok(filters.includes("department") && filters.includes("position"), id);
    assert.equal(filters.includes("employeeId"), id !== "performance-trends", id);
  }
});

test("a query needs the three dates", () => {
  assert.equal(query("evaluation-summary", period).success, true);
  assert.equal(query("evaluation-summary", { from: period.from, to: period.to }).success, false);
});

test("Period To before Period From is refused under Period To", () => {
  const result = query("evaluation-summary", { ...period, from: "2027-01-01" });
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues[0].path, ["to"]);
  assert.equal(result.error.issues[0].message, "Period To must be on or after Period From.");
});

test("a report takes its own filters and refuses the others", () => {
  const filters = { employeeId: guid(1), cycleId: guid(2), releaseStatus: "released" };
  assert.equal(query("evaluation-summary", { ...period, ...filters }).success, true);
  assert.equal(query("evaluation-summary", { ...period, noticeStatus: "issued" }).success, false);
  assert.equal(query("performance-trends", { ...period, employeeId: guid(1) }).success, false);
  assert.equal(query("evaluation-summary", { ...period, company: "Other" }).success, false);
  assert.equal(query("evaluation-summary", { ...period, releaseStatus: "secret" }).success, false);
});

test("every filter has a label, and every fixed choice is a value the query takes", () => {
  for (const id of shared.REPORT_IDS) {
    for (const key of shared.REPORT_CATALOG[id].filters) {
      assert.ok(shared.REPORT_FILTER_LABELS[key], key);
      for (const { value, label } of shared.REPORT_FILTER_CHOICES[key] ?? []) {
        assert.ok(label, `${key}: ${value}`);
        assert.equal(query(id, { ...period, [key]: value }).success, true, `${id} ${key}=${value}`);
      }
    }
  }
});

test("a table answer carries rows of text, numbers, or nothing", () => {
  const table = {
    reportId: "evaluation-summary",
    company: "Demo Company",
    columns: [{ label: "Code", type: "text" }, { label: "Final rating", type: "score", isStrong: true }],
    rows: [["EMP-1", 4.5], ["EMP-2", "Not available"]],
    summary: "2 evaluations",
    filters: [{ label: "Employee", value: "All" }],
    ...period,
    generatedAt: "2026-12-11T09:00:00+08:00",
    isOverLimit: false,
  };
  assert.equal(shared.reportTableSchema.safeParse(table).success, true);
  assert.equal(shared.reportTableSchema.safeParse({ ...table, rows: [[{ text: "no" }]] }).success, false);
});

test("the release choice reads as the design writes it", () => {
  assert.deepEqual(shared.REPORT_FILTER_CHOICES.releaseStatus.map((choice) => choice.label), ["Released", "Pending Release"]);
});
