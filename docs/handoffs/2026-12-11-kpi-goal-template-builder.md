# KPI goal template builder redesign and tinted save notices

State on 2026-12-11. Branch `feat/auth-reports-kpi`, committed on top of `f9a9f9b`, between the sign-in and reports commits.

## Objective

The builder follows the supplied images: new header, cards, drag, move and duplicate, and five scoring levels in place of the matrix editors. Publish and draft notices are tinted.

## Current state

| Check                                             | Result                  |
| ------------------------------------------------- | ----------------------- |
| Web `vitest run`                                  | 191 files, 2117 pass    |
| Web `eslint .`, `pnpm typecheck`, `pnpm build`    | clean                   |
| Backend `vitest run`, `tsc --noEmit`, `pnpm lint` | 1388 pass, clean, clean |
| `shared-types` and `database` tests               | 200 and 31 pass         |

**Verified in a browser:** builder at 1320 px; publish notice (light) and draft notice (dark) with a visible focus ring on close; scoring levels at 375 px dark with no sideways scroll.

**Verified with a real save (local database):** a two-indicator draft was created, indicator 2 moved above indicator 1, saved, and reloaded. The screen and the server both showed the new order (`sortOrder` 0 and 1), and the five levels came back with no "scored another way" warning. The draft "ZZ reorder test" stays in that database: the app has no template delete.

**Not verified:** publishing from the new screen, drag by touch or keyboard in a browser, Firefox, Safari, a screen reader.

## `sort_order`: the order is saved

The migration ran on the developer's local database on 2026-12-11 (24 indicators in 14 versions, each with its own place). Every save writes the list position; the template tree, the accomplishment record, the result snapshot, and the reports read in that order. Existing templates and accomplishment records open in a browser after the change.

**Every other database needs the migration before this code runs**, or each read of a KPI indicator fails:

```
psql "<your connection>" -v ON_ERROR_STOP=1 -f packages/database/migrations/2026-12-11-kpi-indicator-sort-order.sql
```

Release web and backend together: the web now requires `sortOrder` on each indicator the API sends.

`NOT NULL` is a later, separate step. Results finalized before this change keep the order stored in their evidence. The id read of the accomplishment write path is not ordered: nothing shows it.

## Decisions

| Decision                                                                                                  | Reason                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The five levels are the numeric threshold scale (`matrixKind` scale, `useForScoring` true)                | The user asked whether the matrix is combined into Scoring Criteria; it is                                                                                     |
| Numbers are actual results in the indicator's unit, not percent of target                                 | The stored scale already reads actual results, and a target of 0 works                                                                                         |
| Defaults: higher x0.9, 1, 1.1, 1.2 of target; lower x0.8, 0.9, 1, 1.1; at target 0: 90 to 120, and 0 to 3 | Multiples collapse at 0                                                                                                                                        |
| Borders follow target and direction only while still default                                              | No stored flag, same behavior after a reload                                                                                                                   |
| A shared border is typed in one box; its copy is disabled                                                 | The user read two open boxes for one number as autofill. A scale stores four numbers, so the two can never differ                                              |
| Total weight sits beside the Performance Indicators heading                                               | It sums that section. The images do not show it. Rejected for now: a copy under every Weight field, for sight while typing far down                            |
| Older scoring stays visible read only; editing converts with a warning                                    | Frozen versions and running cycles never change                                                                                                                |
| Description is required (1 to 2000)                                                                       | The supplied form marks it required. A saved draft without one needs it at its next save. Reading such a template still works (`goal-template-reader.test.ts`) |
| Own toast types styled by `data-type`                                                                     | `components/ui/toast.tsx` had to stay unchanged                                                                                                                |
| The button keeps "Save as Draft"                                                                          | Shared with the behavioral builder; the image writes "Save As Draft"                                                                                           |

## Security review

No finding. Description length is checked in the shared schema and the DTO. A duplicate gets a new local id, so it is never sent with a saved id. No raw HTML and no new dependency in the builder.

## Files

| Area             | Files                                                                                                                                                                                                               | State                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Builder          | `features/review-templates/components/kpi-scoring-criteria.tsx`, `kpi-sortable.tsx`, `kpi-editor-skeleton.tsx`, `services/scoring-tiers.ts`                                                                         | new                            |
| Builder          | editor, basic information, indicator list and panel, number field, matrix reference, saved notice, model, errors, requests, editor state, `indicator-matrix.ts`                                                     | edited                         |
| Removed          | `indicator-matrix-editor.tsx`, `matrix-scale-editor.tsx`, `matrix-table-editor.tsx`, `kpi-scoring-rules.tsx`, and the matrix editor test                                                                            | deleted, no caller             |
| Kept             | `matrix-reference.tsx`, `matrix-boundary-preview.tsx`                                                                                                                                                               | draw stored matrices read only |
| Shared           | `components/molecules/saved-toast.tsx`, `styles/surfaces.css`, the six KPI template route files                                                                                                                     | edited                         |
| Contract and API | `goal-template.schema.ts`, `create-kpi-goal-template.dto.ts`, their tests                                                                                                                                           | edited                         |
| Database         | `migrations/2026-12-11-kpi-indicator-sort-order.sql`, `schema/kpi-goals.sql`, `seeds/kpi-goals.sql`, `schema.test.mjs`                                                                                              | new, edited                    |
| Order            | `kpi-goals/services/indicator-order.ts`, the indicator entity, `kpi-goals.service.ts`, `accomplishments.service.ts`, `result-snapshots.ts`, `reports/services/accomplishment-facts.ts`, the generated indicator row | new, edited                    |

## Open items

1. Run the migration on every other database before the release.
2. The behavioral template list uses the same saved notice, so its notices are tinted too: confirm with the designer.

## Opening prompt

> Continue the KPI goal template builder. Read AGENTS.md and docs/handoffs/2026-12-11-kpi-goal-template-builder.md. Before running it anywhere new, apply the sort_order migration. Start with the open items.
