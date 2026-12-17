# Written Feedback with no text (C3)

2026-12-17 · Run C, item C3 of `docs/plans/2026-12-17-designer-ui-issues.md`

This file supersedes what `2026-12-17-reviews-results-links.md` and `2026-12-17-dialog-focus-ring.md` say about C3: both call it open.

## Objective

A review that cannot be edited and has no written feedback shows no Written Feedback card, and the designers report the feedback as missing.

## State

Done on `main` at `eed88af`, uncommitted with Runs A to E. The plan default is applied. **The record that the designers reported is not confirmed:** if its stored text fails to show, this change does not fix that.

| Check                                                                           | Result                                                                                                                                                          |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red `pnpm --filter @pms/web exec vitest run evaluator-scoring-form review-page` | 2 fail, 111 pass: no card for a reader who holds the answers                                                                                                    |
| The 2 guard tests (withheld answers show no card)                               | Pass at red. Proven by mutation: with the guard removed both fail; restored                                                                                     |
| Green, same command                                                             | 113 pass                                                                                                                                                        |
| `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                         | 2,698 pass across 223 files                                                                                                                                     |
| `pnpm lint`, `pnpm typecheck`                                                   | Pass                                                                                                                                                            |
| Browser, HR, read only                                                          | A completed manager review shows "No written feedback." in dark at 1024 px and light at 320 px, with no sideways scroll. An anonymous peer review shows no card |

## Decision

The card reads "No written feedback." only when `review.response` is not null. The API sends null for a restricted view, for another person's anonymous review, and for a review with no submitted version that the caller may read, so the page claims nothing there. No new field or request.

## Files

| File                                                                          | Change                                  |
| ----------------------------------------------------------------------------- | --------------------------------------- |
| `web/src/features/evaluations/components/written-feedback.tsx`                | `hasAnswers` prop and the empty line    |
| `web/src/features/evaluations/components/evaluator-scoring-form.tsx`          | Passes `hasAnswers`                     |
| `web/src/app/(workspace)/reviews/[assignment-id]/review-content.tsx`          | `hasAnswers={review.response !== null}` |
| `web/DESIGN.md`                                                               | One sentence on the empty state         |
| `web/tests/component/evaluator-scoring-form.test.tsx`, `review-page.test.tsx` | 4 tests                                 |

The evaluations component and the review page wait for the module owner's review.

## Open items

- Confirm with the designers which review their screenshot shows.
- Not verified: on an anonymous review that an administrator opens, the Behavioral Performance card still renders with no answers loaded. Whether its questions read "No answer" was not checked. It predates this work.
- Still open from the earlier handoffs: the PIP staff view (tests only), the notice issue and close confirmations in a browser, real saves and publishes, and the owner's review of the Run C backend and contract and of the PIP and template changes.

## Opening prompt

> Read this handoff and the earlier ones of 2026-12-17. All five designer runs are implemented and uncommitted on `main`. Commit only when the user asks.
