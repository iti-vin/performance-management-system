import assert from "node:assert/strict";
import { test } from "node:test";

import * as shared from "../dist/index.js";

const guid = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const BAD = "a\u0000b";
const paths = (result) =>
  result.error?.issues.map((issue) => issue.path.join("."));
const long = (length) => "x".repeat(length);

const draft = {
  employeeId: guid(27),
  category: "conduct",
  subject: "Unapproved overtime",
  body: "You logged overtime without approval.",
  explanationDeadline: "2026-12-10",
};

test("an NTE draft caps its incident reference and refuses a NUL character in every text", () => {
  assert.equal(
    shared.saveNteRequestSchema.safeParse({
      ...draft,
      incidentReference: long(200),
    }).success,
    true,
  );
  assert.deepEqual(
    paths(
      shared.saveNteRequestSchema.safeParse({
        ...draft,
        incidentReference: long(201),
      }),
    ),
    ["incidentReference"],
  );
  const bad = {
    ...draft,
    category: BAD,
    subject: BAD,
    body: BAD,
    incidentReference: BAD,
  };
  assert.deepEqual(paths(shared.saveNteRequestSchema.safeParse(bad)), [
    "category",
    "subject",
    "body",
    "incidentReference",
  ]);
  assert.deepEqual(
    paths(
      shared.saveNteRequestSchema.safeParse({ ...draft, category: long(101) }),
    ),
    ["category"],
  );
});

test("the explanation, the early close reason and the cancel reason have a limit and refuse a NUL character", () => {
  assert.deepEqual(
    paths(shared.respondToNteRequestSchema.safeParse({ explanationText: BAD })),
    ["explanationText"],
  );
  assert.equal(
    shared.closeNteRequestSchema.safeParse({ earlyCloseReason: long(2000) })
      .success,
    true,
  );
  assert.deepEqual(
    paths(
      shared.closeNteRequestSchema.safeParse({ earlyCloseReason: long(2001) }),
    ),
    ["earlyCloseReason"],
  );
  assert.deepEqual(
    paths(shared.closeNteRequestSchema.safeParse({ earlyCloseReason: BAD })),
    ["earlyCloseReason"],
  );
  assert.equal(shared.closeNteRequestSchema.safeParse({}).success, true);
  assert.deepEqual(
    paths(
      shared.cancelNteRequestSchema.safeParse({ cancelReason: long(2001) }),
    ),
    ["cancelReason"],
  );
  assert.deepEqual(
    paths(shared.cancelNteRequestSchema.safeParse({ cancelReason: BAD })),
    ["cancelReason"],
  );
});

test("a journal entry needs an employee, a date, a type, a title and a description; the cycle is optional", () => {
  const entry = {
    employeeId: guid(27),
    entryDate: "2026-11-04",
    entryType: "progress",
    title: "Feature release",
    description: "Shipped the dashboard.",
  };
  assert.equal(
    shared.createJournalEntryRequestSchema.parse(entry).cycleId,
    null,
  );
  assert.deepEqual(
    paths(shared.createJournalEntryRequestSchema.safeParse({})),
    ["employeeId", "entryDate", "entryType", "title", "description"],
  );
  const bad = { ...entry, entryType: BAD, title: BAD, description: BAD };
  assert.deepEqual(
    paths(shared.createJournalEntryRequestSchema.safeParse(bad)),
    ["entryType", "title", "description"],
  );
  assert.deepEqual(
    paths(
      shared.createJournalEntryRequestSchema.safeParse({
        ...entry,
        title: long(201),
        description: long(20001),
      }),
    ),
    ["title", "description"],
  );
});

test("an employee or a manager reads a notice without who issued or closed it and without the company", () => {
  const notice = {
    noticeId: guid(231),
    employeeId: guid(27),
    company: "Mayon Consolidated Inc.",
    category: "conduct",
    subject: "Unapproved overtime",
    body: "Body",
    explanationDeadline: "2026-12-10",
    incidentDate: null,
    incidentReference: null,
    status: "issued",
    explanationText: null,
    explanationSubmittedAt: null,
    earlyCloseReason: null,
    cancelReason: null,
    issuedBy: guid(25),
    issuedAt: "2026-12-01T08:00:00+08:00",
    closedBy: null,
    closedAt: null,
    createdAt: "2026-12-01T08:00:00+08:00",
    updatedAt: "2026-12-01T08:00:00+08:00",
  };
  const shown = shared.nteNoticeForSubjectSchema.parse(notice);
  for (const hidden of ["issuedBy", "closedBy", "company"]) {
    assert.equal(hidden in shown, false, hidden);
  }
  assert.equal(shown.subject, "Unapproved overtime");
});

test("a masterlist row names the employee and counts the active and the past notices", () => {
  const row = {
    employeeId: guid(27),
    code: "ITI-003",
    firstName: "Juan",
    lastName: "Cruz",
    department: "Engineering",
    position: null,
    status: "active",
    activeCount: 1,
    pastCount: 0,
  };
  // A row of an API with no manager name yet reads as no manager.
  assert.deepEqual(shared.nteEmployeeSummarySchema.parse(row), {
    ...row,
    managerName: null,
  });
  assert.equal(
    shared.nteEmployeeSummarySchema.parse({ ...row, managerName: "Ana Reyes" })
      .managerName,
    "Ana Reyes",
  );
  assert.deepEqual(
    paths(
      shared.nteEmployeeSummarySchema.safeParse({ ...row, activeCount: -1 }),
    ),
    ["activeCount"],
  );
});

test("a journal entry as read names its author and its related cycle, when they are known", () => {
  const row = {
    entryId: guid(221),
    employeeId: guid(27),
    authorId: guid(25),
    company: "Mayon Consolidated Inc.",
    entryDate: "2026-11-04",
    entryType: "progress",
    title: "Feature release",
    description: null,
    cycleId: null,
    createdAt: "2026-11-04T08:00:00+08:00",
  };
  assert.deepEqual(shared.journalEntryViewSchema.parse(row), {
    ...row,
    authorName: null,
    cycleName: null,
  });
  const named = { ...row, authorName: "Ana Reyes", cycleName: "Q4 2026" };
  assert.deepEqual(shared.journalEntryViewSchema.parse(named), named);
});

test("a list of notices or journal entries filters by one employee GUID and refuses any other key", () => {
  assert.deepEqual(shared.fileListQuerySchema.parse({}), {});
  assert.deepEqual(shared.fileListQuerySchema.parse({ employeeId: guid(27) }), {
    employeeId: guid(27),
  });
  assert.deepEqual(
    paths(shared.fileListQuerySchema.safeParse({ employeeId: "27" })),
    ["employeeId"],
  );
  assert.equal(
    shared.fileListQuerySchema.safeParse({ status: "draft" }).success,
    false,
  );
});
