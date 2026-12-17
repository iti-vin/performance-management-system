# Handoff for Reviews and Results links

2026-12-17 · Designer UI fixes, Run C

## 1. Objective

Move the Results action from the All Reviews header to completed review details with a readable released result. Add an Action column to the Cycle Details Results tab. Verify the reported missing Written Feedback on the source review before changing its empty state.

## 2. Current state and verification

C1, C2, and C4 are implemented and uncommitted on `main` at `eed88af`. The Run A and Run B edits remain in the checkout. C3 is pending signed-in verification. The local app opens at its login page. A synthetic review with saved feedback shows that text through the existing renderer. That fixture does not establish the state of the reported record.

| Check                    | Command or environment                                                                                                                                         | Result                                                                                                                                                                                                                                    |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract red             | `node --test --test-name-pattern 'carries a readable result ID' packages/shared-types/test/review-assessment.test.mjs`                                         | 1 fails. The schema drops the ID.                                                                                                                                                                                                         |
| Backend red              | `pnpm --filter @pms/backend exec vitest run review-assessment.service.spec`                                                                                    | 18 fail, 145 pass. The new ID is missing from ordinary and restricted responses.                                                                                                                                                          |
| Web red                  | `pnpm --filter @pms/web exec vitest run reviews-figma review-skeletons review-page cycle-details --maxWorkers=4`                                               | 4 fail, 186 pass. The old header action still shows, and the detail action and cycle table column are absent.                                                                                                                             |
| Package build and suite  | `pnpm build:packages`, `pnpm --filter @pms/shared-types test`                                                                                                  | Build passes. 204 tests pass.                                                                                                                                                                                                             |
| Backend focused and full | `pnpm --filter @pms/backend exec vitest run review-assessment.service.spec results.service.spec`, `pnpm --filter @pms/backend test --maxWorkers=4`             | 197 focused and 1,428 full tests pass. The suite prints expected logs from error-path tests.                                                                                                                                              |
| Web focused              | `pnpm --filter @pms/web exec vitest run reviews-figma review-skeletons review-page cycle-details review-response sample-wording results-export --maxWorkers=4` | 239 tests pass. An earlier green attempt found an older assertion that still expected six columns. It now expects the Action column.                                                                                                      |
| Web suite                | `pnpm --filter @pms/web exec vitest run --maxWorkers=6`                                                                                                        | 2,675 tests pass across 222 files. jsdom prints navigation messages.                                                                                                                                                                      |
| Static checks            | `pnpm lint`, `pnpm typecheck`, `pnpm --filter @pms/backend exec tsc --noEmit -p tsconfig.json`, `git -c core.safecrlf=false diff --check`                      | Pass.                                                                                                                                                                                                                                     |
| Browser                  | Synthetic Reviews components with compiled PMS CSS at 320, 375, and 1440 px in light and dark                                                                  | All Reviews has no header action. A review with an ID has a 44 px header action. A denied fixture shows no action. The cycle table shows Action in desktop columns and mobile rows, with visible keyboard focus and no document overflow. |

## 3. Decisions and security review

- The review service checks the existing review access first. A row-only response carries `resultId: null` and skips the snapshot lookup. For submitted or completed assignments after cycle release, it reads only `releasedAt` from the snapshot, scoped by cycle and participant.
- Result link eligibility reuses `resultAccess` and the existing visibility read. A result with partial access can be opened. The result endpoint still enforces evidence redaction and whole-result score visibility. An HR administrator reading their own result still uses the Employee column. No score or snapshot evidence is added to the review response.
- The review endpoint retains its JWT guard and GUID validation. Tests cover other-company refusal, peer denial, a denied matrix, partial access, a restricted row, and unreleased cycle or snapshot. The link uses the shared GUID contract and a fixed internal route.
- The shared response requires the nullable field. Deploy the backend that sends it before deploying the web consumer. The cycle action uses the existing result URL with `?from=cycle` and the same accessible link style as the cross-cycle Results list.
- Scoped security review finds no issue in the contract, backend access check, or web links. The backend owner has yet to review this change. Signed-in requests against a live backend remain unverified.

## 4. Deferred work

- C3. Sign in and read the reported review before choosing the feedback fix. If saved text fails to render, trace it through the permitted review response. If the permitted response is confirmed empty, test and add the empty message. Keep restricted and anonymous feedback hidden.
- Use a synthetic fixture for responsive checks while live authentication is unavailable. The fixture stubs server reads and Next navigation. Signed-in navigation and deployed fonts remain unverified.

## 5. Files and Lean Report

All entries are uncommitted. Lines count additions to production code.

| Requirement                                             | Rung    | Evidence                                                                                                                                                                                                                                                                                         | Lines added |
| ------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| Remove top-level Results action                         | 2       | `web/src/features/review-cycles/components/reviews-page-frame.tsx` keeps the shared frame.                                                                                                                                                                                                       | 1           |
| Expose a review result link with existing authorization | 2       | `packages/shared-types/src/dtos/review-detail.schema.ts`, `backend/src/modules/review-cycles/services/review-assessment.service.ts`, `results.service.ts`, and `web/src/app/(workspace)/reviews/[assignment-id]/review-content.tsx` reuse the GUID schema, result access, page header, and Link. | 47          |
| Add the Cycle Details Action column                     | 2       | `web/src/features/review-cycles/components/results-table.tsx` shares the existing result action between both tables.                                                                                                                                                                             | 13          |
| Determine the Written Feedback fix                      | Pending | The affected record needs a signed-in read.                                                                                                                                                                                                                                                      | 0           |

Tests changed in `packages/shared-types/test/review-assessment.test.mjs`, `backend/src/modules/review-cycles/services/review-assessment.service.spec.ts`, and web component tests `cycle-details`, `results-export`, `review-page`, `review-skeletons`, `reviews-figma`, and `sample-wording`. The web integration test `review-response` uses the updated contract fixture.

## 6. Constraints

Run C only. Keep the checkout uncommitted. The user runs SQL. Leave the dev servers on ports 3000 and 4000 running. Keep private design references, personnel data, and credentials out of tracked files.

## 7. Review scope

The review-cycles owner reviews `resultIdOf` in `review-assessment.service.ts` and the narrowed argument type of `resultAccess` in `results.service.ts`. Confirm backend and web rollout order. Independent review remains pending.

## 8. Open items

C3 needs a signed-in, read-only check on the reported review. Resume with that check and a failing test. Ask the review-cycles owner to review the backend and shared contract before merge.

## 9. Opening prompt

> Continue Run C from `.claude/prompts/designer-ui-fixes.md` and this handoff. Keep the uncommitted Runs A, B, and C on main. C1, C2, and C4 are implemented. Read the reported review before changing Written Feedback. Use test first and keep restricted and anonymous content private. Leave SQL and the existing dev servers alone.
