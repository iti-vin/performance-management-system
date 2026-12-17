# Template publishing and KPI preview

## Objective and state

Run E of the designer UI fixes is implemented on `main` at `eed88af`. The web changes are uncommitted alongside the earlier runs. This supersedes the publish confirmation behavior in the November 25 template handoffs. The updated workflow intentionally publishes immediately after validation.

## Decisions and implementation

- Behavioral and KPI create, draft edit, and draft details screens call their existing server actions on the first Publish Template click. The editor validates the draft, and create and edit parse the request once before submission or update confirmation.
- `useTemplateWrite` bundles the existing transition with a synchronous per-form lock. The lock releases in `finally`. The write controls remain disabled during the transition. Existing server action redirects and list toasts handle successful publishes and drafts saved after a partial publish failure.
- Published-template edits retain Update this template? and the wording about the next version. The six publish dialog call sites and their copy constant are gone.
- The KPI editor keeps its draft state while Back to Edit Template toggles its view. The preview uses a Goals Performance card with current draft indicator rows, disabled Actual Result placeholders, pending achievement, and unknown scores. Published KPI details and the Behavioral preview keep their existing layouts.
- The report achievement table expects a saved accomplishment record. Reuse the responsive table and card directly with draft values so the preview does not construct a report or run scoring.

## Verification

| Check                                                                                                                                                                                                                                                                                                                 | Result                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline template component selection                                                                                                                                                                                                                                                                                 | 96 passed across 7 files                                                                                                                                                     |
| Red `pnpm --filter @pms/web exec vitest run behavioral-template-create-form behavioral-template-edit-form behavioral-template-details-view behavioral-template-preview goal-template-create-form goal-template-edit-modes goal-template-publish-confirmation kpi-goal-template-preview --maxWorkers=4 --reporter=dot` | 10 expected failures, 83 passes. The old dialogs blocked the mock actions and the prior preview lacked the new card and back control.                                        |
| Green with the red selection plus `create-goal-template save-behavioral-template manage-goal-template manage-behavioral-template goal-template-saved-notice`                                                                                                                                                          | 154 passed across 13 files. Regression coverage includes redirects, partial publish failure, success notices, validation, and confirmation for updates.                      |
| `pnpm --filter @pms/web exec vitest run --maxWorkers=6 --reporter=dot`                                                                                                                                                                                                                                                | 2,694 passed across 223 files. Existing unrelated React test warnings, chart size warnings, and jsdom navigation notices appeared.                                           |
| `pnpm lint`, `pnpm typecheck`, `git -c core.safecrlf=false diff --check`                                                                                                                                                                                                                                              | Pass. Typecheck caught a wording test importing the removed helper and the new preview test's unsupported role query option. Removed both stale references and reran checks. |

An isolated browser fixture rendered the production web components with PMS CSS. At 320, 375, and 1440 px in light and dark, Enter opened and exited the preview, draft text survived, the back control measured 44 px tall, and Actual Result inputs were visible and disabled. Long indicator names wrapped in all six combinations. Mobile rows stacked and the desktop table retained its six columns, with no horizontal overflow in the page or table. At 375 px dark for KPI and 1440 px light for Behavioral, double-clicking Publish Template on draft details made one mocked request, showed the disabled state and refusal, and enabled retry. The fixture server is stopped.

## Security and release

Manual review found no new security issues in Run E. Each server action still validates its inputs and reads the access token from the server session. The existing Nest endpoints use JWT and admin guards. Both publish services resolve company scope, lock the draft, and validate its contents before publication. The UI lock covers one mounted form. Cross-session draft creation and network replay behavior remain as before. The preview adds no request, access, credential, or evaluation data.

This is a web-only change and needs no migration or rollout ordering. Signed-in browser checks, real publishes and saves, and independent template-owner review are open. No SQL or live write was performed and the existing development servers were left running.

## File inventory

- Updated six `web/src/features/review-templates/components/*-template-{create-form,edit-form,details-view}.tsx` callers and the Behavioral editor, KPI editor, and shared editor actions.
- Added `components/kpi-goal-template-preview.tsx` and `hooks/use-template-write.ts` within the feature. Removed `services/publish-confirmation.ts`.
- Updated six existing tests for publish and preview behavior, including the plain wording unit suite, and added `web/tests/component/kpi-goal-template-preview.test.tsx`.

## Lean Report

| Requirement                                   | Rung    | Evidence                                                                                              | Production lines added / removed |
| --------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------- | -------------------------------- |
| Direct publish and duplicate-click protection | 2 and 7 | Six existing server action call sites, React transition, and one small lock shared by all six         | 99 / 158                         |
| Draft-preserving KPI preview                  | 2 and 7 | BackButton, SectionCard, DataTable, Input, and Badge. Feature-specific cells read the existing draft. | 120 / 69                         |

Deferred cross-session idempotency. Revisit only if simultaneous creation or request replay requires deduplication beyond the current client guard and server publish transaction.

## Suggested opening prompt

> Review Run E using this handoff. Verify the KPI preview and both template publish flows with a designated test session, preserving the uncommitted changes on main. Obtain authorization before writing live records.
