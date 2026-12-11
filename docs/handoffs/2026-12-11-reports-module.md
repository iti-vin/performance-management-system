# Reports module: ten reports as PDF and CSV

State on 2026-12-11. Branch `feat/auth-reports-kpi`, committed on top of `f9a9f9b`, after the sign-in and KPI builder commits.

## Objective

`/reports` was a placeholder. It now has ten report cards, a filter dialog, and a PDF viewer dialog on the same page, for HR and managers. The plan is `docs/plans/2026-12-11-reports-and-kpi-builder.md`; its first section lists what differs from it.

## Current state

| Check                                          | Result               |
| ---------------------------------------------- | -------------------- |
| Web `vitest run`                               | 191 files, 2117 pass |
| Web `eslint .`, `pnpm typecheck`, `pnpm build` | clean                |
| Backend `vitest run`                           | 68 files, 1388 pass  |
| Backend `tsc --noEmit`, `pnpm lint`            | clean                |
| `shared-types` `pnpm test`, `pnpm lint`        | 200 pass, clean      |

**Verified against the developer's local database, read only:** HR got all ten reports with rows. A manager got their team only, and one notice (no draft or cancelled one). An employee got 403 on every report.

**Verified in a browser:** filter dialog and viewer at 1320 px light and 375 px dark; the PIP report (16 columns) is readable on A4; zoom, More menu, loading state; on a production build the PDF worker loads with no console error.

**Not verified:** the download and print buttons in a real browser, Firefox, Safari (print goes through a hidden frame), dark theme at desktop width, a screen reader, a report near 2,000 rows (speed), the expired-session message in a browser (covered by a test).

## Decisions

| Decision                                                                                   | Reason                                                                        |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| The viewer is a dialog, never a new page                                                   | The user supplied that layout                                                 |
| jsPDF and jspdf-autotable make the PDF on the web server; react-pdf and pdfjs-dist draw it | Libraries the user named. The token stays in the httpOnly cookie              |
| `pdf-lib` and `pdfkit` are not installed                                                   | Both were named by the user, but nothing calls them. Open item                |
| `@react-pdf/renderer` was tried and removed                                                | Not on the user's list                                                        |
| A4 landscape, Helvetica                                                                    | As the supplied page. Poppins needs font files                                |
| Behavioral reads the stored evidence, never raw responses                                  | The finalization already hides thin anonymous groups                          |
| One row per KPI indicator in Goal Progress                                                 | The user chose KPI accomplishments. The dashboard counts one report per cycle |
| Values of an unsubmitted accomplishment or weekly update are never shown                   | The rule of the record pages                                                  |
| Route paths have no file extension                                                         | So `proxy.ts` guards them                                                     |
| A redirected or non-PDF answer reads "Your session ended" or "could not be read"           | With no session the guard answers the login page with status 200              |

## Security review

Read line by line: controller, reader, service, results and accomplishment readers, the notice, journal, PIP, cycle, and behavioral loaders, and the web download route.

| Severity      | Finding                                                                                                                                    | State                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Low (CWE-200) | A manager's cycle choices listed every cycle of the company                                                                                | Fixed in `backend/src/modules/reports/services/reports.service.ts`, with a test                              |
| Low (CWE-770) | Each report loads the company rows of its tables and filters in memory; the 2,000 row limit applies after the load; there is no rate limit | Open. Only HR and managers reach it. Move filters into the queries when a company's data makes a report slow |

Checked, no finding: role and company come from the account; unknown report id is 404 and unknown query key 400; journal rows are never wider than the journal pages; the notice register sends no body and no explanation; CSV text cells that start with a formula character keep the apostrophe (only real numbers do not); file names are built from the report id and validated dates; answers are `no-store`.

`pnpm audit --prod`: 5 advisories (1 critical, 2 high, 2 moderate), all through `web > shadcn` (`cross-spawn`, `minimatch`), present before this work. None for the four new libraries.

## Constraints and corrections from the user

- Report viewing after Generate is a dialog on the same page.
- A loading state shows while the report is made; the dialog keeps its rounded corners.
- Existing color tokens for the module. The viewer toolbar adds six `--pms-pdf-*` tokens from the supplied image: confirm them.

## Open items

1. **HR:** rating bands (4.5, 4.2, 3.5) in `reports/evaluation-summary.ts` are an assumption.
2. **HR:** "KPI score (%)" is the 1 to 5 component divided by 5, not an achievement rate.
3. **User:** is `pdf-lib` or `pdfkit` still wanted, and for what.
4. Peso sign and other characters outside Helvetica are replaced in the PDF.
5. No milestones, journal follow-ups, or observed-rating counts: the data does not exist.
6. **Senior developer review:** the notice read rule moved from `nte-notices.service.ts` to `202-files/services/notice-readers.ts` (same behavior), and `pnpm-workspace.yaml` got `core-js: false` under `allowBuilds` (an install script of a jsPDF dependency).

## Files

| Area         | Files                                                                                                                                | State               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| Contract     | `packages/shared-types/src/dtos/report.schema.ts`, `src/index.ts`, `test/report.test.mjs`                                            | new, edited, new    |
| API          | `backend/src/modules/reports/` (controller, service, readers, ten loaders, specs), `app.module.ts`                                   | new, edited         |
| Shared rules | `review-cycles/services/results.service.ts` (exports `canRead`), `202-files/services/notice-readers.ts`, `nte-notices.service.ts`    | edited, new, edited |
| Web          | `features/reports/`, `app/(workspace)/reports/` (`page.tsx`, `loading.tsx`, `[report-id]/pdf` and `csv` routes)                      | new, page replaced  |
| Web shared   | `constants/listing-pages.ts`, `styles/colors.css`, `utils/csv.ts`, `tests/setup.ts`, `package.json`, lockfile, `pnpm-workspace.yaml` | edited              |
| Docs         | `web/DESIGN.md`, `api-contracts.md`, `project-structure.md`, `system-architecture.md`                                                | edited              |

`web/images/` holds the supplied mockups. It is untracked: never commit it (public repository).

## Opening prompt

> Continue the PMS Reports module. Read AGENTS.md and docs/handoffs/2026-12-11-reports-module.md. The work is on branch feat/auth-reports-kpi. Start with the open items.
