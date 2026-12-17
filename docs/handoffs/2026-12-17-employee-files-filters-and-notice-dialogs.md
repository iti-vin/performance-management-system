# Handoff for 202 Files filters and notice dialogs

2026-12-17 · Designer UI fixes, Run B

## 1. Objective

Match the date range and select filter borders, align the issue confirmation copy, and label the icon controls in Notice to Explain dialogs.

## 2. Current state and verification

Run B is complete locally on `main` at `eed88af`. Run A stays in the same uncommitted checkout. The Git index is empty.

| Check         | Command or environment                                                                                                        | Result                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline      | `pnpm --filter @pms/web exec vitest run date-range-field notice-dialog journal-entry-list dashboard-filter form-errors-clear` | 48 tests pass before the new regressions.                                                                                                                                                                                                                                                                                                                                   |
| Red           | `pnpm --filter @pms/web exec vitest run date-range-field notice-dialog`                                                       | Seven fail and 27 pass. The date trigger uses the divider border. The notice still has the old issue copy and automatically focuses icon controls.                                                                                                                                                                                                                          |
| Green         | `pnpm --filter @pms/web exec vitest run date-range-field notice-dialog journal-entry-list dashboard-filter form-errors-clear` | 54 tests pass across five files. This includes mocked issuance, dismissal without a write, and explanation confirmation focus restoration.                                                                                                                                                                                                                                  |
| Web suite     | `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                                                                       | 2,672 tests pass across 222 files.                                                                                                                                                                                                                                                                                                                                          |
| Static checks | `pnpm lint`, `pnpm typecheck`, and `git -c core.safecrlf=false diff --check`                                                  | Pass.                                                                                                                                                                                                                                                                                                                                                                       |
| Browser       | Synthetic loopback fixture, 320, 375, and 1440 px in light and dark                                                           | Journal and Dashboard triggers match in every combination. Date picker opens and dismisses. Draft and staff confirmation tooltips fit the viewport, stay near the icons, and use 44 px targets. Initial focus opens no tooltip. History and the confirmation Close icon respond to hover. Keep Editing and Close return to the notice where the existing flow calls for it. |

## 3. Decisions and security review

- The baseline light-mode date trigger uses the divider color, `#e2e8f0`. Its neighboring select uses the control border, `#778699`. Both dark triggers already use `#8394ad`. The fix sets the control border on the shared date trigger. Both controls retain the same 1 px border, 44 px height, 8 px radius, and background in each theme.
- HR sees **Issue Notice to Explain?**, **Keep Editing**, and **Issue NTE**. The existing warning and confirmation callback carry through.
- The same strings label the NTE icon controls and their tooltips. Render composition keeps each icon a single interactive element. Tooltip portals stay inside the active modal so the label stays accessible. Notice and reason dialogs focus their popup on open. NTE alert confirmations focus the safe secondary action. Shared confirmation callers opt in.
- The web diff changes static copy, styling, focus, and tooltip presentation. Existing action callbacks and status and role gates still control visibility. Server-side notice ID checks, request validation, authenticated transport, and backend guards stay in force. No new endpoints, data exposure, unsafe rendering, or dependency changes appear in the diff. No findings in this scoped review.

## 4. Rejected or deferred approaches

- A global outline button change would affect unrelated callers. The shared date trigger covers both verified consumers.
- A body-level tooltip portal can fall outside the modal accessibility tree. The popup ref supplies the portal container.
- Extend the opt-in to other modules only when their dialogs need the same treatment.

## 5. Files and Lean Report

All entries are complete and uncommitted. Lines count added lines in the Run B diff.

| Requirement                                     | Rung                                                  | Evidence                                                                                                                                                         | Lines added |
| ----------------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Match the input edge                            | 2, reuse the existing border token                    | `web/src/components/molecules/date-range-field.tsx`                                                                                                              | 1           |
| Label notice controls and issue actions         | 2, reuse the existing tooltip and confirmation        | `web/src/features/employee-files/components/notice-dialog.tsx`, `web/src/features/employee-files/components/notice-explanation.tsx`                              | 48          |
| Keep tooltip and initial focus inside the modal | 2, compose the existing dialog and Tooltip primitives | `web/src/components/molecules/dialog-icon-tooltip.tsx`, `web/src/components/molecules/confirmation-dialog.tsx`, `web/src/components/molecules/reason-dialog.tsx` | 54          |
| Cover appearance and interactions               | 2, extend the component tests                         | `web/tests/component/date-range-field.test.tsx`, `web/tests/component/notice-dialog.test.tsx`                                                                    | 103         |

This snapshot and its row in `docs/handoffs/README.md` record Run B. The commands and outcomes are in section 2.

## 6. Constraints

Run B only. Keep both runs uncommitted on `main`. Leave user dev servers on ports 3000 and 4000 running. The user runs SQL. Keep personnel data, credentials, and private design links out of tracked files.

## 7. Review scope

Run B changes web components and component tests. Dashboard shares the date control and is included in browser verification. Independent review is pending. The browser fixture uses compiled PMS CSS and synthetic data with stubbed navigation. Signed-in navigation, deployed fonts, and live notice mutations remain unverified. Employee explanation confirmation is covered by component tests.

## 8. Open items

Review Run B independently when a reviewer is available. Continue with another run only when requested.

## 9. Opening prompt

> Read `.claude/prompts/designer-ui-fixes.md` and the Run A and Run B handoffs. Both runs are implemented and uncommitted on `main`. Preserve them. Follow only the next run I specify. Use test-first verification and a separate handoff. Leave live records, SQL, Git history, and user dev servers alone.
