# Dialog focus ring, and the review of designer runs A to E

2026-12-17 · Follow-up to Run B of `docs/plans/2026-12-17-designer-ui-issues.md`

## Objective

A notice dialog that opens from a link or the keyboard draws a 2 px focus ring around the whole box. Run B focuses the box so that no icon button opens with its tooltip; the box holds the focus and is not a control, so it draws no ring.

## State

Fixed on `main` at `eed88af`, uncommitted with Runs A to E.

| Check                                                                           | Result                                                                                                                                                       |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Red `pnpm --filter @pms/web exec vitest run notice-dialog`                      | 3 fail, 24 pass: the box has no `outline-none!`                                                                                                              |
| Green, same command                                                             | 27 pass                                                                                                                                                      |
| `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                         | 2,694 pass across 223 files                                                                                                                                  |
| `pnpm lint`, `pnpm typecheck`                                                   | Pass                                                                                                                                                         |
| Browser, HR, read only, dark theme, 1024 x 768, notice opened with the keyboard | The box has the focus and `:focus-visible`, and no outline. Without the class it has a solid outline. Tab moves to History, which shows its ring and tooltip |

## Decision and correction

`DialogContent` already has `outline-none`, but the focus rule of `web/src/styles/surfaces.css` is outside every layer, so it wins over the utility. `DIALOG_BOX_CLASS` adds `outline-none!`. It covers every dialog that uses the shared box class; their buttons and fields keep their rings. The Run B handoff does not mention this ring.

Changed: `web/src/components/molecules/dialog-layout.ts`, `web/tests/component/notice-dialog.test.tsx`. A class on a dialog box: no input, data, or access change.

## Review of Runs A to E (same day, read only apart from the fix above)

Checks passed: backend 1,428, shared types 204, web build 39 of 39 pages.

Open:

- C3 (Written Feedback) is not done. On one completed manager review the card is absent; the result page shows its own Written Feedback section from text answers. The record that the designers reported still needs to be identified, or the plan default applies ("No written feedback.").
- Run D is proven by tests only. The only plan in the database belongs to the signed-in HR account, so the browser shows the subject view.
- The issue and close confirmations of a notice were not opened in a browser: no draft or open notice exists. Real saves (Run A) and publishes (Run E) were not tried.
- The backend and contract part of Run C, and the PIP and template changes, wait for the module owner.

For a decision:

- `resultId` is null before the release of a cycle, also for HR, who may read a finalized result. The plan states both rules for C2.
- `resultId` is required in `reviewDetailSchema`: deploy the backend before the web, or make the field optional.
- A result opened from a review says "Back to Results", a page with no menu link after C1.

## Not verified

Light theme and the reason dialogs in a browser for this fix, other browsers, and a screen reader. The two-file fix had no second review after the change.

## Opening prompt

> Read this handoff and the five Run handoffs of 2026-12-17. Keep the uncommitted work on `main`. Next is C3 of the designer plan, test first, or the commit when the user asks.
