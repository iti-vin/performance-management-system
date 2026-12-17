# Handoff for 202 Files creation responses

2026-12-17 · Designer UI fixes, Run A

## 1. Objective

Treat a successful Journal Entry or Notice to Explain draft creation as saved so HR can return to the employee file without retrying the operation.

## 2. Current state and verification

Complete locally on `main` at `eed88af`. Changes are uncommitted. The plan remains present as a pre-existing untracked file. The designer screenshots show the journal form reporting an error after a record appears in the journal.

| Check          | Command or environment                                                    | Result                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Red            | `pnpm --filter @pms/web exec vitest run file-actions-create`              | Both `201` cases return the old generic failure. Two fail, two pass.                                                                                                      |
| Green          | `pnpm --filter @pms/web exec vitest run file-actions employee-file-forms` | 17 tests pass. Each creation sends one authenticated POST and refreshes once. A `422` maps to the field and a `500` returns the generic error. Neither failure refreshes. |
| Web suite      | `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                   | 2,666 tests pass across 222 files.                                                                                                                                        |
| Lint and types | `pnpm lint` and `pnpm typecheck`                                          | Both pass.                                                                                                                                                                |
| Browser        | Both form components in an isolated fixture using compiled PMS styles     | Both themes at 320, 375, and 1440 px. No horizontal page overflow. Save buttons fit and measure 44 px tall. Form fields use one column on mobile and two on desktop.      |

## 3. Decisions and security review

- Both create controllers return `201`. The server actions already expect that status. `createAuthorized` allows `201` and `4xx` so the action can reach its existing success and refusal handlers. Ordinary writes retain the `200` and `4xx` contract.
- The new helper reuses the server-only bearer header, JSON response, API URL resolver, and timeout. Its two callers use fixed endpoint paths. The actions validate input through the existing shared schemas and preserve sanitized failure handling. Backend controllers retain JWT and HR guards and service-level company checks. The `500` test confirms the internal response message stays out of the form. No findings in the changed request path. No dependency changes.

## 4. Rejected or deferred approaches

- Broadening ordinary writes would change the transport contract for unrelated callers. Keep the create status explicit.
- Consolidate the PIP and Review Cycles create helpers when one of those callers needs a change. Their duplication stays outside Run A.
- Existing duplicate records remain for the user to handle. Run A changes response handling for future saves.

## 5. Files and Lean Report

| Requirement                        | Rung                                  | Evidence                                               | Lines added |
| ---------------------------------- | ------------------------------------- | ------------------------------------------------------ | ----------- |
| Pass `201` and retain API refusals | 2, reuse the existing request config  | `web/src/api/authorized-requests.ts`                   | 9           |
| Route the two creates              | 2, reuse the create helper            | `web/src/features/employee-files/api/file-requests.ts` | 3           |
| Verify real action behavior        | 2, reuse the Vitest transport pattern | `web/tests/integration/file-actions-create.test.ts`    | 87          |

This snapshot and its row in `docs/handoffs/README.md` record Run A. The commands and outcomes are in section 2.

## 6. Constraints

Run A only. Keep work on `main` uncommitted. Leave dev servers on ports 3000 and 4000 alone. The user runs SQL. Browser verification uses synthetic data and no live saves. Keep personnel data, credentials, and private design links out of tracked files.

## 7. Review scope

The patch affects the web request layer for 202 Files. Independent review remains pending. The signed-in workspace, navigation after a real save, and persisted record count remain unverified.

## 8. Open items

Retest the signed-in save flow only with explicit permission to create records. Continue with Run B only when requested.

## 9. Opening prompt

> Read `.claude/prompts/designer-ui-fixes.md` and the Run A handoff. Run A is implemented and uncommitted on `main`. Preserve it. Follow only the next run I specify, including test-first verification and a separate handoff. Leave live records, SQL, Git history, and existing dev servers alone.
