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
- The designer's color document defines light colors only. All dark colors are derived.
- The dark canvas is a dark slate (`#111827`), not black. Higher layers are lighter (canvas, panel, floating), because shadows barely show on dark.

## 2. Color

### 2.1 Designer palette (layer 1, `colors.css`)

Source: "PMS Design Color System", the designer's document received on 2026-12-15. It replaces the "Developer Handoff Guide" of 2026-11-09, with its attendance and calendar palettes, which nothing read. Do not change these values without the designer.

**Base** (`--base-*`)

| Token | Hex | Use in the document |
| --- | --- | --- |
| `--base-primary` | `#2589E3` | Primary buttons, active pagination, progress fill, text links, focus accent |
| `--base-secondary` | `#E5F1FC` | Secondary buttons, selected sidebar sub item, table header fill |
| `--base-on-primary` | `#FFFFFF` | Text and icons on primary |
| `--base-on-secondary` | `#22638F` | Text and icons on secondary |
| `--base-on-surface` | `#0F172A` | Titles, headings, key numbers, form values |
| `--base-on-surface-variant` | `#475569` | Body text, table cells, menu items, card descriptions |
| `--base-on-surface-muted` | `#64748B` | Metadata, column headers, captions, placeholders |
| `--base-surface` | `#FFFFFF` | Cards, dialogs, table rows, inputs |
| `--base-surface-variant` | `#F8FAFC` | Page canvas, recessed panels |
| `--base-gray` | `#F1F3F5` | Disabled fills, empty tracks |
| `--base-outline` | `#CBD5E1` | Edges of interactive controls (see 2.3 for inputs) |
| `--base-outline-variant` | `#E2E8F0` | Card edges, row dividers, progress tracks |

**Status families** (`--status-{family}-bg`, `-text`, `-chart`, `-border`)

| Family | BG | Text | Chart | Border |
| --- | --- | --- | --- | --- |
| gray | `#F4F7FA` | `#64748B` | `#64748B` | `#D8E0EA` |
| violet | `#F5F3FF` | `#8255CE` | `#8255CE` | `#DDD6FE` |
| green | `#ECFDF5` | `#059669` | not defined | `#A7F3D0` |
| blue | `#F2F8FE` | `#2589E3` | `#2589E3` | `#C0DFFA` |
| red | `#FEF2F2` | `#DC2626` | `#DC2626` | `#FECACA` |
| yellow | `#FFFBEB` | `#D97706` | `#F2A900` | `#FDE68A` |
| orange | `#FFF7ED` | `#E06D1B` | `#E06D1B` | `#FED7AA` |

The document says that its pairs meet WCAG AA. Several measure under 4.5 to 1 (2.8). The user decided on 2026-12-15: fills, borders, charts, and the primary button take the hex of the document; text that reads under 4.5 to 1 takes a darker shade of the same hue.

### 2.2 PMS color roles (layer 2, `colors.css`)

Components read these, not the palette directly.

| Role | Light | Dark | Source |
| --- | --- | --- | --- |
| `--pms-surface` | `--base-surface` | same | Document |
| `--pms-text-on-action` | `--base-on-primary` | same | Document |
| `--pms-button`, `-hover`, `-pressed` | `--base-primary`, at 90% and 80% over black | same | Document, states derived |
| `--pms-link` | `#1F74C1` (primary at 85%) | `#51A1E9` (primary at 80% over white) | Derived |
| `--pms-logo-blue` | logo cyan | same | Logo |
| `--pms-nav-selected`, `-hover`, `-pressed` | logo blue 68%, 61%, 54% over black | same | Derived |
| `--pms-nav-hover`, `--pms-nav-hover-foreground` | logo blue 10% over white, `--pms-nav-selected-pressed` | `#18374A`, `#D8ECFF` | Derived |
| `--pms-ink-on-tint` | `--base-on-surface` | same | Document |

A fill and a text do not share a value. `--primary` is the blue of the document, so every `bg-primary`, `border-primary`, and `ring-primary` shows it. `text-primary` reads `--pms-link`, through `--text-color-primary` in `globals.css`: Tailwind looks up that key first.

#### Workspace sidebar

Source: Figma file "PMS" (sidebar set `171:2843`, submenu `191:28262`, screen `363:23342`). Component: `src/layouts/workspace-sidebar.tsx`. Figma defines the light theme only.

| Role | Light | Dark | Contrast of its text (light, dark) |
| --- | --- | --- | --- |
| `--pms-nav-active-gradient`, `--pms-nav-active-text` | `90deg`: `#559CDA` 0%, `#7BADFF` 54.33%, `#FFB58D` 77.4%, `#ED8028` 100%; text `#FFFFFF` | same | White on the stops: 2.9, 2.3, 1.7, 2.7. Below 4.5, accepted by the user on 2026-12-01 as in Figma |
| `--pms-nav-text` | `#475569` | `#FAFAFA` | on the panel: 7.6, 14.8 |
| `--pms-nav-text-muted` | `--base-on-surface-muted` | `#A1A1A1` | on the panel: 4.8, 6.0 |
| `--pms-nav-item-hover` | `--base-gray` | `#262626` | covered by the test |
| `--pms-nav-item-pressed` | `#E7E9EB` | `#333333` | covered by the test |
| `--pms-nav-current`, `--pms-nav-current-text` | `--base-secondary`, `--base-on-secondary` | `#18374A`, `#D8ECFF` | covered by the test |

`tests/unit/sidebar-contrast.test.ts` holds the 4.5 to 1 rule for these pairs, except the text on the gradient (exception above). `--pms-sidebar-width` (`layout.css`) is `clamp(17rem, 22vw, 21.25rem)`: 340 px from 1545 px wide, 272 px at 1024 px. Rows are 48 px high, nested rows write 13 px, and the gap is 8 px below 1024 px and 4 px from there.

Changes from Figma, for the designer to confirm:

| Figma | App | Reason |
| --- | --- | --- |
| `#969696` company sub line | `--pms-nav-text-muted` | 3.0 to 1 on white |
| 12 px nested items, 11 px sub line | 13 px | Smallest text size of the app |
| Search border `#CBD5E1` | `--pms-control-border` | 1.5 to 1 on white |
| Gray current leaf under Templates | The light blue of the other current items, weight 600 | The gray equals hover |
| Initials tile `#4000FF` | `--primary` | The color belongs to the sample company |
| Radius 10 on search and company | 8 (`rounded-pms-control`) | Radius scale |
| Fixed 340 by 1080 | Fluid width, scrolling menu | Layout |
| Company switcher | The company of the employee record, as text | No company switch exists |
| No pressed, focus, or dark state | Added | Component states |

The "Performance" word of the logo is `#6D6D6D`, about 3.0 to 1 on the dark panel: a dark logo version waits for the designer.

#### Listing pages and buttons

Source: Figma file "PMS", sampled from a screenshot of the Reviews page that the user supplied on 2026-12-01. The values are not read from the Figma inspector.

| Role | Light | Dark | Contrast (light) |
| --- | --- | --- | --- |
| `--pms-table-header`, `--pms-table-header-text` | `--base-secondary`, `--base-on-secondary` | `#22314A`, `#D8E2F0` | 5.64 |
| `--pms-tab-active-text`, `--pms-tab-active-line` | `--base-on-secondary`, `--base-primary` | `#D8ECFF`, `--base-primary` | the weight and `aria-selected` also mark the tab |
| `--pms-button` with `--pms-text-on-action` | `#2589E3`, white | same | 3.64; hover 4.40, pressed 5.30 |
| `--pms-table-header-hover` (sort button in a header) | `#D2E3F1` | `#34435B` | derived: the header text at 10% over the header |

The document names both On-secondary and muted for table headers. Muted reads 4.15 on the header fill, so the header takes On-secondary. `components/ui/button.tsx` reads `--pms-button*` in its default variant. `tests/unit/listing-colors.test.ts` holds these pairs.

Deviations from the accessibility baseline, each chosen by the user on 2026-12-01:

| Deviation | Detail |
| --- | --- |
| White on the primary blue | 3.64 to 1, under 4.5 to 1. The user accepted it for the primary button (2026-12-15), which includes the current page of the pager. The app shows the same pair wherever a primary fill carries text: the initials tile of the company, the number of the active stage, and the end days of a date range. Those are the choice of the app, for the user or the designer to confirm |
| Search and filter selects with no label on screen | The labels stay for assistive technology. The box shows "All ..." or the placeholder, and a chosen value shows alone, with no filter name before it (user, 2026-12-04). Form fields keep visible labels |
| Page state in the URL | Only the Reviews list and the KPI Goal Templates list keep it there. Other lists and their tabs keep it in memory |
| No "Skip to content" link (WCAG 2.4.1) | A screen reader passes the menu by the `main` and navigation landmarks (technique ARIA11). A keyboard user with no screen reader tabs through the menu to reach the page |

Changes from Figma, for the designer to confirm:

| Figma | App | Reason |
| --- | --- | --- |
| Header text about 11 px, about `#6F7C8D` | 13 px, `--base-on-secondary` | Smallest text size of the app; contrast |
| Light badge text | A darker ink per tone | Contrast |
| Controls about 36 px | 44 px | Touch target |
| One page number | First, last, current and its neighbours, with an ellipsis | Long lists |
| Table on a phone | Each row stacks into a block under its divider, and each value is named | No sideways scroll |
| Sort arrows on every column | Sort on date columns only | The user's choice |
| Plain bold employee name in the Reviews table | The same dark bold, as a link | The row must open its review |
| Published badge blue on the KPI list, green on the behavioral list | Blue on both | One status, one color: the document gives Published the blue family |
| "Search employees" on the KPI list | "Search templates..." | The list searches templates |
| One Reviews subtitle that speaks of goals | The text of the app, in the Figma size and color | The Figma line belongs to Goals |
| Evaluation Type differs between rows of one cycle | The same for every review of one participant | It comes from the templates that the cycle froze for the participant |

#### Rows and pinned pages

A table cell is padded 12 px above and below. A link in a row spreads its invisible area over the whole row (`constants/table-name-link.ts`; the row is the positioned parent), so a click anywhere in the row opens it and the row is as tall as its text. A button in the same row sits above it (`relative z-10`). The Review Cycles register writes its progress as one line, "5 of 10 submitted" with the percent at its end, over the bar.

| Variant (`globals.css`) | Where it holds | What it does |
| --- | --- | --- |
| `pinned` | 768 px wide and 640 px high | A listing page is as tall as the screen: the header and the tabs stay, and `PinnedBody` scrolls. Behavioral Assessment Template Details, the behavioral builder, and its preview do the same under their headers |
| `split` | 1280 px wide and 640 px high | Assessment Details: the header and Review Progress stay, and the review scrolls |

Below those sizes the whole page scrolls, so a phone, a short window, and 200% zoom lose no content. Between the two, the header of Assessment Details sticks, and the scroller keeps a 10rem scroll padding so that a focused control stays below it. A scroll box is `relative`: a hidden label left to the page stretches it and makes a second scrollbar. A page change shows the new rows from the top.

#### Cycle wizard frame (2026-12-16)

Create and Edit Review Cycle have three boxes: a header (the back link, the title, a hairline, the stepper), the step, and a footer. Under `pinned` the header and the footer stay and the step scrolls; below it the page scrolls and the footer sticks at the bottom. The custom variant `tall` (768 px wide and 784 px high, `globals.css`) also keeps the card of the step in place: the wizard and Cycle Details use it, and `pinned` is unchanged. With the card in place the step keeps 39.5 percent of a 1440 by 790 screen (measured on 2026-12-16), a little under the 40 percent that the plan asked for, so that this common laptop size keeps the card. Lower screens let the card scroll with the step.

| Part | Rule |
| --- | --- |
| Stepper (`molecules/stepper.tsx`) | Five equal boxes with a line between. Current: `primary` border, the blue tone surface, the ink of a tint (`--pms-ink-on-tint`, so it reads in dark). Done: the green tone and a check, with "(completed)" for readers. Else: `muted`, disabled beyond the furthest step. Done means before the furthest step and no field of it refused by the shared schema. A stepper narrower than 56rem (a container query, so the sidebar counts) shows numbers only |
| Step card (`molecules/step-card.tsx`) | "Step n of 5", the title (`h2`, `text-pms-card-title`), one sentence in `--pms-subtitle` |
| Footer | Back at the start. At the end Save as Draft and Continue; on the last step Cancel Cycle, Save as Draft, Schedule Cycle, Launch Cycle. A new cycle: Save as Draft, Launch Cycle |
| Focus | A refused step takes the focus to its first wrong field. A new step takes it to the title of its card. The first render takes none |
| Card of a step (`wizard-section.tsx`) | A box in the look of the step card around a `fieldset`: a bold `text-pms-card-title` legend, an optional line, the fields. The border is on the box, because a browser draws the legend of a bordered fieldset on its border. Dates are the native date inputs of the browser |
| Empty field | An empty date says "This field is required.", as the other empty fields do |
| Select Reviewees (step 2) | A `FilteredTable`: search, All Departments, All Positions, then the table card with its pager. A status line says "N selected", also at none, so the table does not move. The box in the heading takes the rows of the current page and keeps the choices of other pages |
| Table selection (`data-table.tsx`) | Each box is 44 px to touch. On a phone the box of the heading says "Select all". With some rows selected it shows a dash, not a check (`ui/checkbox.tsx`) |
| Evaluation Setup (step 3) | Three numbered cards (`wizard-section.tsx` with `number`, and `action` at the end of the header, outside the legend). Two component boxes, chosen: `primary` border and the blue tone surface with the ink of a tint. One percent field for each chosen component, read only at 100 when it is alone. One card for each position of the reviewees, "No position" last |
| Position card | `muted` fill. Two selects with a required mark, each with Preview Template (a new tab). Side by side only where the card is 56rem wide or more (a container query, so the sidebar counts). A long template name wraps: its version stands at the end. A select with nothing to choose is disabled, and a line says why |
| Pager in the wizard | A new page shows from its top: the pager scrolls every `data-slot="pinned-body"` around it, and the box of the step that scrolls on a high screen carries that mark |
| Assessment Workflow (step 4) | A header card, then one card per stage (`stage-card.tsx`) in the order the stages unlock: Self, Manager, Peer, Upward, HR. The number is the place among the stages that run. Self, Manager, HR: a "Required" pill. Peer, Upward: a checkbox, and a `primary` border when chosen. "Evaluation Content" lists what the stage answers: peers and direct reports never the goals |
| Assessment Visibility | A table in workflow order with Employee and Manager checkboxes and a checked, read-only HR Manager column. A single earlier-answers switch follows the table. Review & Launch and the matrix-backed release confirmation reuse the read-only table. On narrow screens the headers and row labels wrap. The matrix governs access after release |
| Review & Launch (step 5) | "Before launch" first, then four numbered read-only cards: Cycle Details (capital labels), Selected Reviewees (the table of step 2 without boxes, its own search and filters), Evaluation Setup, Assessment Workflow & Visibility Rules. Nothing on the step is a field or reads as wrong. A chosen box that cannot change is gray (`READ_ONLY_BOX_CLASS`) |
| Review Cycles register | No tabs (the designer, 2026-12-15): the status select lists every status. Filters: All Review Types, All Dates (a calendar icon), All Cycle Status. Every heading sorts; Status sorts by the life of a cycle. A period reads "Jul 1 - Sep 30, 2026" (`formatPeriod`). A cycle with no assessment says "No assessments yet" |
| PIP register | Staff list, with no count cards (the designer, 2026-12-15). Every heading sorts: Weekly Progress by the assessed share, Period by the start day, Status by the life of a plan; a plan with no week or no period stays last. A period reads "Nov 27 - Dec 10, 2026" (`formatPeriod`). Compact, with Plan, Enrollment, and Period free to wrap: it fits at 1440 and 1280 px beside the sidebar, also with long values (2026-12-16) |
| Pager in the middle of a long page | Inside `data-page-anchor`, a page change shows the top of that element, not the top of the step |
| Peer block and dialog | In the peer card, a `muted` box: the initials of configured reviewees, a status line, Assign Peers per Employee, Auto-assign random peers, Anonymity Minimum. The dialog (`sm:max-w-3xl`, head and footer of the other dialogs) has one card per reviewee and one open panel. Pills: neutral with none, blue while short, green when the quota is met. The focus stays in the card after an assign or a remove |

#### Cycle Details (2026-12-16)

The frame of the wizard: a header (back link, "Cycle Details", its line, the actions, a hairline) that stays, then the summary card, the tabs, and the tab. Under `tall` the card and the tabs stay too and the tab scrolls; a tab starts at its top.

| Part | Rule |
| --- | --- |
| Summary card | Name, then review type, period, reviewees, days left or "Starts in", and the status pill; at the end "X of Y assessments submitted", the percent in `--pms-link`, and a 10 px bar. With no assessment a line in place of the bar |
| Overview | Four count cards with an icon tile (`MetricCard` `icon`): blue, green, violet for Submitted, gray. Then "Cycle Information" |
| Progress | A reviewee against each stage: the pill (Overdue when late) and "x of y submitted" (not for Self). When a review is submitted or completed, the pill opens its menu and keeps a 44 px hit area. The menu preserves review numbers and offers reopening for submitted reviews when the cycle allows it. Peer and upward reviews name nobody. "Not applicable" for a stage with no review for a person |
| Results | Scores as "4.20 / 5" with the scale smaller; the overall rating is a pill in the color of its level (green, blue, violet, yellow, red from 5 down) with the level name for readers |

A table with many columns takes `density="compact"` on `DataTable`: from the small breakpoint up, 12 px at the sides of a cell and headings that may wrap. The register, the PIP register, Reviewees, Progress, and the results of a cycle use it. The register fits beside the sidebar at 1280 px and more. The Progress matrix with four stages fits at 1440 px and scrolls sideways at 1280 px (1044 px in 932, measured 2026-12-16); five stages are wider.

#### Behavioral template builder, saved toasts, and the leave dialog

| Part | Rule |
| --- | --- |
| Menu of the builder | A click adds: nothing is dragged out of it. A field goes after the card that had focus last (first in a section whose title had focus), else at the end. The focus moves to the title of the new card |
| Drag | By the grip of a section or question card only (`@dnd-kit`). A section lands on sections, a question on questions or on the slot of an empty section. The Move up and Move down buttons stay |
| Saved toast | Every save as draft, publish, update, create, and launch says so with a toast (`components/molecules/saved-toast.tsx`): "Successfully Saved!", "Successfully Published!", and so on. A save that leaves the page carries `?saved=`, which the next page takes out of the address |
| Confirmations | One layout for every confirmation (`components/molecules/dialog-layout.ts`): title and Close over a rule, the words in body color, a rule, then the buttons at the right. A dialog that cancels something says Go Back, not Cancel |
| Wording | Plain words a person says, with contractions: no "frozen", "locks", "read only", or "the system". The title asks, the button names the action |
| Leave without saving | "This record hasn't been submitted. Discarding will remove all entered data.", then Keep Editing and Discard Changes. Discard Changes is solid `--destructive` with the canvas color as text (`isDestructive`). It reads 4.62 to 1 in light |
| Back links | No underline on hover |
| Delete in the builder | Red words and icon on a light red (`DELETE_BUTTON_CLASS`, the `alert` surface and ink): the card of a question or title block, and the section |
| Validation | Under its own field, with a red label and box; the first problem takes the focus. The box on top holds only what belongs to no field |
| Required mark | `components/atoms/required-mark.tsx`: a red star, hidden from a screen reader. Every required label uses it |
| Active section | The chosen card has a 1px primary border, and nothing else marks it: no badge and no line in the menu. With none chosen, a new field goes to the last section |

#### Review Details

Source: seven screenshots of the Figma, 2026-12-01 (second set). Not read from the Figma inspector; the icons are Lucide.

The header reads "Review Details" with the assessment and the employee under it. In order: the facts of the review, Evaluation Overview, Goals Performance, Behavioral Performance, Written Feedback, and the earlier versions. Review Progress stands beside them, 18rem wide from the `split` size. Written Feedback with no text reads "No written feedback." to a reader who holds the answers; withheld answers show no card.

| Rule | Value |
| --- | --- |
| Card | `components/molecules/section-card.tsx`: icon, title, a rule from edge to edge (not on Evaluation Overview), padding 16 px, 24 px from `sm` |
| Card title | `text-pms-card-title`: 16 px, 600. Names, values, section and question titles 14 px, 600. Labels 13 px, the smallest size |
| Facts | One row from 42rem of card: each fact is as wide as its content plus an equal share of the rest, and starts at the left of that width, 16 px after its divider, not centered (designer, 2026-12-04) |
| Stages | Equal columns with the arrow in the middle of the gap. Two or three stages in a row from 36rem; four or five in two columns until 42rem, then in a row, with the mark over the words until 64rem. A check on a finished stage and its number on any other; an outline status on the open stage, a lock on a locked one |
| Stage tones (2026-12-15) | A card takes the family of its status (2.5), as a light wash of the accent (`--pms-review-*-accent` at 10 percent, border at 40): Submitted violet, Completed blue, Not Started and Locked gray. In Progress has no wash, because its pale badge would vanish into one: a white card with the blue border `--pms-stage-active-border` (the border marks where the review stands, not the status) and a blue mark. The cards and the lists share one map (`EVALUATION_STATUS_TONES`). The active stage is the review that is open (2026-12-16), found by the perspective of the page for a peer or upward review. A locked review has nothing to work on: then it is where the work stands, the first stage that is not submitted, or the last one when all are. It has a blue mark and `aria-current="step"`; its card takes a `primary` wash at 10 percent, a `primary` border, and a 1 px ring, so it stands out among finished blue cards. In progress keeps the white card and the blue border |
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
| List | HR sees the employee list. Managers see My Notices and their team list. Employees see My Notices. The employee and team lists sort on Last Updated only, using the latest journal entry or notice change, or "No Entries" |
| Employee file | "Back to 202 Files", a facts card of four equal columns (dividers from 42rem of card), tabs kept in `?tab=`. The header button follows the tab, for HR in another person's file only |
| Journal | Cards, newest date first. Search, "All Records" (entry type), and a date range |
| Date range | `components/molecules/date-range-field.tsx`: two months (one below 1024 px), This month, Last 30 days, Reset, Apply. Solid `--pms-button` ends, `--pms-review-complete-surface` between |
| Type chips | Coaching / Feedback blue (`complete`), Achievement green (`assigned`), Performance Observation violet (`queued`), any other stored value gray (`neutral`) |
| Notice tones | Draft gray, Issued green, Responded violet, Closed blue, Cancelled red (2.5) |
| Notice view | One dialog across roles. The employee file uses `?tab=nte&notice={id}`; My Notices uses `?notice={id}`. Legacy notice links redirect to the appropriate list or file. The dialog is centered, caps at `--container-pms-form`, and keeps 1rem side gutters. Its header and action footer sit outside the scrollable body. The backdrop uses the modal scrim without blur |
| Notice actions | HR retains status-based actions on another person's notice. The subject can submit an explanation while the notice is issued. The manager reads team notices. The subject's opening records the read receipt. HR sees Record History and the issuer and receipt facts on other employees' notices when the history read succeeds. A cancellation uses the existing reason dialog and destructive Confirm |
| Forms | A page of their own: back link, header with the save, one "General Information" card of two columns from 48rem. "Recorded By" is a disabled box. A display-only value is always a `disabled` field with no color override of its own (Week Ending, the fixed fields of the employee form): never `readOnly`. A disabled control keeps the pointer and shows `cursor-not-allowed`; `hover` and `active` skip it (`globals.css`). A field that has a value loses its error (`withoutProblems`, `withoutFieldErrors`). Every search says `Search`; its accessible name stays specific |

Changes from the images, for the designer to confirm:

| Image | App | Reason |
| --- | --- | --- |
| "Issued By" filled on a draft | "Not issued" | A draft has no issuer |
| History line "Published ... by" | Event title, person, and local time or date | The panel uses the notice's recorded events |
| "Record a performance confidential performance log." | "Record a confidential performance log." | Doubled words |
| "Canceled" | "Cancelled" | The spelling of the app |
| "All Entry" | "All Records" | As the other images |
| No required stars on the notice form | Stars | The validation rule above |
| No note on the journal form | "An entry cannot be edited or deleted after you add it." | The entry is permanent |
| "Contents are locked" | Kept as the designer wrote it | It differs from the wording rule above |

#### PIP plan details

Plans open at `/pip/{id}`. Legacy `/pip?plan={id}` links redirect there. The header stays above the scrollable body and holds the plan title, status when shown there, and available actions. Awaiting Planning shows its status in Plan Overview. Source evidence, weekly sections, and outcomes follow in the body.

Staff actions depend on the plan state. Draft has Edit Plan, Activate Plan, and Cancel Plan. Awaiting Planning has Configure Plan and Cancel Plan. Active has Cancel Plan, Close Plan, and Add Weekly Plan when eligible. History is available to staff after a successful history read, including on closed plans. A subject sees the existing acknowledgement and progress actions when eligible, including HR and managers viewing their own plan.

#### Record and version history

`HistoryPanel` serves PIP, NTE, KPI goal templates, and behavioral templates. At 1024 px and above it opens beside the content, inside the dialog for NTE. Below 1024 px it opens as a right-side Drawer. The History control reflects the open state and Escape closes the panel and returns focus to that control. The panel uses Manila calendar groups in descending date order, with event times for Today and Yesterday and short dates for older entries. Versions without a publication timestamp appear first under Not published.

In template history, the blue edge and row highlight mark the version shown on screen. The Current Version badge identifies the latest published version. Selecting a version keeps History open. Older versions open through `?version=N` as read-only details. The latest version link opens the standard details page.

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
| `--pms-canvas` | `--base-surface-variant` | `#111827` | Page background |
| `--pms-panel` | `--pms-surface` | `#1B2534` | Cards and the sidebar |
| `--pms-floating` | `--pms-surface` | `#253247` | Menus, popovers, dialogs |
| `--pms-divider` | `--base-outline-variant` | `#41516A` | Card edges and dividers |
| `--pms-control-border` | `#778699` | `#8394AD` | Input, select, checkbox edges |
| `--pms-focus` | `--base-primary` | `#A9D4FF` | Focus ring |
| `--pms-scrim` | `rgb(15 23 42 / 50%)` | `rgb(2 6 23 / 65%)` | Behind dialogs and sheets |

The outline of the document (`#CBD5E1`) is 1.48 to 1 on white, so inputs keep `#778699` (3.71), as the user chose on 2026-12-15.

Depth language: borders separate resting surfaces, and shadows mark layers that float. In dark, height is shown by lighter surfaces.

### 2.4 shadcn roles (`globals.css`)

| shadcn role | Light | Dark |
| --- | --- | --- |
| `--background` | `--pms-canvas` | `--pms-canvas` |
| `--foreground`, `--card-foreground`, `--popover-foreground`, `--sidebar-foreground` | `--base-on-surface` | `oklch(0.985 0 0)` |
| `--card`, `--sidebar` | `--pms-panel` | `--pms-panel` |
| `--popover` | `--pms-floating` | `--pms-floating` |
| `--primary`, `--primary-foreground` | `--base-primary`, `--pms-text-on-action` | same |
| `--text-color-primary` (text only) | `--pms-link` | `--pms-link` |
| `--secondary`, `--secondary-foreground` | `--base-secondary`, `--base-on-secondary` | `oklch(0.269 0 0)`, `oklch(0.985 0 0)` |
| `--muted`, `--accent`, `--sidebar-accent` | `--base-gray` | `oklch(0.269 0 0)` |
| `--muted-foreground` | `--base-on-surface-muted` at 95% over black (`#5F6E84`) | `oklch(0.708 0 0)` |
| `--destructive` | `--status-red-text` | `oklch(0.704 0.191 22.216)` |
| `--border`, `--sidebar-border` | `--pms-divider` | `--pms-divider` |
| `--input` | `--pms-control-border` | `--pms-control-border` |
| `--ring`, `--sidebar-ring` | `--pms-focus` | `--pms-focus` |
| `--radius` | `0.625rem` | same |

### 2.5 Status tones (`colors.css`)

A component names a tone by its meaning, and the tone takes one family of the document: `--pms-review-{tone}-surface`, `-ink`, `-accent`, `-border`. A chip takes the surface, the ink, and a 1 px border of its family; a chart takes the accent. A status is always written as a word, never shown by color alone. The tones are the same in dark.

| Tone | Family | Ink (contrast) | Statuses of the document | Added by the app, the designer to confirm |
| --- | --- | --- | --- | --- |
| `neutral` | gray | `#627288` (4.56) | Draft, Not Started, Locked, Pending, Excluded, Inactive | |
| `queued` | violet | `#8255CE` (4.63) | Scheduled, Submitted | Responded, Awaiting Assessment |
| `assigned` | green | `#04835B` (4.53) | Assigned, Issued | Active employee; Active cycle (user, 2026-12-16, after the register of the design) |
| `complete` | blue | `#1F74C1` (4.54) | Completed, Published, Verified, Overridden | Closed notice, Target Met, Covered, Current Version |
| `alert` | red | `#D82525` (4.56) | Overdue, Cancelled, Not Met | Missed Update, Blocked |
| `active` | yellow | `#AE5F05` (4.56) | In Progress, Unaddressed, Pending Approval | Active plan and goal; Awaiting Planning; Waiting for you; Unanswered |
| `returned` | orange | `#B55816` (4.52) | Returned, Completed With Exclusions | |

The maps of status to tone are in `src/constants/domain-labels.ts`, and the class maps in `src/constants/review-tones.ts`. Green has no chart color in the document and no chart draws it: its accent is the text color. Two statuses of one family in one chart are kept apart by a gap between the slices (2 degrees, `donut-chart.tsx`), and the legend tells them apart by shape as well as color. In the review status chart Not Started and Locked are both gray, because the document says so (the user asked, 2026-12-15): Locked has a lock in the legend and in the tooltip. A slice of zero is not handed to the ring: the animation of Recharts would give it a gap too.

### 2.6 Theme switch (`colors.css`)

Derived. Tailwind palette colors, held as tokens: `--pms-switch-track` (gray-200), `--pms-switch-track-on` (gray-400), `--pms-switch-knob` (white), `--pms-switch-knob-on` (gray-800), `--pms-switch-sun` (amber-500), `--pms-switch-moon` (indigo-300). The darker "on" track was chosen so the switch is visible on the dark menu.

Toast feedback colors (`--pms-feedback-success`, `-info`, `-warning`, `-error`) color the toast icon and its left edge. Light: the ink of `assigned`, `--pms-link`, the ink of `active`, the ink of `alert`. Dark, on the dark popover: green-400, `--pms-link`, `--status-yellow-chart` (6.43), red-400.

### 2.7 Contrast proof

Measured with the WCAG relative luminance formula on 2026-12-15. Text needs 4.5 to 1. Controls, icons, and focus need 3 to 1. `tests/unit/listing-colors.test.ts` holds the pairs.

| Pair (light) | Ratio |
| --- | --- |
| `--foreground` on canvas, on panel | 17.06, 17.85 |
| `--muted-foreground` on canvas, panel, gray, secondary | 4.96, 5.19, 4.66, 4.52 |
| `--pms-subtitle` on canvas | 7.24 |
| `--pms-link` on panel, on canvas | 4.85, 4.64 |
| `--secondary-foreground` on secondary, header text on header | 5.64 |
| `--destructive` on panel, on canvas | 4.83, 4.62 |
| White on the button: rest, hover, pressed | 3.64 (the one exception), 4.40, 5.30 |
| Control border on panel, on canvas | 3.71, 3.55 |
| Focus ring on canvas, on panel | 3.48, 3.64 |
| Divider on panel (decorative, no minimum) | 1.23 |

| Pair (dark) | Ratio |
| --- | --- |
| `--pms-link` on canvas, panel, floating | 6.44, 5.60, 4.69 |
| Focus ring on panel | 9.96 |
| Chart colors on the dark panel | 3.04 (violet) to 7.68 (yellow) |

### 2.8 What the document measures under the accessibility baseline

For the designer's review.

- Text of the document on its own fill: gray 4.43, green 3.58, blue 3.40, red 4.41, yellow 3.07, orange 3.10. Violet passes (4.63). The app writes a darker shade of each.
- Primary blue as text: 3.64 on white. The app writes links in `#1F74C1`.
- White on primary: 3.64. Kept, as the user chose.
- Muted text: 4.34 on gray, 4.15 on secondary. The app writes it at 95%.
- Outline as the edge of a field: 1.48 on white. Inputs keep `#778699`.
- Yellow chart on white: 2.01. A chart keeps its words and counts.

### 2.9 Color rules

1. Components read `--pms-*` roles or the shadcn roles. They do not read `--base-*` or `--status-*` directly.
2. No hard-coded Tailwind colors in components. Add a token first.
3. In Tailwind classes, write `text-(color:--token)` for a text color and `border-(color:--token)` for a border color from a variable. Without `color:`, the class can be read as a size or a width.
4. Status, errors, and selection are never shown by color alone: use a word, an icon, or a shape too.
5. Do not introduce a hex for a status or a chart, and keep one status on one family in every screen and report.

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
- Animate `transform` and `opacity`. Do not animate layout. Name the properties: no `transition-all` (`tests/component/page-motion.test.tsx`).
- The 404 illustration animates by itself (a designer file) and is shown as an image so its own animation runs.
- The theme provider does not disable transitions on change, because that would stop the knob from sliding.

### Motion by place (2026-12-15)

| Place | Motion |
| --- | --- |
| Reduced motion | One rule in `motion.css`, outside any layer, resets the slide, zoom, and turn of `tw-animate-css`, so a dialog, menu, select, popover, or tooltip only fades. The toast does not slide and the accordion panels do not move. Sheet and drawer already stop theirs |
| Content taking its place | `fade-reveal` on a page box: its direct children fade in over `--pms-motion-tooltip`, opacity only, not a header and not a waiting skeleton. A refetch, filter, or page change keeps the same child, so nothing fades again. The dashboard keeps its own entrance |
| Chart tooltip | Fades in over `--pms-motion-tooltip` as it turns on, in both charts |
| Sidebar group arrow | One `chevron-right` that turns 90 degrees over `--pms-motion-disclosure`, in step with its panel |
| History panel (desktop) | Fades and slides in 8 px over `--pms-motion-disclosure`. It closes at once, and the page takes the room back at once |
| Stage card that opens a review | The border eases over `--pms-motion-feedback` |
| No motion, on purpose | Sidebar row hover, table sort, filter and paging, tab content, staggered rows, anything started from the keyboard, a lift of a card that is not a button |

### Dashboard data motion (2026-12-10)

| Rule | Value |
| --- | --- |
| One signature | The numbers count from 0 (`CountUp`, utility `count-up`, CSS alone), the charts draw, and the progress bars grow (`bar-grow`) together, over `--pms-motion-data`. `constants/motion.ts` holds the same number for Recharts. Reduced motion shows the end state at once (Recharts reads the setting itself) |
| Coming back | Next keeps a left page alive, which would keep a drawn chart: `useRedrawKey` mounts the chart anew, so it draws again like the numbers. Seen in the browser on 2026-12-10 with the pane on screen |
| Card hover | `constants/card-motion.ts`, over `--pms-motion-tooltip`: a ring in `--primary` and `shadow-pms-float`. Nothing moves and no dashboard card is a link (the user, 2026-12-10) |
| Chart colors | The existing review tones (2.5). Not Started and Locked share the gray one. The colors of the design images wait for the designer |
| Bar names | Set on the axis (`--muted-foreground`): `ui/chart.tsx` styles a class that Recharts 3 no longer puts on a tick |

### Dashboard layout (2026-12-10)

| Rule | Value |
| --- | --- |
| Boxes | `features/dashboard/components/dashboard-layout.ts`: four cards (1, 2, or 4 columns), three panels (1, 2 from `md`, 3 from `xl`), two lists (2 from `lg`). The page and its skeleton import the same classes |
| Filter | One period select (This Month, This Quarter, This Year, Custom Range). The design images also show department and cycle selects: removed at the user's request |
| Empty | Every card and panel stays on screen. A card shows 0; a panel says why it is empty (`PanelEmpty`); a failed read shows `DashboardNotice` and no zero |
| Active chart part | The slice, legend row, bar column, or bar number under the pointer: a slice grows 6 px and a bar 6 px wider, the others fade to 40%, and its row or number takes `--muted`. A slice grows as a copy behind it that scales over `--pms-motion-disclosure`, so its inner edge stays under the pointer. A hovered slice shows its tooltip beside the pointer (2026-12-15), with the 400 ms glide of the bar chart (the default of Recharts, longer than the tooltip token on purpose), right of and below it, 10 px away as in the bar chart, and kept inside the figure (the card clips at its edge). The middle of the ring comes first in the page, so the tooltip is drawn over its blurred words, and the share in the middle softens (`blur-pms-soft`, 2 px): it never disappears (the designer, 2026-12-10). The drawing is memoized: Recharts rebuilds and redraws when `Bar` or `Pie` renders anew |
| Height | The page fills the content box. Only the chart row stretches; both work lists keep the room of three rows (`min-h-64`), so the page and its skeleton match whatever the data holds |
| Deadline pill | The `complete` review tone |
| List rows | Each row draws its own straight line under it (`--border`), the last one too, with no rounding: a rounded row reads as a card |
| Entrance | One for the whole board: fade and 8 px rise over `--pms-motion-disclosure`, off for reduced motion |

### Auth pages (2026-12-11)

Login, forgot password, and set new password share `layouts/auth-layout.tsx`, from the SVG designs.

| Part | Rule |
| --- | --- |
| Columns | Form and blue panel at 11 to 13 from 1024 px. Below, the form only, and the Scanner is not mounted |
| Type | Heading `text-pms-auth-title`, panel line `text-pms-auth-headline` |
| Fields and buttons | 48 px tall (`AUTH_INPUT_CLASS`, `AUTH_BUTTON_CLASS`) |
| Color | `--pms-auth-*` tokens, for these pages only. The button takes `--base-primary` (white on it is 3.64 to 1, as on every primary button) and the link `--pms-link`. The panel is the same in both themes |
| Background | The React Bits Scanner over `--pms-auth-panel`, with the three colors of `SCANNER_COLORS` (`constants/auth-visual.ts`). It always moves, except for reduced motion, which gives a still frame |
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
| Saved notices | Publish: blue tint with a check icon. Draft: gray tint, no icon. Toast types `template-published` and `template-draft`, styled in `surfaces.css`; `components/ui/toast.tsx` is unchanged |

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
- An icon that the designer supplies is a file in `public/icons`, drawn by `MaskIcon` in the text color: the sidebar menu, and `sort.svg` for a column that can sort. The same icon shows in every state of the column. Some names are built from parts, so a search does not find every use: `tests/component/icon-files.test.tsx` checks that each drawn name has a file.
- Decorative images use `alt=""`. Meaningful images have a description (the 404 robot is described).

## 8. Shared building blocks

Reusable components that carry these tokens, in `src/components/`:

- The way back: `BackLink` (`components/molecules/back-link.tsx`) is the only way back to the page before, in every module (2026-12-15). The words are in `--pms-link` (4.5 to 1 or better in both themes), `text-pms-label`, with a 16 px chevron, 44 px high. A hover darkens the words and moves the chevron 2 px left (off under reduced motion), a press darkens them more, and the focus is the outline of the app. It has no underline and no fill: the link color on the muted fill is about 4.4 to 1, computed by hand. It asks first inside a form with unsaved work (`GuardedLink`), and passes other props to the link (`prefetch={false}` on the PIP pages). `BackButton` has the same look for a way back that stays on the page (the preview of a template). `BackLinkPlaceholder` holds its place while a page loads. `tests/unit/back-link-use.test.ts` keeps any page from drawing its own. Left alone: the auth pages, the error pages, and the wizard steps.
- Listing pages: `ListingPageTemplate` holds `PageHeader` and the content. A page that is reached from another passes `back`, and the way back stands over the header in one box with it. The row of the filters ends with what the list offers on all its rows (`trailing`: the export of Results). A list draws `ListingTabs` (only if it has tabs), then `FilterBar`, then one `TableCard` with `DataTable` and `ListingPagination`. Filters never live inside the table. `NoMatches` is the empty state of a search or a select that left no row. `utils/sort-by-date.ts` orders the date columns in the browser.
- The rows per page menu opens beside its box, never over it, with rows of 44 px.
- `#workspace-content` is `relative`: a hidden label is positioned absolutely, and without a positioned scroller it stretches the document, which then scrolls twice.
- Below 640 px `DataTable` stacks each row. It states the table roles, and each cell carries its column name, hidden from assistive technology.
- The sidebar logo is drawn as shapes (`components/atoms/brand-logo.tsx`, see Sidebar logo). The PNG files in `public/logo/` are no longer used by the sidebar. A vector file from the designer replaces the traced paths.
- Atoms: `StatusBadge`, `ProgressCell`, `CountUp`.
- Molecules: `PageHeader`, `BackLink`, `MetricCard`, `SectionCard`, `FactsCard`, `ListingToolbar`, `FilterBar`, `ListingTabs`, `ListingPagination`, `FormField`, `FormSelect`, `FormSection`, `ErrorSummary`, `DateField`, `PersonCell`, `Stepper`, `StepCard`, `DefinitionGrid`, `ReasonDialog`, `ConfirmationDialog`, `UnsavedChangesDialog`, `ThemeToggle`, `TableCard`, `NoMatches`.
- Organisms: `DataTable`, `FilteredTable`, `BarChart`, `DonutChart`, `HistoryPanel`, `NotFoundState`, `ErrorState`.
- Templates: `ListingPageTemplate`, `FormPageTemplate`, `PageFrame`.
- Results (2026-12-15): the list has a way back to Reviews, one toolbar row (the search, the filters "All Review Cycles" and "All Departments", and Export Results at the end, which saves the filtered rows), and the table. One result (Employee Evaluation Results) follows Review Details: the way back over the heading, a facts card (`FactsCard`, shared with Review Details), three metric cards (the overall rating and each component with its weight, each with a line under its number so that none stands half empty), and a `SectionCard` with an icon for each part. The written feedback is grouped by who wrote it: the person and the kind of review over their answers, and over each answer its question, with the answer in a surface of its own. The `Message` component of shadcn (chat bubbles with an avatar, a header, and sides) was not used: these answers are not a conversation. No data, wording, or anonymity rule changed. The designer has no pictures of these two pages: the layout follows Reviews and Review Details.
- Loading: every page template and the main shared parts export a skeleton with the same layout, and `(workspace)/loading.tsx` shows the listing skeleton by default.

## 9. Open items

For the designer:

1. Confirm the statuses that the color document does not name (2.5), and the dark look of the badges.
2. Confirm how the app handles the pairs of the document under the accessibility baseline (2.8).
3. Provide dark theme values, or approve the derived ones.
4. Verify the angle of the brand gradient in Figma.

For HR (reports print these on an official page):

1. Rating bands: 4.5 and up Outstanding, 4.2 Exceeds Expectations, 3.5 Meets Expectations, below that Needs Improvement. These cut-offs are an assumption, not a stated policy.
2. "KPI score (%)" is the 1 to 5 KPI component divided by 5. It is not an achievement rate. Confirm the percent, or show it as a score out of 5.

For the team:

1. `globals.css` still mixes the PMS radius scale with the shadcn `--radius` calculation (`radius-md`, `-3xl`, `-4xl`).
2. No `theme-color` meta tag is set for the two themes.
3. `motion.css` has no reduced-motion rule. Some components, the skeleton among them, add `motion-reduce:` utilities on their own.
4. The pure grey neutrals in dark (`oklch(0.269 0 0)`) have no tint. The canvas is slate.
