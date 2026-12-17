# Handoff: PIP plan actions

2026-12-17. Run D of the designer UI fixes.

## Objective and state

The staff PIP header keeps Edit Plan and Activate Plan on drafts. Active plans show Review Final Outcome only when eligible to close. The changes are uncommitted on `main` at `eed88af`, alongside the existing changes for Runs A, B, and C. Run C Written Feedback verification stays open.

## Decisions

- Skip the draft history read and omit its cancellation action. Staff cannot discard a mistaken draft through this page. The PIP owner and designers need to know about that consequence.
- Require an active plan, at least one week, an assessment for every week, covered or excluded sources, and no pending referral review. Check the actual detail rows. The close endpoint rechecks eligibility under the plan lock.
- Keep Add Weekly Plan as the primary action until Review Final Outcome becomes available. When both are available, use the existing outline variant for Add Weekly Plan. The latest week of each chain decides whether that link remains. A missed update counts as met if its verified actual reaches the target. Per-week follow-up links retain their existing rules.
- Reuse the Close Plan? dialog, required completion note, close action, and refusal display. Keep History for other staff states when the API supplies it. Keep existing subject actions, including for HR and managers on their own plans.

## Lean Report and inventory

| Requirement                                         | Rung | Evidence                                                 | Added production lines |
| --------------------------------------------------- | ---- | -------------------------------------------------------- | ---------------------: |
| Select staff header actions and skip draft history  | 6    | `web/src/app/(workspace)/pip/[plan-id]/plan-content.tsx` |                      9 |
| Calculate eligibility and the latest-week shortfall | 7    | `web/src/features/pip/services/final-outcome.ts`         |                     20 |
| Reuse PMS buttons and the close dialog              | 2    | `web/src/features/pip/components/plan-record.tsx`        |                      7 |

Tests change in `web/tests/component/pip-pages.test.tsx`, `web/tests/component/pip-outcomes.test.tsx`, and `web/tests/unit/pip-plan-view.test.ts`. The index gains this handoff. A shared close policy across packages would need an approved cross-workspace change. The current task only needs the server-side web predicate.

## Verification

| Check              | Command or method                                                                                                     | Result                                                                                                                                                                                                                                                                                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline           | `pnpm --filter @pms/web exec vitest run pip-pages pip-outcomes --maxWorkers=2`                                        | 69 passed                                                                                                                                                                                                                                                                                                                                                  |
| Red                | `pnpm --filter @pms/web exec vitest run pip-pages pip-outcomes --maxWorkers=2 --reporter=dot`                         | 16 expected failures, 63 passed. Old header actions and the draft history read were present. Review Final Outcome was absent.                                                                                                                                                                                                                              |
| Focused green      | `pnpm --filter @pms/web exec vitest run pip-pages pip-outcomes pip-plan-view pip-planning pip-actions --maxWorkers=4` | 113 passed across five files                                                                                                                                                                                                                                                                                                                               |
| Full web suite     | `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                                                               | 2,698 passed across 222 files                                                                                                                                                                                                                                                                                                                              |
| Lint and typecheck | `pnpm lint`, `pnpm typecheck`                                                                                         | Pass                                                                                                                                                                                                                                                                                                                                                       |
| Browser            | Isolated loopback fixture with real plan components and compiled PMS styles                                           | 24 combinations pass across 320, 375, and 1440 px in light and dark, using draft, in-progress, met, and shortfall plans. Verified header actions, wrapping, lack of horizontal overflow, 44 px targets, button hierarchy, visible focus, and dialog bounds. Escape restored trigger focus at all six widths and themes. Footer Cancel also restored focus. |

The first typecheck caught a test fixture that inferred its assessment as null. The fixture now constructs a typed assessment separately. A simulated server refusal displayed the blocker in the browser and returned focus to the trigger. The component test for activation focuses the alert. The fixture preview is stopped. The user's dev servers stayed running.

## Scoped security review

No findings identified in the Run D diff. The server-side web detail uses the existing authorized staff result. The subject branch returns before staff callbacks are bound. The close action validates the GUID and note, and the backend rechecks the authenticated company, staff scope, current state, and close blockers inside the transaction. Run D adds no client data fields, new endpoints, dependencies, or database changes. Signed-in verification and independent PIP owner review remain open. No live plan was mutated.

## Continuation

Keep earlier uncommitted work. Commit and push only when asked. Use synthetic records for mutation checks. The user signs in for live browser verification and runs any SQL. Do not restart the dev servers on 3000 and 4000. Start another designer run only on request.

> Review Run D on `main` using this handoff. Preserve the existing uncommitted changes. Verify the staff PIP header on authorized read-only records, and record the independent review separately.
