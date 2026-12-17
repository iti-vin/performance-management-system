# Implementation Plan: designer UI issues (2026-12-17)

**Spec reference:** the designers' "PMS Testing" document, two tabs. The link is in the local prompt (`.claude/prompts/`), not here: this repository is public.

**Base:** `main` at `eed88af` (pull request 27 merged).

## Global constraints

- `AGENTS.md`: test first (show the red run), the lean code ladder, a security review per run, a new handoff per run in `docs/handoffs/`.
- No new dependency. Design tokens only, no edit of `--base-*` or `--status-*` colors.
- Web: read `web/llm.txt` and `web/DESIGN.md` before a change; read the Next docs in `node_modules` before an API.
- The user runs all SQL. No database change is planned here.
- Commit and push only when the user asks.
- The review cycles, PIP, and templates modules have another owner (the senior developer): list each change in the handoff.

## Already done in pull request 27: ask the designers to retest

Their screenshots of these items show the build before the merge. Each was seen in a browser on 2026-12-16 or 17.

| Document item                                        | State on `main`                                              | Recorded difference from the images                            |
| ---------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------- |
| Cycles: the register has tabs                        | No tabs; search and three filters                            | None                                                           |
| Cycles: Assessment Visibility shows three checkboxes | The matrix in step 4 and step 5                              | HR column checked and read only; rows follow the chosen stages |
| Cycles: step 5 is not aligned                        | Four numbered cards                                          | Plan of 2026-12-15, section 5                                  |
| Cycles: Cycle Details overview and tabs are old      | New header, four figure cards, Reviewees and Progress tables | No red tile; no days fact on a draft; History tab stays        |
| PIP: summary cards above the table                   | Removed                                                      | None                                                           |

Not the same yet: the Results tab has no Action column (now item C4), and a draft cycle opens in the wizard, while the overview image shows a Draft details page with "Edit Cycle". That page is not planned: ask the designers.

## Open items

Order: run A first (bug), then B, C, D, E.

### Run A: a saved record reports an error (bug)

**Cause, from the code (not reproduced yet):** `POST journal-entries` and `POST nte-notices` answer 201. `web/src/api/authorized-requests.ts` (`isWrite`) accepts only 200 and 4xx, so the client throws after the backend saved, and the user reads "The entry could not be added. Try again." Each retry adds another entry, and a journal entry cannot be deleted. Entries already duplicated stay; only SQL that the user runs removes them.

- [ ] **A1. Test.** New `web/tests/integration/file-actions-create.test.ts`: with the API answering 201, `addJournalEntry` and `saveNoticeDraft` return success, and the request's `validateStatus` accepts 201. Red first.
- [ ] **A2. Fix.** Add `createAuthorized(path, accessToken, body)` (accepts 201 and 4xx) to `web/src/api/authorized-requests.ts`; use it in `postJournalEntry` and `postNotice` of `web/src/features/employee-files/api/file-requests.ts`. Deferred: the PIP and review cycle copies of this helper stay until one of them changes.
- [ ] **A3. Verify.** `pnpm --filter @pms/web exec vitest run file-actions employee-file-forms`.

### Run B: 202 Files

- [ ] **B1. Filter borders differ.** First measure both triggers (border, height, radius, background) in light and dark. Known from the code: `SelectTrigger` draws `border-input`, `components/molecules/date-range-field.tsx` draws the outline button (`border-border`). Make the date trigger match. It is shared: check every page that uses it. Test the class; browser check.
- [ ] **B2. Issue dialog words.** `features/employee-files/components/notice-dialog.tsx`: title "Issue Notice to Explain?", confirm "Issue NTE", cancel "Keep Editing". Test in `tests/component/notice-dialog.test.tsx`.
- [ ] **B3. Tooltips on the icon buttons of the notice dialogs** (History, Edit draft, Close, and the close button of its confirm dialogs) with `components/ui/tooltip.tsx`, same words as their `aria-label`. The dialog focuses a button when it opens: the tooltip shows on hover and on keyboard focus only, not on that first focus. Test both.

### Run C: Reviews and Results

Blast radius: `packages/shared-types`, `backend/src/modules/review-cycles`, `web`. The senior developer reviews the backend part.

- [ ] **C1. Remove "View Results" from All Reviews** (`features/review-cycles/components/reviews-page-frame.tsx`). It is the only in-app link to `/reviews/results` besides notifications.
- [ ] **C2. "View Results" on a completed review.** The review detail does not know the result. Add `resultId: id | null` to `reviewDetailSchema` (`packages/shared-types/src/dtos/review-detail.schema.ts`). `review-assessment.service.ts` sets it to the participant id only when `resultAccess` of the viewer is not `none`, and null in the restricted (`row`) answer. This adds a snapshot read and a visibility read to each review detail. The button in the header of the review page links to `/reviews/results/{resultId}`. Tests first: the contract keeps the field; null before release, for an outsider, for a peer reviewer, and in a restricted answer; the web shows the button only with an id.
- [ ] **C3. Written Feedback is missing in review details.** First read that review in a browser: if its stored answer has text that does not show, find that cause. Otherwise: `features/evaluations/components/written-feedback.tsx` returns nothing when read only and empty. Show the card with "No written feedback." when the viewer has the answers; show nothing when they are withheld (restricted or anonymous), so the page never claims that there is none. Tests in `evaluator-scoring-form.test.tsx`.
- [ ] **C4. Results tab of Cycle Details: an Action column** with "View Results" (the designers' newer image). `CYCLE_COLUMNS` in `features/review-cycles/components/results-table.tsx`; the name stays a link. Test in `cycle-details.test.tsx`.

### Run D: PIP plan page

`web/src/app/(workspace)/pip/[plan-id]/plan-content.tsx` and `features/pip/components/plan-record.tsx`. The backend rules do not change.

- [ ] **D1. A draft has no "History" and no "Cancel Plan".** Only Edit Plan and Activate Plan. Decided by the user. Consequence: a wrong draft cannot be discarded; report it to the designers.
- [ ] **D2. An active plan has no "Close Plan".** It shows History, Cancel Plan, Add Weekly Plan. When the plan can close, "Review Final Outcome" is the primary button and opens today's close dialog. Decided: it shows when every week is assessed, met or not. "Add Weekly Plan" then stays beside it only while a latest week is not met (a follow-up is still possible); when all are met, Review Final Outcome takes its place.
  - "Can close" is one pure web function with its own tests: at least one week, every week assessed, every source covered or excluded (the blockers of `pip-outcomes.service.ts`). The backend stays the authority and answers 422.
- [ ] **D3. Tests** in `tests/component/pip-pages.test.tsx` or `pip-outcomes.test.tsx`: draft, active and open, active all met, active with a missed week, and each blocker.

### Run E: templates

- [ ] **E1. Publishing has no confirmation, for behavioral and KPI goal templates.** Decided by the user. The dialog was the only warning that a published version cannot be changed. Files: `behavioral-template-create-form.tsx`, `behavioral-template-details-view.tsx`, `behavioral-template-edit-form.tsx`, and the three `goal-template-*` twins; keep "Update this template?". Delete `services/publish-confirmation.ts` when nothing reads it, rewrite `goal-template-publish-confirmation.test.tsx` and the tests that open the dialog. The success toast stays. Block a second click while the publish runs.
- [ ] **E2. KPI preview: no "Back to Builder" button.** `kpi-goal-template-editor.tsx` and `template-editor-actions.tsx`: in a preview the back link reads "Back to Edit Template" and leaves the preview; unsaved input stays. The behavioral preview keeps its button (not reported).
- [ ] **E3. KPI preview matches the image.** Only when `isPreviewing` (the published details page is read only and stays as it is): title "KPI Goal Template Builder", subtitle "Preview the quantitative assessment indicators.", and one "Goals Performance" card with the template name under it (no Basic Information card): Indicator, Weight, Target, Actual Result (disabled inputs, decided), Achievement ("Pending input"), Score ("- / 5.0"). Reuse the table primitives, and `goal-achievement-table.tsx` only if it takes this without made-up data. Test in a new `kpi-goal-template-preview.test.tsx`; 375 px check.

## Verification of each run

`pnpm --filter @pms/web exec vitest run`, `pnpm lint`, `pnpm typecheck`; run C also `pnpm build:packages`, the backend suite, and `tsc --noEmit`. Browser at 320, 375, and 1440, light and dark, read only unless the user allows a write.

## Questions left (the default is used when not answered)

| #   | Question                                                                                    | Default                    | Gates |
| --- | ------------------------------------------------------------------------------------------- | -------------------------- | ----- |
| 1   | Is a completed review enough as the way to a result, without "View Results" on All Reviews? | Follow the designer        | C1    |
| 2   | Should a draft cycle have a details page with "Edit Cycle", as the overview image shows?    | No: it opens in the wizard | none  |
