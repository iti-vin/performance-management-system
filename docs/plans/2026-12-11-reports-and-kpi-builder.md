# Plan: Reports module and KPI Goal Template Builder redesign

## Changes after approval (2026-12-11)

The text below is the approved plan. These points replace it where they differ.

| Planned                               | Built                                                                                          | Reason                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A preview page `/reports/[report-id]` | A PDF viewer dialog on the same page                                                           | The user supplied that layout                            |
| `@react-pdf/renderer`, A3 landscape   | jsPDF and jspdf-autotable on the server, react-pdf and pdfjs-dist in the browser, A4 landscape | Libraries named by the user, page as the supplied image  |
| Existing colors only                  | Six `--pms-pdf-*` tokens for the viewer toolbar                                                | The supplied viewer image is dark; open for confirmation |
| Summary line after the table          | Summary line in the page footer                                                                | The supplied page layout                                 |

Source prompt: `.claude/prompts/kpi-builder-and-reports.md`. No production code is written until this plan is approved.

## Context

- `/reports` is a placeholder. The design has 10 report cards (`web/images/image-5.png`) and a filter dialog (`image-6.png`). Behavior, filters, specifications, and PDF structure come from the reference site. All 10 reports on it were opened and generated on 2026-12-11.
- The KPI Goal Template Builder gets a new layout (`image-1.png`, `image-2.png`) and tinted save and publish notices (`image-3.png`, `image-4.png`).

## Decisions from the user (2026-12-11)

| Topic                     | Decision                                                                                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scoring Criteria          | The matrix is combined into it (answer below)                                                                                                            |
| Indicator order           | Add a `sort_order` column. The user runs the SQL                                                                                                         |
| Goal Progress and Overdue | Built on KPI accomplishments: one row per KPI indicator. The dashboard counts one report per cycle, so "like the dashboard" in my question was not exact |
| Colors                    | Existing tokens only. The color hold stays                                                                                                               |

## Your question: is the matrix combined into Scoring Criteria?

Yes. The five tiers are the numeric threshold scale that already scores (`matrixKind: "scale"`, `useForScoring: true`), shown as five fixed rows.

- The numbers are **actual results in the unit of the indicator**, and the suffix follows the unit.
- **This changes my recommendation in the question ("percent of target").** Reason: the combined matrix already reads actual results, so nothing is converted, and a target of 0 (for example zero defects) still works. With Percentage and target 100 both readings give the same numbers as `image-2.png` (120, 110, 100, 90, 0). **If you want percent of target, say so at approval:** it needs a conversion on save and a target above 0.
- Default borders are multiples of the target (Higher: x0.9, x1, x1.1, x1.2; Lower: x0.8, x0.9, x1, x1.1). At target 0 the multiples collapse, so the defaults are 90, 100, 110, 120 for Higher (as the image) and 0, 1, 2, 3 for Lower (0 scores 5, 1 scores 4, above 3 scores 1). The borders follow a new target or direction only while they still equal the defaults of the earlier values. So a reopened template behaves the same, with no stored flag.
- "Score When Target Is Met / Missed" leaves the edit screen: a scoring scale ignores both (`scoring.ts`). The text reference table (never scores) leaves it too.
- **Old setups stay readable.** The details page and old versions are the same editor in read-only mode, so read-only keeps showing Met and Missed scores, the reference table, and any scale that is not five tiers.
- **Only editing converts.** The editor warns before it saves: "This indicator was scored another way. Saving replaces it with these five levels for new review cycles." Frozen versions and running cycles do not change; new cycles score the new way.

## 1. Reference site discovery

**Common filters:** Employee, Department, Position (default All); Period From*, Period To* (not before From: "Period To must be on or after Period From."); As of Date* (overdue counts only). Defaults: this quarter and today in Manila. Clear Filters restores them. The site also has a Company field: the app takes the company from the account, so it is dropped (as `image-6.png`).

| Report                                  | Extra filters                              | The period reads                | Summary line                                     |
| --------------------------------------- | ------------------------------------------ | ------------------------------- | ------------------------------------------------ |
| Performance Evaluation Summary          | Review cycle, Release status               | Evaluation period end           | Count, average overall / 5                       |
| KPI Goal Achievement                    | Review cycle, Direction, Scoring basis     | Evaluation period end           | Count; contributions are not added across people |
| Goal Progress and Overdue               | Goal status, Verification                  | Goal deadline                   | Count, average progress, overdue                 |
| Review Cycle Completion                 | Review cycle, Evaluator stage, Work status | Current stage deadline          | Count, submitted responses, finalized            |
| Behavioral Assessment                   | Review cycle, Evaluator stage, Competency  | Evaluation period end           | Count; do not average the rows                   |
| Accomplishment Verification             | Verification status                        | Latest submission               | Count, average turnaround hours                  |
| Performance Improvement Plan            | PIP status, Origin                         | Week end (no weeks: enrollment) | Distinct plans, weekly rows                      |
| Notice to Explain Register              | NTE status, Category                       | Issue date (draft: created)     | Count, active, overdue                           |
| Employee Journal and Coaching           | Entry type                                 | Entry date                      | Count                                            |
| Performance Trends (no Employee filter) | Review cycle                               | Period end                      | Released results, weighted average               |

**Rules in the specifications:** unreleased scores are HR only; a missing score shows "Not available", never 0; zero target or actual gives "Not applicable", never a division by zero; anonymous stages never show reviewer names and are withheld below the threshold; the NTE register never includes notice bodies or explanations; employees never see journal entries; cancelled cycles leave the active counts.

**PDF layout:** A3 landscape, 12 mm margins; title in capitals plus "(DETAILED)"; company name top right; "Filtered by:" line; "Reporting period: x to y, As of: z, Asia/Manila"; table with a NO. column, light gray header repeated on every page; summary line after the table; "No matching records" text; page "n / total" on every page. The site's developer specification page and "MOCK DATA ONLY" footer are left out.

## 2. Lean Code PDF recommendation

| Need                                                 | Browser print (`@media print`)        | `@react-pdf/renderer`             |
| ---------------------------------------------------- | ------------------------------------- | --------------------------------- |
| Direct `.pdf` download (the site has "Download PDF") | No, print dialog only                 | Yes                               |
| Same A3 pages and page numbers everywhere            | Depends on the browser and its dialog | Yes                               |
| Repeated table header                                | Yes                                   | Yes (`fixed` row)                 |
| Checked by a test                                    | No                                    | Yes, render to a buffer in Vitest |
| Cost                                                 | None                                  | One dependency                    |

**Use `@react-pdf/renderer`** (4.9.2, MIT, accepts React 19, already in the `serverExternalPackages` list of the installed Next.js), **rendered on the server** by `reports/[report-id]/pdf/route.ts`.

- Nothing is added to the browser bundle, and the token stays in the httpOnly cookie.
- The path has no file extension, so `proxy.ts` still guards it.
- Built-in Helvetica, as the site. Characters it cannot draw (for example the peso sign) are replaced by one tested function. Poppins in the PDF needs font files: deferred until the designer asks.
- At most 2,000 rows per report. Above that the app asks to narrow the filters.

## 3. Implementation plan

### Phase 1: Reports

**Flow:** card, then filter dialog (`image-6.png`), then a preview page `/reports/[report-id]` with Download PDF, Download CSV, and Change filters. HR and managers only (as the menu). An employee gets 403 from the API.

| Workspace    | New or changed                                                                                                                                                                               |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shared-types | `dtos/report.schema.ts`: report ids and texts, filter definitions, strict query schema, one table response (`columns`, `rows`, `summary`, `filters`, `company`, `generatedAt`), option lists |
| backend      | `modules/reports/`: `GET reports/options`, `GET reports/:reportId`; `report-scope.ts`; one pure builder per report; a service with a fixed number of reads (no N+1). `app.module.ts`         |
| web routes   | `reports/page.tsx` (replace), `reports/loading.tsx`, `reports/[report-id]/page.tsx`, `loading.tsx`, `pdf/route.ts`                                                                           |
| web feature  | `features/reports/`: `api/`, `services/` (query, reader, PDF text), `components/` (catalog, filter dialog, preview, PDF document, skeletons)                                                 |

**Reuse:** `FormSelect`, `DateField`, `Dialog` with `dialog-layout.ts`, `DataTable`, `ListingPagination`, `ExportButton`, `NoMatches`, the quarter range of `dashboard-period.ts`. `utils/csv.ts` already blocks formula injection; one small fix keeps negative numbers as numbers.

**Who may open reports:** the role code decides, as the menu does: `ADMIN` reads the company, `MANAGER` reads their current team (an empty team gives an empty report), any other role gets 403.

**Row rules, taken from the existing code (export, do not copy):** `scopeOf` (company and current team); `canRead` and `readsAfterRelease` for results; PIP `accessOf` ("staff" only); the NTE read rule and `SUBJECT_STATUSES`; journal "nobody reads their own". Option lists are limited to the same scope, so a manager cannot list the company. No SQL view and no new table.

**Unsubmitted values stay private** (the rule of the record page): others read the values and notes of an accomplishment only when it is submitted or verified. For a returned report, the Verification report shows the last submitted version.

**Goal Progress rows:** one for each KPI indicator of each employee's report in an active or completed cycle. Columns: Code, Employee, Department, Cycle, Goal, Target, Actual, Unit, Progress %, Deadline (the accomplishment deadline of the cycle), Days overdue, Verification. Progress is actual divided by target (Lower: target divided by actual); no readable value shows "Not reported", a zero divisor "Not applicable". Overdue: the deadline has passed on the As of Date and the report is draft or returned. Goal status: Completed (verified), Overdue, On track (the rest).

| Report             | Data source                                                                 | Differences from the site                                                         |
| ------------------ | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Evaluation Summary | Evaluation snapshots, cycles, employee code                                 | Release status "Not released" for HR only                                         |
| KPI Achievement    | Snapshot evidence; frozen indicator for the scoring basis                   | None                                                                              |
| Goal Progress      | Accomplishments and actuals; cycle deadline                                 | No milestones and no approval filter                                              |
| Cycle Completion   | Assignments and stages                                                      | Anonymous stages show a reviewer count                                            |
| Behavioral         | Snapshot evidence (already suppressed). Never recomputed from raw responses | No "Observed ratings" and "Not observed" columns: not stored                      |
| Verification       | Accomplishments, actuals, audit events (return time)                        | "Evidence reference" becomes "Employee note": no uploads exist                    |
| PIP                | Plans, sources, weeks, updates, assessments                                 | Plan shows a short id                                                             |
| NTE Register       | Notices                                                                     | Categories of the app (Attendance, Performance, Conduct); reference is a short id |
| Journal            | Journal entries                                                             | No follow-up columns (not in the database); the app's three entry types           |
| Trends             | Released snapshots, active PIPs                                             | Prior period is the same number of days before Period From                        |

### Phase 2: KPI Goal Template Builder and notices

| File                                                                                                            | Change                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/database/migrations/2026-12-11-kpi-indicator-sort-order.sql`, `schema/kpi-goals.sql`                  | New **nullable** `sort_order`. Only rows where it is NULL get `ROW_NUMBER() OVER (PARTITION BY version_id ORDER BY ctid) - 1` (the order that screens show today), so a second run changes nothing. Nullable keeps the running backend saving between your SQL run and my change. Reads use `NULLS LAST`. `NOT NULL` is a later step |
| shared-types `rows/` (generated), `goal-template.schema.ts`                                                     | `sortOrder`; Description required                                                                                                                                                                                                                                                                                                    |
| backend `kpi-indicator.entity.ts`, `kpi-goals.service.ts`, DTO                                                  | Save the list position, order `findTree` by it, require Description                                                                                                                                                                                                                                                                  |
| backend `accomplishments.service.ts` (two reads), `result-snapshots.ts`                                         | Same order. No other module reads indicators (searched)                                                                                                                                                                                                                                                                              |
| `kpi-goal-template-editor.tsx`                                                                                  | Header as the image (back link, title, Preview, Save As Draft, Publish Template); duplicate and move                                                                                                                                                                                                                                 |
| `kpi-basic-information.tsx`, `kpi-indicator-list.tsx`, `kpi-indicator-panel.tsx`                                | Cards as the images; direction as two radio cards; drag grip, up, down, Duplicate, Delete                                                                                                                                                                                                                                            |
| `kpi-scoring-criteria.tsx` (new, replaces `kpi-scoring-rules.tsx`)                                              | Five tiers; shared borders edit once; lower is better turns the ranges around                                                                                                                                                                                                                                                        |
| `kpi-goal-template-model.ts`, `kpi-template-errors.ts`, `template-requests.ts`, `goal-template-editor-state.ts` | Tiers to and from the stored scale; old setups flagged                                                                                                                                                                                                                                                                               |
| `goal-template-saved-notice.tsx`, `saved-toast.tsx`, one CSS block                                              | Own toast types `template-published` and `template-draft`, styled by their `data-type`. `ui/toast.tsx` is not touched                                                                                                                                                                                                                |

- A new indicator starts as the image shows: Percentage, target 0, weight 0, Higher (today: target 100, weight 25). Saving still asks for a weight above 0.
- A duplicate gets a new local id, so it is never sent with the saved id and is never locked.
- Drag and the arrow buttons reuse the `@dnd-kit` pattern of the behavioral builder.
- Notices use the existing `complete` (published, updated) and `queued` (draft) surfaces. A custom type has no icon of its own, so published passes the check icon through `data.icon`. The CSS block points the text, muted text, and focus tokens of these two toasts at the tone's own ink (`--pms-review-complete-ink`, `--pms-review-queued-ink`, the same in both themes), so the title, description, close icon, its hover, and its focus ring stay readable in dark. The behavioral template list uses the same notice, so it changes too. A failed publish keeps the red error toast.
- Copy fixes: "Enter indicator name"; the image's unfinished "how achievement." becomes "how achievement is scored." The total weight line stays (weights must total 100).
- `MatrixReference` and the read-only rendering stay. An edit-only matrix component is deleted, with its tests, only when a search shows no caller.

### Order of work

1. Recommended first: commit the pending login and splash work (87 entries on `main`). Only on your word. The mockups in `web/images/` are never committed (public repository); I delete them after the work, only on your yes.
2. Save this plan to `docs/plans/2026-12-11-reports-and-kpi-builder.md`.
3. Slice 1: Performance Evaluation Summary end to end.
   - First a spike: a route handler that calls `renderToBuffer` (JSX in a component file that `route.ts` imports), proven with web `pnpm build` and `next start`. A passing Vitest run does not prove the Next bundle.
   - Then contract, API, card, dialog, preview, CSV, PDF.
4. Reports 2 to 10, one at a time.
5. Phase 2: write the SQL, **you run it**, then the backend, the builder, and the notices. The entity changes only after the SQL ran, or the watching dev server breaks every KPI read.
6. Docs (`DESIGN.md`, project structure, API contracts, database schema), one handoff per module.

### Blast radius

| Area                                     | Change                                                                                                         | History                                                          |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| shared-types                             | Report contract; KPI description required; generated rows                                                      | Shared                                                           |
| backend `reports` (new), `app.module.ts` | The report module                                                                                              | New                                                              |
| backend `review-cycles`                  | Export `canRead`; ordered indicator reads                                                                      | Built by us                                                      |
| backend `202-files`                      | Move the NTE read rule into an exported function                                                               | Started by the senior developer: named in the handoff for review |
| backend `pip`                            | None (`accessOf` is already exported)                                                                          | Started by the senior developer                                  |
| backend `kpi-goals`                      | Order and description                                                                                          | Shared                                                           |
| web                                      | `features/reports/` and routes, `review-templates`, `utils/csv.ts`, one CSS block, `package.json` and lockfile | Built by us                                                      |
| database                                 | One migration and one schema line                                                                              | You run the SQL                                                  |

### Tests first (red, then green)

| Area            | Tests                                                                                                                                                                                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract        | Required dates, From after To, unknown keys, extra filters per report                                                                                                                                                                                                                   |
| Report access   | Employee 403; manager limited to the team; other company never; unreleased hidden from managers; own journal and own unreleased result hidden                                                                                                                                           |
| Report builders | One spec each: columns, summary, "Not available", zero target, withheld anonymous group, no NTE draft for a manager                                                                                                                                                                     |
| Reports web     | 10 clickable cards; dialog defaults, errors under fields, Clear Filters; preview and empty state; PDF route passes 401 and 403 and returns a real PDF                                                                                                                                   |
| Builder         | Tier defaults (including target 0 in both directions), following the target and direction, and rules; save request passes the shared matrix rules and scores correctly in both directions; duplicate, move, delete; old setups show in read-only and warn on edit; Description required |
| Backend order   | Saved by list position, read in order                                                                                                                                                                                                                                                   |
| Notices         | Types, words, and icon per outcome; contrast of title, description, close icon, and focus ring on both surfaces in both themes                                                                                                                                                          |

### Security

Server checks role and scope for rows and options; strict Zod query; report id from a fixed list; PDF answer `no-store`; no personal data in logs or file names; `security-auditor` over all layers before each module is called done.

### Accessibility

Each card is one button; the dialog traps and returns focus; errors sit under fields and the first takes focus; tables keep headers; status is a word; reorder works without dragging; 320, 375, 425, 768, 1024, 1440 px, light and dark.

### Verification

`pnpm build:packages`; web, backend, and shared-types tests, lint, and typecheck; web `pnpm build` (never the backend build while its dev server runs). Browser pass on localhost with a test account, including both new toasts in light and dark with Tab focus on the close button (the component tests do not apply the CSS). Saving or publishing a template there writes to your database: I ask first, naming each write.

## 4. Advisor review

First pass, before this plan was written:

| Finding                                                                             | Response                                                                                                             |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Three real conflicts despite "no open questions" (scoring model, order, goals data) | Asked; answers are above                                                                                             |
| Reuse the result, PIP, NTE, and journal rules instead of new ones                   | In Phase 1 access rules                                                                                              |
| Behavioral must read the stored evidence, never raw responses                       | In the data table                                                                                                    |
| Option lists must be scoped too                                                     | In access rules                                                                                                      |
| Check CSV formula injection                                                         | Already handled in `utils/csv.ts`                                                                                    |
| Consider server-side PDF; check React 19 and Next 16                                | Adopted and checked                                                                                                  |
| Duplicate must not reuse a saved id                                                 | In Phase 2                                                                                                           |
| Add an opt-in surface to `ToastExtra`                                               | **Not adopted:** a custom toast type reaches the same result and leaves `ui/toast.tsx` unchanged, as the prompt asks |
| One vertical slice first; note the uncommitted work                                 | In the order of work                                                                                                 |

Second pass, on this plan:

| Finding                                                                                                                             | Response                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| The new editor could lose the only renderer of old setups (details page is the read-only editor)                                    | Checked and confirmed. Read-only keeps the old rendering; only editing converts; nothing is deleted without a caller search |
| The scoring answer differs from the recommendation in the question, with no reason, and the follow rule is undefined after a reload | Reason, reload rule, and the effect on new cycles are now stated                                                            |
| The order of existing indicators is undefined; list every reader                                                                    | `ctid` order named; readers listed after a search (two accomplishment reads, not three)                                     |
| Ownership of the modules that "export, do not copy" touches                                                                         | Added to the blast radius from `git log`                                                                                    |
| Vitest does not prove the PDF route inside Next                                                                                     | Spike with `pnpm build` and `next start` first                                                                              |
| A custom toast type has no icon, and the muted text fails contrast on the tints                                                     | `data.icon`, dark ink for all three, contrast test                                                                          |
| "Manager" is not defined for report access                                                                                          | Role code, scoped to the current team                                                                                       |

Third pass, after the second-pass edits:

| Finding                                                                                     | Response                                                                      |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Target 0 now applies to every new indicator, and Lower is undefined there                   | Defined for both directions, and tested                                       |
| The `sort_order` backfill was not safe to run twice, and the rollout window was not covered | Nullable, backfill of NULL rows only, `NULLS LAST`; `NOT NULL` later          |
| Goal Progress had no row definition                                                         | Written under Phase 1, with the note that it differs from the dashboard count |
| In dark, the close hover and focus ring fail on the tints                                   | Tone ink tokens, contrast test, browser check                                 |

Found by me while checking the third pass: reports must not show unsubmitted accomplishment values to others. The rule is now under Phase 1.
