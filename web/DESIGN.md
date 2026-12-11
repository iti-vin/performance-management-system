# DESIGN.md

HRDotNet Performance Management (PMS) front end. Written 2026-11-10 from the files in `src/styles/` and `src/app/globals.css`.

## 0. How to use this file

- **Target:** web, Next.js 16 App Router, React 19, Tailwind CSS 4, shadcn `base-nova` on Base UI, light and dark theme through `next-themes`.
- **Source of truth:** the CSS files. This file explains them and records the contrast proof. If a value here differs from the CSS, the CSS wins, and this file is corrected.
- **Rule for every change:** a color, size, radius, shadow, or duration that is not already a token is added to the CSS first, then used. Components never hold one-off values.
- **Palette ownership:** the colors in section 2.1 come from the designer. Do not change them without the designer. Every other color is "derived" and says why.

| File | Holds |
| --- | --- |
| `src/styles/colors.css` | Designer palette (layer 1) and PMS color roles (layer 2) |
| `src/styles/surfaces.css` | Canvas, panel, floating, divider, control border, focus, scrim, radius, shadow, focus ring |
| `src/styles/typography.css` | Fonts and the type scale |
| `src/styles/layout.css` | Container, gutter, section, header, control, and touch sizes |
| `src/styles/motion.css` | Durations and easing |
| `src/styles/media.css` | Icon sizes, nav icon stroke, media aspect ratio |
| `src/app/globals.css` | Maps the tokens onto the shadcn roles, dark variant, base rules |

## 1. Theme

- Two themes: light and dark. The `dark` class on `<html>` selects dark.
- `next-themes` owns the class (`attribute="class"`, `defaultTheme="system"`, `enableSystem`). The first visit follows the operating system, and a choice made in the app wins afterwards.
- The switch is in the avatar menu, labeled "Theme", with the current theme written beside it ("Light" or "Dark").
- Tailwind `dark:` utilities use `@custom-variant dark (&:is(.dark *))`.
- The designer's guide defines light colors only. All dark colors are derived.
- The dark canvas is a dark slate (`#111827`), not black. Higher layers are lighter (canvas, panel, floating), because shadows barely show on dark.

## 2. Color

### 2.1 Designer palette (layer 1, `colors.css`)

Source: "HRDotNet Color Design System, Developer Handoff Guide", prepared 2026-11-09. The guide states the values are screenshot-derived and pending Figma verification. The logo gradient angle is also unverified.

**Base** (`--base-*`)

| Token | Hex | Guide usage |
| --- | --- | --- |
| `primary` | `#559CDA` | Primary UI emphasis |
| `secondary` | `#EBF6FA` | Secondary UI fill |
| `on-surface` | `#6D6D6D` | Content on surfaces |
| `on-surface-variant` | `#969696` | Alternate content on surfaces |
| `on-primary` | `#FFFFFF` | Content on primary backgrounds |
| `outline` | `#A8A8A8` | Borders and outlines |
| `outline-variant` | `#CCCCCC` | Alternate border treatment |
| `surface` | `#FFFFFF` | Surface background |
| `gray` | `#F5F5F5` | Neutral UI fill |
| `error` | `#FF4B34` | Error UI emphasis |
| `hrdotnet-logo` | gradient `#559CDA` 0%, `#7BADFF` 27%, `#FFB58D` 76%, `#ED8028` 100% | Brand logo, 90deg preview |

**Status** (`--status-*`)

| Token | Hex | Guide usage |
| --- | --- | --- |
| `failed` | `#CC2E1D` | Failed process or record |
| `cancelled` | `#FF4B34` | Cancelled record |
| `success` | `#FFA500` | Successful process or record |
| `regenerate` | `#00C3CA` | Regeneration action or state |
| `filed` | `#9B51E0` | Filed record |
| `posted` | `#559CDA` | Posted record |
| `closed` | `#969696` | Closed record |
| `approved` | `#1E8449` | Approved record |
| `reviewed` | `#ED8028` | Reviewed record |
| `for-approval` | `#FFB703` | Record awaiting approval |

**Attendance** (`--attendance-*`)

| Token | Hex | Token | Hex |
| --- | --- | --- | --- |
| `working-hours` | `#4FBF73` | `default-schedule` | `#D9B800` |
| `break-time` | `#2E8B57` | `work-schedule` | `#8F8CFF` |
| `tardy` | `#E67A4E` | `change-of-schedule` | `#FFB24A` |
| `undertime` | `#7CA68A` | `excess-hours` | `#80B8FF` |
| `missing-log` | `#E65C5C` | `overtime` | `#3F9DFF` |
| `no-logs` | `#B23636` | `official-business` | `#B180FF` |
| `holiday` | `#FF9999` | `night-differential` | `#5C6BC0` |
| `rest-day` | `#9A9A9A` | `night-differential-overtime` | `#3949AB` |
| `leave` | `#FF6FB5` | | |

**Calendar** (`--calendar-*`)

| Token | Hex | Token | Hex |
| --- | --- | --- | --- |
| `default-schedule` | `#FFF9C4` | `cos` | `#FFDEB2` |
| `work-schedule` | `#DAD9FF` | `overtime` | `#BFE1FF` |
| `processed-logs` | `#DBF3E0` | `rest-day` | `#EBEBEB` |
| `missing-or-no-logs` | `#FFC9C2` | `holiday` | `#FFE2DE` |
| `missed-log` | `#B6F0ED` | `leave` | `#FFD6F2` |
| `cto` | `#EDD2B7` | `official-business` | `#E6CCFF` |

`cto` and `cos` keep the guide's names. Their meanings are not confirmed.

The attendance and calendar tokens are defined and not used yet. They are for the attendance and calendar features.

### 2.2 PMS color roles (layer 2, `colors.css`)

Components read these, not the palette directly.

| Role | Light | Dark | Source |
| --- | --- | --- | --- |
| `--pms-surface` | `--base-surface` (`#FFFFFF`) | same | Guide |
| `--pms-text-on-action` | `--base-on-primary` (`#FFFFFF`) | `#0F172A` | Guide, dark derived |
| `--pms-action` | `#205B99` | `--base-primary` (`#559CDA`) | Derived |
| `--pms-action-hover` | `#194C80` | `#77AEE3` | Derived |
| `--pms-action-pressed` | `#143D67` | `#91BFEB` | Derived |
| `--pms-logo-blue` | `#01A7EC` | same | Derived from the logo cyan |
| `--pms-nav-selected` | `#0172A0` (logo blue 68% over black) | same | Derived |
| `--pms-nav-selected-hover` | `#016690` (61%) | same | Derived |
| `--pms-nav-selected-pressed` | `#015A7F` (54%) | same | Derived |
| `--pms-nav-selected-foreground` | `--base-on-primary` (`#FFFFFF`) | same | Guide |
| `--pms-nav-hover` | `#E6F6FD` (logo blue 10% over white) | `#18374A` | Derived |
| `--pms-nav-hover-foreground` | `#015A7F` | `#D8ECFF` | Derived |
| `--pms-ink-on-tint` | Tailwind slate-950 | same | Derived |

Why `--pms-action` is not `--base-primary`: it writes links and fills checkboxes and toast icons, and `#559CDA` is under 4.5 to 1 against white. `#205B99` passes (6.96 to 1). Primary buttons do not read it in light: see "Listing pages and buttons" below. The light theme so holds two blues.

Why the selected nav item is the same in both themes: white on `#0172A0` is 5.36 to 1, and it stays readable on a dark sidebar. The earlier dark version (dark text on bright cyan) was hard to read. Since the sidebar redesign of 2026-12-01 the workspace menu does not use `--pms-nav-selected*` or `--pms-nav-hover*`: they remain the defaults of `components/ui/sidebar.tsx` and of `globals.css`.

#### Workspace sidebar

Source: Figma file "PMS" (sidebar set `171:2843`, submenu `191:28262`, screen `363:23342`). Component: `src/layouts/workspace-sidebar.tsx`. Figma defines the light theme only.

| Role | Light | Dark | Contrast of its text (light, dark) |
| --- | --- | --- | --- |
| `--pms-nav-active-gradient`, `--pms-nav-active-text` | `90deg`: `#559CDA` 0%, `#7BADFF` 54.33%, `#FFB58D` 77.4%, `#ED8028` 100%; text `#FFFFFF` | same | White on the stops: 2.9, 2.3, 1.7, 2.7. Below 4.5, accepted by the user on 2026-12-01 as in Figma |
| `--pms-nav-text` | `#475569` | `#FAFAFA` | on the panel: 7.6, 14.8 |
| `--pms-nav-text-muted` | `#6D6D6D` | `#A1A1A1` | on the panel: 5.2, 6.0 |
| `--pms-nav-item-hover` | `#F5F5F5` | `#262626` | covered by the test |
| `--pms-nav-item-pressed` | `#EBEBEB` | `#333333` | covered by the test |
| `--pms-nav-current`, `--pms-nav-current-text` | `#E6F0FA`, `#22638F` | `#18374A`, `#D8ECFF` | covered by the test |

`tests/unit/sidebar-contrast.test.ts` holds the 4.5 to 1 rule for these pairs, except the text on the gradient (exception above). `--pms-sidebar-width` (`layout.css`) is `clamp(17rem, 22vw, 21.25rem)`: 340 px from 1545 px wide, 272 px at 1024 px. Rows are 48 px high, nested rows write 13 px, and the gap is 8 px below 1024 px and 4 px from there.

Changes from Figma, for the designer to confirm:

| Figma | App | Reason |
| --- | --- | --- |
| `#969696` company sub line | `#6D6D6D` | 3.0 to 1 on white |
| 12 px nested items, 11 px sub line | 13 px | Smallest text size of the app |
| Search border `#CBD5E1` | `--pms-control-border` | 1.5 to 1 on white |
| Gray current leaf under Templates | The light blue of the other current items, weight 600 | The gray equals hover |
| Initials tile `#4000FF` | `--primary` | The color belongs to the sample company |
| Radius 10 on search and company | 8 (`rounded-pms-control`) | Radius scale |
| Fixed 340 by 1080 | Fluid width, scrolling menu | Layout |
| Company switcher | The company of the employee record, as text | No company switch exists |
| No pressed, focus, or dark state | Added | Component states |

The `--base-hrdotnet-logo` gradient of the designer palette has other stops (27% and 76%): it is unchanged. The "Performance" word of the logo is `#6D6D6D`, about 3.0 to 1 on the dark panel: a dark logo version waits for the designer.

#### Listing pages and buttons

Source: Figma file "PMS", sampled from a screenshot of the Reviews page that the user supplied on 2026-12-01. The values are not read from the Figma inspector.

| Role | Light | Dark | Contrast (light, dark) |
| --- | --- | --- | --- |
| `--pms-table-header`, `--pms-table-header-text` | `#E6F0FA`, `#475569` | `#22314A`, `#D8E2F0` | 6.57, 10.00 |
| `--pms-tab-active-text` on the canvas | `#22638F` | `#D8ECFF` | 6.18, 14.67 |
| `--pms-tab-active-line` | `--base-primary` | same | 2.81 on the light canvas; the weight and `aria-selected` also mark the tab |
| `--pms-button` with `--pms-text-on-action` | `#559CDA` | `--pms-action` | 2.94, 6.08 |
| `--pms-button-hover`, `--pms-button-pressed` | 90% and 80% of `--base-primary` over black | the action hover and pressed | 3.58 and 4.38, 7.61 and 9.23 |
| `--pms-table-header-hover` (sort button in a header) | `#D6E1EC` | `#34435B` | 5.72, 7.65 (header text on it). Derived: the header text color at 10% over the header; added 2026-12-09, the designer to confirm |

`components/ui/button.tsx` reads `--pms-button*` in its default variant, and the current page of the pager uses that variant. `tests/unit/listing-colors.test.ts` holds these pairs.

Deviations from the accessibility baseline, each chosen by the user on 2026-12-01:

| Deviation | Detail |
| --- | --- |
| White on the light button blue | 2.9 to 1 at rest, under 4.5 to 1 |
| Search and filter selects with no label on screen | The labels stay for assistive technology. The box shows "All ..." or the placeholder, and a chosen value shows alone, with no filter name before it (user, 2026-12-04). Form fields keep visible labels |
| Page state in the URL | Only the Reviews list and the KPI Goal Templates list keep it there. Other lists and their tabs keep it in memory |
| No "Skip to content" link (WCAG 2.4.1) | A screen reader passes the menu by the `main` and navigation landmarks (technique ARIA11). A keyboard user with no screen reader tabs through the menu to reach the page |

Changes from Figma, for the designer to confirm:

| Figma | App | Reason |
| --- | --- | --- |
| Header text about 11 px, about `#6F7C8D` | 13 px, `#475569` | Smallest text size of the app; contrast |
| Light badge text | A darker ink per tone | Contrast |
| Controls about 36 px | 44 px | Touch target |
| One page number | First, last, current and its neighbours, with an ellipsis | Long lists |
| Table on a phone | Each row stacks into a block under its divider, and each value is named | No sideways scroll |
| Sort arrows on every column | Sort on date columns only | The user's choice |
| Plain bold employee name in the Reviews table | The same dark bold, as a link | The row must open its review |
| Published badge blue on the KPI list, green on the behavioral list | Green on both | One status, one color: the Complete and Published surface that the user gave |
| "Search employees" on the KPI list | "Search templates..." | The list searches templates |
| One Reviews subtitle that speaks of goals | The text of the app, in the Figma size and color | The Figma line belongs to Goals |
| Evaluation Type differs between rows of one cycle | The same for every review of one participant | It comes from the templates that the cycle froze for the participant |

#### Rows and pinned pages

A table cell is padded 12 px above and below. A link in a row spreads its invisible area over the whole row (`constants/table-name-link.ts`; the row is the positioned parent), so a click anywhere in the row opens it and the row is as tall as its text. A button in the same row sits above it (`relative z-10`). The Review Cycles register writes its progress as one line of counts over the bar.

| Variant (`globals.css`) | Where it holds | What it does |
| --- | --- | --- |
| `pinned` | 768 px wide and 640 px high | A listing page is as tall as the screen: the header and the tabs stay, and `PinnedBody` scrolls. Behavioral Assessment Template Details, the behavioral builder, and its preview do the same under their headers |
| `split` | 1280 px wide and 640 px high | Assessment Details: the header and Review Progress stay, and the review scrolls |

Below those sizes the whole page scrolls, so a phone, a short window, and 200% zoom lose no content. Between the two, the header of Assessment Details sticks, and the scroller keeps a 10rem scroll padding so that a focused control stays below it. A scroll box is `relative`: a hidden label left to the page stretches it and makes a second scrollbar. A page change shows the new rows from the top.

#### Behavioral template builder, saved toasts, and the leave dialog

| Part | Rule |
| --- | --- |
| Menu of the builder | A click adds: nothing is dragged out of it. A field goes after the card that had focus last (first in a section whose title had focus), else at the end. The focus moves to the title of the new card |
| Drag | By the grip of a section or question card only (`@dnd-kit`). A section lands on sections, a question on questions or on the slot of an empty section. The Move up and Move down buttons stay |
| Saved toast | Every save as draft, publish, update, create, and launch says so with a toast (`components/molecules/saved-toast.tsx`): "Successfully Saved!", "Successfully Published!", and so on. A save that leaves the page carries `?saved=`, which the next page takes out of the address |
| Confirmations | One layout for every confirmation (`components/molecules/dialog-layout.ts`): title and Close over a rule, the words in body color, a rule, then the buttons at the right. A dialog that cancels something says Go Back, not Cancel |
| Wording | Plain words a person says, with contractions: no "frozen", "locks", "read only", or "the system". The title asks, the button names the action |
| Leave without saving | "This record hasn't been submitted. Discarding will remove all entered data.", then Keep Editing and Discard Changes. Discard Changes is solid `--destructive` with the canvas color as text (`isDestructive`): the exact red of the design (`--base-error`) reaches only 3.3 to 1 with white |
| Back links | No underline on hover |
| Delete in the builder | Red words and icon on a light red (`DELETE_BUTTON_CLASS`, the `alert` surface and ink): the card of a question or title block, and the section |
| Validation | Under its own field, with a red label and box; the first problem takes the focus. The box on top holds only what belongs to no field |
| Required mark | `components/atoms/required-mark.tsx`: a red star, hidden from a screen reader. Every required label uses it |
| Active section | The chosen card has a 1px primary border, and nothing else marks it: no badge and no line in the menu. With none chosen, a new field goes to the last section |

#### Review Details

Source: seven screenshots of the Figma, 2026-12-01 (second set). Not read from the Figma inspector; the icons are Lucide.

The header reads "Review Details" with the assessment and the employee under it. In order: the facts of the review, Evaluation Overview, Goals Performance, Behavioral Performance, Written Feedback, and the earlier versions. Review Progress stands beside them, 18rem wide from the `split` size.

| Rule | Value |
| --- | --- |
| Card | `components/molecules/section-card.tsx`: icon, title, a rule from edge to edge (not on Evaluation Overview), padding 16 px, 24 px from `sm` |
| Card title | `text-pms-card-title`: 16 px, 600. Names, values, section and question titles 14 px, 600. Labels 13 px, the smallest size |
| Facts | One row from 42rem of card: each fact is as wide as its content plus an equal share of the rest, and starts at the left of that width, 16 px after its divider, not centered (designer, 2026-12-04) |
| Stages | Equal columns with the arrow in the middle of the gap. Two or three stages in a row from 36rem; four or five in two columns until 42rem, then in a row, with the mark over the words until 64rem. A check on a finished stage and its number on any other; an outline status on the open stage, a lock on a locked one |
| Stage tones (2026-12-02) | A card takes the tone of its status, as a light wash of the accent (`--pms-review-*-accent` at 10 percent, border at 40): finished green, Not Started amber, Locked gray. In Progress has no wash, because its pale badge would vanish into one: a white card with the border `--pms-review-active-border` (`#BFDBFECC`, as given on 2026-12-02) and a blue mark. This map is local to the cards (`STAGE_TONES`): the lists keep their own, where Submitted is amber. The active stage is where the work stands: the first stage that is not submitted, or the last one when all are. It does not follow the review that is open (that may be a locked one). It has a blue mark and `aria-current="step"`; its card is the primary color, except in progress, which keeps the white card and the blue border |
| Stage links | A card that the API gives a review id opens it (`GuardedLink`); the review that is open, a locked stage, an anonymous group, and a card with no id are not links. A move away from unsaved answers asks first, as Back does |
| Questions | One open section. Ratings in one row of equal tiles from 32rem, in two or three columns below |
| Goals table | Its own gray header and 20 px cell padding; the other tables keep their compact rows |

| Figma | App | Reason |
| --- | --- | --- |
| A title and a prompt for each question | The prompt, in the title style | The data holds one text |
| "Questions answered" | "Required questions answered" | Only required questions are counted |
| No buttons in Review Progress | Save as Draft and Submit Review under the note | The actions of the page |
| One note in Review Progress | The reason that holds the caller back, when there is one; the rule of the required questions otherwise | The facts card of the design holds no sentence |
| "Faster" under a lower-is-better result | "Target Met" | The data does not say that the unit is time |
| "5.0 / 5.0" | "5.00 / 5", as the Results page writes it | One format for a score |
| A score on every row | "Pending" until the result may be read, "Not rated" for an indicator with none, "Unavailable" when the read fails | The result API decides who reads a score |
| Achievement | Actual over target; where less is better, 2 minus that ratio, not below 0; none over a target of 0 | The rule is inferred from the examples, for display only |
| No "Open Goals" | A link in the header of the goals card | The way to the report |
| No word on verification | "Unverified" on a submitted report | A reader must know |
| One status in the facts card | The same: the cycle carries no badge, and an ended cycle is said in the note of Review Progress | Two "Completed" badges read as one shown twice (user, 2026-12-01) |
| Muted text on the gray boxes | `--pms-subtitle`; the green percent in `--pms-feedback-success` | 4.5 to 1 in both themes |
| 40 px icon tiles | 32 px | The one-row card fits beside the sidebar at 1440 |

Left out with the design, 2026-12-01: the name of the reviewer on the stage cards (a review with no stage card still names the reviewer and the review type), the name, version, and description of the behavioral template, the note about Not Observed, and the status badge of the goal report.

#### 202 Files

Source: thirteen images from the designer, 2026-12-04. Not read from the Figma inspector.

| Part | Rule |
| --- | --- |
| List | One table of employees. Sort on Last Updated only: the latest journal entry or notice change, "No Entries" with none |
| Employee file | "Back to 202 Files", a facts card of four equal columns (dividers from 42rem of card), tabs kept in `?tab=`. The header button follows the tab, for HR in another person's file only |
| Journal | Cards, newest date first. Search, "All Records" (entry type), and a date range |
| Date range | `components/molecules/date-range-field.tsx`: two months (one below 1024 px), This month, Last 30 days, Reset, Apply. Solid `--pms-button` ends, `--pms-review-active-surface` between |
| Type chips | Coaching / Feedback `active`, Achievement `complete`, Performance Observation `--pms-journal-observation-*` (`#7a2fc0` on `#f5edff`, the same in both themes), any other stored value `neutral` |
| Notice tones | Issued is green (`complete`) and Closed blue (`active`), as the images show: the reverse of the earlier mapping |
| Notice view | A dialog over the file, named in the address (`?notice=`). Buttons by status; none on Closed or Cancelled. A cancel replaces the view with its reason dialog, with a red Confirm |
| Forms | A page of their own: back link, header with the save, one "General Information" card of two columns from 48rem. "Recorded By" is a disabled box. A display-only value is always a `disabled` field with no color override of its own (Week Ending, the fixed fields of the employee form): never `readOnly`. A disabled control keeps the pointer and shows `cursor-not-allowed`; `hover` and `active` skip it (`globals.css`). A field that has a value loses its error (`withoutProblems`, `withoutFieldErrors`). Every search says `Search`; its accessible name stays specific |

Changes from the images, for the designer to confirm:

| Image | App | Reason |
| --- | --- | --- |
| "Issued By" filled on a draft | "Not issued" | A draft has no issuer |
| History line "Published ... by" | "Nov 25, 2026 by ..." | A draft is not published |
| "Record a performance confidential performance log." | "Record a confidential performance log." | Doubled words |
| "Canceled" | "Cancelled" | The spelling of the app |
| "All Entry" | "All Records" | As the other images |
| No required stars on the notice form | Stars | The validation rule above |
| No note on the journal form | "An entry cannot be edited or deleted after you add it." | The entry is permanent |
| "Contents are locked" | Kept as the designer wrote it | It differs from the wording rule above |

#### Reviews table

Reviews follow the Figma of 2026-12-01. Every tab holds Employee Name, Review Cycle, Evaluation Type, Reviewer, Due Date, and Status; My Reviews adds Review Type. The filters are the search, the cycle (not on My Reviews), and "All Statuses". The position, the avatar, the note "Assigned to you", and the state of a cycle left the table; the review itself still says it, in the note of Review Progress.

#### Template lists

| List | Columns | Filters |
| --- | --- | --- |
| KPI Goal Templates | Template Name, Applicable Position, Indicators, Last Updated, Status | Search, All Statuses |
| Behavioral Assessment Templates | Template Name, Description, Questions, Last Updated, Status | Search, All Statuses |

Neither list has tabs. The version, the category, and the review type of a behavioral template left the lists; the template itself still shows them. The name column asks for a quarter of the table, and each create button reads "Create Template". Every status filter of the app reads "All Statuses".

A name that opens a row in these three tables is dark and semibold, with no underline: the whole row opens, and the row shows the hover (`constants/table-name-link.ts`). The Goals list keeps the blue person link: it has no new design.

Deviations chosen by the user on 2026-12-01:

| Deviation | Detail |
| --- | --- |
| No visible sort direction | One icon in every state, as the designer sent it. `aria-sort` states the direction to assistive technology only |
| Numbers and dates at the start of their column | As in Figma, on the template lists. They keep `tabular-nums` |
| A name link with no color of its own | It is the first column of its row, and it shows an underline on hover and focus |

#### Page spacing and subtitle

Every page template and page uses `px-pms-gutter`; the sticky actions of a form use the same value to reach the edges. `PageHeader` writes the subtitle at `text-pms-table` in `--pms-subtitle`: `#475569` in light, `--muted-foreground` in dark.

### 2.3 Surfaces and edges (`surfaces.css`)

| Role | Light | Dark | Use |
| --- | --- | --- | --- |
| `--pms-canvas` | `#F8FAFC` | `#111827` | Page background |
| `--pms-panel` | `--pms-surface` (`#FFFFFF`) | `#1B2534` | Cards and the sidebar |
| `--pms-floating` | `--pms-surface` (`#FFFFFF`) | `#253247` | Menus, popovers, dialogs |
| `--pms-divider` | `#DBE2EA` | `#41516A` | Decorative borders and dividers |
| `--pms-control-border` | `#778699` | `#8394AD` | Input, select, checkbox edges |
| `--pms-focus` | `#205B99` | `#A9D4FF` | Focus ring |
| `--pms-scrim` | `rgb(15 23 42 / 50%)` | `rgb(2 6 23 / 65%)` | Behind dialogs and sheets |

All are derived. The designer's `outline` (`#A8A8A8`) is 2.38 to 1 on white, so it cannot be a control border. `--pms-control-border` is a darker slate that reaches 3.7 to 1.

Depth language: borders separate resting surfaces, and shadows mark layers that float. In dark, height is shown by lighter surfaces.

### 2.4 shadcn roles (`globals.css`)

shadcn components read these names. They point at the PMS roles, or hold a derived neutral.

| shadcn role | Light | Dark |
| --- | --- | --- |
| `--background` | `--pms-canvas` | `--pms-canvas` |
| `--foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--card`, `--sidebar` | `--pms-panel` | `--pms-panel` |
| `--card-foreground`, `--popover-foreground`, `--sidebar-foreground` | `oklch(0.145 0 0)` | `oklch(0.985 0 0)` |
| `--popover` | `--pms-floating` | `--pms-floating` |
| `--primary` | `--pms-action` | `--pms-action` |
| `--primary-foreground` | `--pms-text-on-action` | `--pms-text-on-action` |
| `--secondary`, `--muted`, `--accent`, `--sidebar-accent` | `--base-gray` (`#F5F5F5`) | `oklch(0.269 0 0)` |
| `--secondary-foreground`, `--accent-foreground`, `--sidebar-accent-foreground` | `oklch(0.205 0 0)` | `oklch(0.985 0 0)` |
| `--muted-foreground` | `oklch(0.556 0 0)` | `oklch(0.708 0 0)` |
| `--destructive` | `oklch(0.577 0.245 27.325)` | `oklch(0.704 0.191 22.216)` |
| `--border`, `--sidebar-border` | `--pms-divider` | `--pms-divider` |
| `--input` | `--pms-control-border` | `--pms-control-border` |
| `--ring`, `--sidebar-ring` | `--pms-focus` | `--pms-focus` |
| `--sidebar-primary` | `--pms-nav-selected` | `--pms-nav-selected` |
| `--sidebar-primary-foreground` | `--pms-nav-selected-foreground` | `--pms-nav-selected-foreground` |
| `--radius` | `0.625rem` | same |

### 2.5 Review status tones (`colors.css`)

Five tones for status badges, timelines, and charts. They are derived and are not in the designer's guide. The user gave the surfaces on 2026-12-01. Each tone has a pastel surface (badge fill), an ink (badge text, 4.5 to 1 or better on its surface), and an accent (dots, markers, chart fills). A status is always written as a word, never shown by color alone.

| Tone | Used for | Surface | Ink | Accent |
| --- | --- | --- | --- | --- |
| `neutral` | Draft, Not Started | `--base-gray` (`#F5F5F5`) | `#475569` | `#8897A4` |
| `active` | Active, In Progress | `--base-secondary` (`#EBF6FA`) | `#22638F` | `#5295CE` |
| `queued` | Pending: Pending Approval, Pending verification, Submitted, Scheduled, Responded, Awaiting Planning | `#FFFBEB` | `#92400E` | `#B45309` |
| `complete` | Completed, Published | `#DAFFEA` | `#17663A` | `#369773` |
| `alert` | Overdue, Cancelled | `#FFE3E0` | `#B42318` | `#CA6D5D` |

The tones are the same in dark. The badges are light pastel blocks on a dark canvas. The contrast passes, and the look is a design decision still open (section 9).

In code: `REVIEW_TONE_SURFACE_CLASS`, `REVIEW_TONE_INK_CLASS`, `REVIEW_TONE_ACCENT_CLASS`, and `REVIEW_TONE_ACCENT_COLOR` in `src/constants/review-tones.ts`. `--pms-ink-on-tint` no longer writes badges; the boundary preview of a stored matrix, the tinted template toasts, and the report loading sheet read it.

### 2.6 Theme switch (`colors.css`)

Derived. Tailwind palette colors, held as tokens: `--pms-switch-track` (gray-200), `--pms-switch-track-on` (gray-400), `--pms-switch-knob` (white), `--pms-switch-knob-on` (gray-800), `--pms-switch-sun` (amber-500), `--pms-switch-moon` (indigo-300). The darker "on" track was chosen so the switch is visible on the dark menu.

Toast feedback colors (`--pms-feedback-success`, `-info`, `-warning`, `-error`) color the toast icon and its left edge. Light: `--status-approved` (4.72 to 1 on white), `--pms-action` (6.96), amber-700 (5.02), `--status-failed` (5.28). Dark, on the dark popover: green-400 (7.41), `--base-primary` (4.40), `--status-reviewed` (4.75), red-400 (4.67). The designer's `--status-posted` and `--status-reviewed` are not used on light, because they measure 2.94 and 2.72 to 1 on white.

### 2.7 Contrast proof

Measured with the WCAG relative luminance formula on 2026-11-10. Text needs 4.5 to 1. Controls, icons, and focus need 3 to 1.

**Text**

| Pair | Light | Dark |
| --- | --- | --- |
| `--foreground` on canvas | 18.92 | 17.00 |
| `--foreground` on panel | 19.80 | 14.78 |
| `--muted-foreground` on canvas | 4.53 | 6.87 |
| `--pms-subtitle` on canvas | 7.24 | 6.87 |
| `--muted-foreground` on panel | 4.74 | 5.97 |
| `--muted-foreground` on floating | 4.74 | 5.00 |
| `--pms-text-on-action` on `--pms-action` | 6.96 | 6.08 |
| `--pms-text-on-action` on `--pms-button` (accepted below 4.5 in light) | 2.94 | 6.08 |
| Same, hover | 8.80 | 7.61 |
| Same, pressed | 11.09 | 9.23 |
| Nav selected foreground on nav selected | 5.36 | 5.36 |
| Nav hover foreground on nav hover | 6.85 | 10.31 |
| `--destructive` on panel | 4.77 | 5.34 |
| `--destructive` on canvas | 4.56 | 6.14 |
| Badge ink on its tone surface | 5.42 to 6.95 (all five) | same |

**Non-text**

| Pair | Light | Dark |
| --- | --- | --- |
| Control border on panel | 3.71 | 5.00 |
| Control border on canvas | 3.55 | n/a |
| Focus ring on canvas (light) or panel (dark) | 6.65 | 9.96 |
| Focus ring on white panel (light) | 6.96 | n/a |
| Divider on panel (decorative, no minimum) | 1.31 | 1.92 |
| Tone accents on white | 3.00 to 5.02 | n/a |
| Tone accents on dark panel | n/a | 4.05 to 5.15 |
| Tone accents on dark floating | n/a | 3.39 to 4.31 |
| Theme switch track on dark menu | n/a | 4.96 |

Known near-limit: `--muted-foreground` on the light canvas is 4.53, only just above 4.5.

### 2.8 Designer palette contrast on white

For the designer's review. A value under 3 to 1 must not carry meaning alone, and must not be text.

- **Base:** `primary` 2.94, `on-surface-variant` 2.96, `outline` 2.38, `outline-variant` 1.61.
- **Status:** `success` 1.97, `regenerate` 2.17, `posted` 2.94, `closed` 2.96, `reviewed` 2.72, `for-approval` 1.75.
- **Attendance:** 12 of 17 are under 3, for example `default-schedule` 1.94 and `change-of-schedule` 1.79.
- **Calendar:** these are pastel fills. Text ink on all twelve is at least 13.8 to 1.

### 2.9 Color rules

1. Components read `--pms-*` roles or the shadcn roles. They do not read `--base-*`, `--status-*`, `--attendance-*`, or `--calendar-*` directly, except where a feature uses its own category palette (attendance and calendar).
2. No hard-coded Tailwind colors in components. Add a token first.
3. In Tailwind classes, write `text-(color:--token)` for a text color from a variable. `text-(--token)` can be read as a font size.
4. Status, errors, and selection are never shown by color alone: use a word, an icon, or a shape too.
5. Do not use `--base-on-surface-variant`, `--base-outline`, or `--base-outline-variant` as text or as an input border on white. They fail contrast.

## 3. Typography (`typography.css`)

Fonts: Poppins (weights 400, 500, 600, 700) for body and headings (`--font-sans`, `--font-heading`, from `--font-poppins`), and JetBrains Mono for code (`--font-mono`). Both load through `next/font`.

| Token | Size | Line height | Tracking | Weight | Use |
| --- | --- | --- | --- | --- | --- |
| `text-pms-page-title` | `clamp(1.25rem, 1.1786rem + 0.3571vw, 1.5rem)` (20 to 24 px) | 1.3 | -0.02em | 600 | Page title (`h1`) |
| `text-pms-section-title` | `clamp(1rem, 0.9286rem + 0.3571vw, 1.25rem)` (16 to 20 px) | 1.4 | -0.01em | 600 | Card and section titles |
| `text-pms-metric` | `1.5rem` | 1.25 | none | 600 | Metric card value |
| `text-pms-body` | `1rem` | 1.6 | none | 400 | Body text |
| `text-pms-table` | `0.875rem` | 1.5 | none | 400 | Tables and dense content |
| `text-pms-label` | `0.8125rem` | 1.5 | none | 500 | Field labels, tags, helper text |

- `container-pms-copy` is `65ch`: the maximum width of reading text.
- Numbers in tables and metrics use `tabular-nums`.
- Skeleton bars use the same text class as the line they stand for, with height `1lh`, so they follow the fluid size.

## 4. Layout and spacing (`layout.css`)

| Token | Value | Use |
| --- | --- | --- |
| `container-pms-dashboard` | `90rem` (1440 px) | Maximum content width |
| `container-pms-form` | `53rem` (848 px) | Width of a builder form column, as in the legacy builder. Use `max-w-pms-form`. |
| `container-pms-detail` | `60rem` (960 px) | Width of the column of cards of a details page (Behavioral Assessment Template Details). The header over it takes the width of the page. Use `max-w-pms-detail`. |
| `container-pms-palette` | `17rem` (272 px) | Width of the menu beside the behavioral template builder on a `split` screen. Below it the menu is a bar at the bottom. |
| `spacing-pms-gutter` | `clamp(1rem, 4vw, 2rem)` | Side padding |
| `spacing-pms-section` | `clamp(1.5rem, 4vw, 3rem)` | Space between page sections |
| `spacing-pms-header` | `4rem` (64 px) | Header height |
| `spacing-pms-control` | `2.5rem` (40 px) | Dense control height |
| `spacing-pms-touch` | `2.75rem` (44 px) | Minimum target size. Use `min-h-pms-touch` and `min-w-pms-touch`. |

- Breakpoints are the Tailwind defaults (`sm` 40rem, `md` 48rem, `lg` 64rem, `xl` 80rem, `2xl` 96rem). The mobile hook (`use-mobile`) switches at 1024 px.
- Check widths for visual review: 320, 375, 425, 768, 1024, 1440.
- Page shell: `px-3 py-6`, a `gap-4` grid. Cards use `rounded-pms-card border border-border bg-card p-4`.

## 5. Surface and depth (`surfaces.css`)

**Radius** (the "soft" personality)

| Token | Value | Use |
| --- | --- | --- |
| `rounded-pms-tag` | `0.25rem` (4 px) | Badges, tags |
| `rounded-pms-control` | `0.5rem` (8 px) | Buttons, inputs, menu items |
| `rounded-pms-card` | `0.75rem` (12 px) | Cards, panels |
| `rounded-pms-overlay` | `1rem` (16 px) | Dialogs, menus, sheets |

In `globals.css`, `radius-sm`, `-lg`, `-xl`, and `-2xl` point at these. `radius-md`, `-3xl`, and `-4xl` are still computed from `--radius` (see section 9).

**Shadow**

| Token | Value | Use |
| --- | --- | --- |
| `shadow-pms-float` | `0 2px 4px rgb(15 23 42 / 12%), 0 6px 12px rgb(15 23 42 / 10%)` | Menus, popovers, tooltips |
| `shadow-pms-overlay` | `0 4px 8px rgb(15 23 42 / 14%), 0 12px 24px rgb(15 23 42 / 16%)` | Dialogs, sheets |

Resting cards have a border and no shadow. A floating layer always has a shadow. In dark, floating layers also use a lighter surface.

**Focus ring:** `2px solid var(--pms-focus)`, offset `2px`, on every `:focus-visible`. An input group shows the ring on the group. Under `forced-colors: active`, the ring color is `Highlight`.

**Overlay:** dialogs, alert dialogs, and sheets sit on `--pms-scrim` with a light backdrop blur.

### Scrollbars

One thin scrollbar for every scroll box (`surfaces.css`): a 6 px round thumb in a 10 px lane, no arrow buttons, no track. The thumb is `--pms-control-border`, 3 to 1 or better on the canvas and the panel of both themes (`tests/unit/scrollbar.test.ts`), darker or lighter on hover. A browser without the custom thumb gets `scrollbar-width: thin`. High contrast keeps the system scrollbar, and a hidden scrollbar (the sidebar) stays hidden.

## 6. Motion (`motion.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--pms-motion-feedback` | `100ms` | Press and hover feedback |
| `--pms-motion-tooltip` | `150ms` | Tooltips |
| `--pms-motion-disclosure` | `240ms` | Accordions, expanding rows |
| `--pms-motion-overlay` | `400ms` | Dialogs and sheets |
| `--pms-motion-data` | `600ms` | The data draw of a dashboard: count-up, charts, progress bars |
| `--ease-pms-enter` | `cubic-bezier(0.22, 1, 0.36, 1)` | Things entering |
| `--ease-pms-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Things leaving |

- Animation uses Tailwind transitions and `tw-animate-css`. There is no animation library.
- The theme switch knob slides for `400ms` with `ease-out`, and the sun and moon fade.
- Animate `transform` and `opacity`. Do not animate layout.
- The 404 illustration animates by itself (a designer file) and is shown as an image so its own animation runs.
- The theme provider does not disable transitions on change, because that would stop the knob from sliding.

### Dashboard data motion (2026-12-10)

| Rule | Value |
| --- | --- |
| One signature | The numbers count from 0 (`CountUp`, utility `count-up`, CSS alone), the charts draw, and the progress bars grow (`bar-grow`) together, over `--pms-motion-data`. `constants/motion.ts` holds the same number for Recharts. Reduced motion shows the end state at once (Recharts reads the setting itself) |
| Coming back | Next keeps a left page alive, which would keep a drawn chart: `useRedrawKey` mounts the chart anew, so it draws again like the numbers. Seen in the browser on 2026-12-10 with the pane on screen |
| Card hover | `constants/card-motion.ts`, over `--pms-motion-tooltip`: a ring in `--primary` and `shadow-pms-float`. Nothing moves and no dashboard card is a link (the user, 2026-12-10) |
| Chart colors | The existing review tones; Not Started takes `--pms-divider`, about 1.3 to 1 on a light panel, so its word and count carry the meaning. The colors of the design images wait for the designer |
| Bar names | Set on the axis (`--muted-foreground`): `ui/chart.tsx` styles a class that Recharts 3 no longer puts on a tick |

### Dashboard layout (2026-12-10)

| Rule | Value |
| --- | --- |
| Boxes | `features/dashboard/components/dashboard-layout.ts`: four cards (1, 2, or 4 columns), three panels (1, 2 from `md`, 3 from `xl`), two lists (2 from `lg`). The page and its skeleton import the same classes |
| Filter | One period select (This Month, This Quarter, This Year, Custom Range). The design images also show department and cycle selects: removed at the user's request |
| Empty | Every card and panel stays on screen. A card shows 0; a panel says why it is empty (`PanelEmpty`); a failed read shows `DashboardNotice` and no zero |
| Active chart part | The slice, legend row, bar column, or bar number under the pointer: a slice grows 6 px and a bar 6 px wider, the others fade to 40%, and its row or number takes `--muted`. A hovered slice shows its tooltip in the top corner, and the share in the middle softens (`blur-pms-soft`, 2 px): it never disappears (the designer, 2026-12-10). The drawing is memoized: Recharts rebuilds and redraws when `Bar` or `Pie` renders anew |
| Height | The page fills the content box. Only the chart row stretches; both work lists keep the room of three rows (`min-h-64`), so the page and its skeleton match whatever the data holds |
| Deadline pill | The `active` review tone |
| Entrance | One for the whole board: fade and 8 px rise over `--pms-motion-disclosure`, off for reduced motion |

### Auth pages (2026-12-11)

Login, forgot password, and set new password share `layouts/auth-layout.tsx`, from the SVG designs.

| Part | Rule |
| --- | --- |
| Columns | Form and blue panel at 11 to 13 from 1024 px. Below, the form only, and the Scanner is not mounted |
| Type | Heading `text-pms-auth-title`, panel line `text-pms-auth-headline` |
| Fields and buttons | 48 px tall (`AUTH_INPUT_CLASS`, `AUTH_BUTTON_CLASS`) |
| Color | `--pms-auth-*` tokens, for these pages only. Button and link are `#2f74b5`: the design's `#3988d0` is 3.75 to 1 with white. The link is `#7badff` in the dark theme |
| Background | The React Bits Scanner over `--pms-auth-panel`, with the three `--pms-auth-line*` colors (`constants/auth-visual.ts` holds the same values). It always moves, except for reduced motion, which gives a still frame |
| Contrast | A faint backing (`--pms-auth-scrim`, 35%) sits under the panel line. The user lowered it from 90%: stronger, it read as a box over the moving lines |
| Picture | `public/login/floating-dashboard.svg` has its header rounded with the card. The Figma export draws it square, so a new export needs the same fix (a test catches it) |
| Toast after a password action | The shared toast with `data.icon` and `data.redirectSeconds`: countdown (hidden from screen readers) and `countdown-bar`, then `/login` |

### Sign in splash (2026-12-11)

The one story of the product, once after a successful login (`features/auth/components/sign-in-splash.tsx`). Every other load keeps its skeleton.

| Rule | Value |
| --- | --- |
| Story | The HRDotNet Performance logo builds itself (`brand-logo.tsx`, paths in `constants/brand-logo.ts`): the weave sweeps in, five rings pop, the letters rise, the rule draws, "Performance" follows. 1.9 s, phases overlap. CSS alone (`logo-*` utilities), no animation library |
| Turning icon | The icon (weave and rings) turns once in 2.2 s, rests upright, and turns again while it waits (requested on 2026-12-11). It looks the same every fifth of a turn, so a hand-over at any moment goes on to the next fifth and lands as the sidebar draws it |
| Hand-over | When 2.2 s have passed and the workspace is on screen, the logo moves onto the sidebar logo (`data-brand-logo`) over `--pms-motion-handoff` (900 ms) with `--ease-pms-glide`, a gentle start and a long landing, while the background fades. Without a sidebar logo on screen: a plain fade. A click or the time limit during the flight does not cut it off |
| Limits | 5 s at most. A click, or Tab, Enter, Space, or Escape closes it at any time |
| Reduced motion | The finished logo, still, then a plain fade as soon as the workspace is ready |
| Color | `--pms-logo-*`: the logo's own colors. The gray is lighter in the dark theme |
| Access | The logo is hidden from screen readers, which hear "Signing you in" |
| Exception | Longer than the 400 ms of routine motion, on purpose, and only here |

### Sidebar logo (2026-12-11)

The sidebar draws the logo as shapes (`components/atoms/brand-logo.tsx`), so the icon can turn without the words. Requested by the user for a senior colleague.

| When | Motion |
| --- | --- |
| Page load or refresh, and each opening of the phone menu | The icon makes one turn in 2.2 s, as on the loading screen (`logo-turn-once`) |
| The sidebar opens or closes | The icon turns three fifths of a turn (216 degrees, so it ends looking as it started) and, closing, shrinks into the rail. Same duration and curve as the width: `--pms-motion-sidebar` (400 ms), `--ease-pms-sidebar`. The width was 240 ms before |
| Right after a login | No turn: the splash lands its own logo there |
| A move to another page | Nothing: the layout stays |
| Reduced motion | Nothing turns |

One second was tried for the sidebar and rejected by the user as too slow.

### Loading states (2026-12-02)

| Rule | Value |
| --- | --- |
| Delay | `--pms-skeleton-delay` is `200ms`. The utility `skeleton-reveal` hides a loading state for that long, then fades it in over `--pms-motion-feedback`. A load that ends sooner never shows one. Reduced motion keeps the pause and drops the fade |
| Box | `SkeletonRegion`: a status region, `aria-busy`, with a screen reader label. The shapes inside are `aria-hidden`. The boxes hold their space from the first frame, so nothing moves when the page arrives |
| Motion | The primitive pulses (`animate-pulse`), off for reduced motion. Nothing else moves |
| Mirror | Real titles, headings, and column headings are text (they are known before the data); only values are bars. The skeleton copies the box classes of the page, and a test keeps its headings equal to the real ones. Measured at 1440 px: the heading, tabs, filters, header, and rows of All Reviews sit where the real ones do; Review Details matches within 4 to 8 px, where the length of the data decides the rest |
| Role | `useWorkspaceRole` (given by the workspace layout) chooses the shape: a manager has a third tab, and a person who is not HR reads a sentence over the filters |
| Routes | `reviews/(list)/loading.tsx` and `reviews/[assignment-id]/loading.tsx`, and the `Suspense` fallback of each page. The list lives in the group `(list)` so that its loading state does not cover Results and Templates |
| Forms and every other page (2026-12-09) | PIP (`enroll`, `[plan-id]`, `planning`, `weeks/new`), 202 Files (the employee file with its Journal and NTE tabs, the journal and notice forms, the notice), Goals, Review Cycles (register, wizard, details), Results, and the template lists each have a skeleton and a `loading.tsx` that shows the same thing as the page fallback. A form skeleton draws its real labels (`FieldSkeleton`) and a block of the real control height, in the boxes that the real form exports; a test keeps the labels equal. A description under a heading is an `InlineSkeleton` (a `span`), because a `p` cannot hold a `div`. A page never says "Loading..." and never stays blank: `tests/unit/loading-states.test.ts` holds it. Constants that a server file and a client file share live in a file with no `use client` (`tests/unit/server-client-constants.test.ts`) |
| Listings (2026-12-09) | Employees, My Team, 202 Files and PIP each have a skeleton and a `loading.tsx` that shows the same thing as the page fallback (`202-files/(list)` and `pip/(list)` for the same reason as Reviews). The skeleton imports the box classes that its real table exports (`EMPLOYEE_TABLE_LAYOUT`, `TEAM_TABLE_LAYOUT`, `MASTERLIST_LAYOUT`, `STAFF_METRICS_CLASS`). A person column draws an avatar circle and a bar. A filter bar draws each "All ..." word as invisible text, because the real boxes grow with their words. Measured at 1440 px: `docs/handoffs/2026-12-09-listing-skeletons.md` |

### Reports (2026-12-11)

Layout from the designer images: ten cards, a filter dialog, and a PDF viewer dialog on the same page.

| Part | Rule |
| --- | --- |
| Catalog | `report-catalog.tsx`: each card is one button. Tile tints in `report-tiles.ts` |
| Filter dialog | People first, then the three dates (`MM/dd/yyyy`), then the filters of that report. Required marks are red. Errors sit under their field |
| Viewer | A dialog, never a new page. Title, close, then a PDF toolbar: pages menu, page number, zoom 50 to 300%, fit, rotate, download, print, more (Download CSV, Change filters). Below `md` the toolbar wraps and the file name, fit, and rotate hide |
| Waiting | A white sheet with gray bars and "Generating your report...". Never a blank dialog |
| Page | A4 landscape, Helvetica, made on the web server with jsPDF and jspdf-autotable, drawn in the browser with react-pdf |
| Viewer colors | `--pms-pdf-toolbar`, `--pms-pdf-field`, `--pms-pdf-stage`, `--pms-pdf-text`, `--pms-pdf-rule`, `--pms-pdf-focus` in `colors.css`. Same in both themes, from the supplied image, viewer only. Contrast not recorded. Open: the user and the designer confirm them |

### KPI goal template builder (2026-12-11)

| Part | Rule |
| --- | --- |
| Header | Back link, title, then Preview, Save as Draft, Publish Template |
| Basic information | Card with a blue top edge. Description is required |
| Indicators | Drag handle, move up and down, duplicate, delete. Direction is two radio cards |
| Scoring Criteria | Five fixed levels (5 to 1) holding actual results in the unit of the indicator. A shared border shows in both of its levels and is typed in one: levels 5 to 2 each open the number that earns them, and every other box is disabled. Two open boxes for one number read as autofill. Lower is better turns the ranges around. Default borders follow the target until someone changes them |
| Total weight | In the Performance Indicators card, beside the heading, with its error. Not in the supplied images: weights must total 100 to publish |
| Older scoring | Read only shows what is stored. Edit mode shows five levels and warns that saving replaces the old scoring for new cycles |
| Saved notices | Publish: green tint with a check icon. Draft: amber tint, no icon. Toast types `template-published` and `template-draft`, styled in `surfaces.css`; `components/ui/toast.tsx` is unchanged |

## 7. Icons and media (`media.css`)

| Token | Value | Use |
| --- | --- | --- |
| `size-pms-icon-inline` | `1rem` | Icons in text and menu items |
| `size-pms-icon-control` | `1.25rem` | Icons in buttons and fields |
| `size-pms-icon-nav` | `1.5rem` | Navigation icons |
| `size-pms-icon-empty` | `2rem` | Empty and error states |
| `--pms-nav-active-icon-stroke` | `2.5` | Stroke of the active nav icon |
| `aspect-pms-media-card` | `4 / 3` | Card media |

- Icons come from `lucide-react`. They are `aria-hidden` when a label sits beside them, and an icon-only control has an `aria-label`.
- An icon that the designer supplies is a file in `public/icons`, drawn by `MaskIcon` in the text color: the sidebar menu, and `sort.svg` for a column that can sort. The same icon shows in every state of the column.
- Decorative images use `alt=""`. Meaningful images have a description (the 404 robot is described).

## 8. Shared building blocks

Reusable components that carry these tokens, in `src/components/`:

- Listing pages: `ListingPageTemplate` holds `PageHeader` and the content. A list draws `ListingTabs` (only if it has tabs), then `FilterBar`, then one `TableCard` with `DataTable` and `ListingPagination`. Filters never live inside the table. `NoMatches` is the empty state of a search or a select that left no row. `utils/sort-by-date.ts` orders the date columns in the browser.
- The rows per page menu opens beside its box, never over it, with rows of 44 px.
- `#workspace-content` is `relative`: a hidden label is positioned absolutely, and without a positioned scroller it stretches the document, which then scrolls twice.
- Below 640 px `DataTable` stacks each row. It states the table roles, and each cell carries its column name, hidden from assistive technology.
- The sidebar logo is drawn as shapes (`components/atoms/brand-logo.tsx`, see Sidebar logo). The PNG files in `public/logo/` are no longer used by the sidebar. A vector file from the designer replaces the traced paths.
- Atoms: `StatusBadge`, `ProgressCell`, `ScoreBar`, `AchievementBadge`.
- Molecules: `PageHeader`, `MetricCard`, `ListingToolbar`, `FilterBar`, `ListingTabs`, `ListingPagination`, `FormField`, `FormSelect`, `FormSection`, `ErrorSummary`, `DateField`, `EmployeeLookup`, `PersonCell`, `RowActionsMenu`, `Stepper`, `Timeline`, `DefinitionGrid`, `ReasonDialog`, `ConfirmationDialog`, `UnsavedChangesDialog`, `ExportButton`, `ThemeToggle`, `TableCard`, `NoMatches`.
- Organisms: `DataTable`, `BarChart`, `DonutChart`, `NotificationMenu`, `NotFoundState`, `ErrorState`.
- Templates: `ListingPageTemplate`, `DetailPageTemplate`, `FormPageTemplate`.
- Loading: every page template and the main shared parts export a skeleton with the same layout, and `(workspace)/loading.tsx` shows the listing skeleton by default.

## 9. Open items

For the designer:

1. Confirm or replace the review tones in section 2.5, and the dark look of the badges.
2. Confirm the meaning of `cto` and `cos`.
3. `status-success` is orange and close to `for-approval` and `reviewed`. Confirm this is intended, because `approved` is the green.
4. Provide dark theme values, or approve the derived ones.
5. Verify every palette value in Figma, and the logo gradient angle.
6. The guide's `primary`, `on-surface-variant`, `outline`, and many attendance and status colors are under 3 to 1 on white (section 2.8). Decide how they may be used.

For HR (reports print these on an official page):

1. Rating bands: 4.5 and up Outstanding, 4.2 Exceeds Expectations, 3.5 Meets Expectations, below that Needs Improvement. These cut-offs are an assumption, not a stated policy.
2. "KPI score (%)" is the 1 to 5 KPI component divided by 5. It is not an achievement rate. Confirm the percent, or show it as a score out of 5.

For the team:

1. `--muted-foreground` (`oklch(0.556 0 0)`, about `#737373`) could point at `--base-on-surface` (`#6D6D6D`) to match the guide and raise contrast from 4.53 to 5.17. It changes the color slightly.
2. `globals.css` still mixes the PMS radius scale with the shadcn `--radius` calculation (`radius-md`, `-3xl`, `-4xl`).
3. No `theme-color` meta tag is set for the two themes.
4. `motion.css` has no reduced-motion rule. Some components, the skeleton among them, add `motion-reduce:` utilities on their own.
5. The pure grey neutrals in dark (`oklch(0.269 0 0)`) have no tint. The canvas is slate.
