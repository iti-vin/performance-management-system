# Loading animation after login: the logo builds itself

State on 2026-12-11. Branch `main`, nothing committed. It sits on top of the uncommitted login and password reset work (see [2026-12-11-login-and-password-reset.md](2026-12-11-login-and-password-reset.md)).

## Objective

After a successful login, the HRDotNet Performance logo builds itself and hands over to the dashboard without a jump. The user changed the story the same day: the first version (the letter M looking for P and S, then "PMS" turning around the icon) was judged not smooth, and is gone. References given: a Fitdrop loading and reveal shot on Dribbble.

## Current state

| Check                                                                                 | Result               |
| ------------------------------------------------------------------------------------- | -------------------- |
| Web `vitest run`                                                                      | 183 files, 2090 pass |
| Web `eslint .`, `pnpm typecheck`, `pnpm build`                                        | clean                |
| Production build (`next start`), developer's backend, employee test account, 1440x900 | See below            |

Measured on a real login: the build-up ran 2.2 s, the logo flew to the sidebar and was gone at 2.7 s. It ended at exactly the place and size of the sidebar logo (16, 16, 278 px wide). 429 animation frames, 1 longer than 34 ms (54 ms). At 545 px wide (no sidebar) it faded out: 391 frames, 1 over 34 ms. Frames seen in light and dark.

Fixed after the first measurement: the plain fade (no sidebar, a skip, reduced motion) removed the splash after 240 ms while its transition took 500 ms, so it vanished half faded. Each exit now uses one duration for both. Measured again at 640 px: a 0.24 s transition, removed after 243 ms, 5% opacity at 200 ms. The flight numbers above are from before this fix, which did not change the flight.

**Not verified:** how it feels to the eye (the user and designer judge), reduced motion in a browser, a collapsed sidebar, Firefox, Safari, an HR or manager account, the announcement in a real screen reader.

**The icon turns** (requested the same day, added after the numbers above). The weave and rings make one turn in 2.2 s and keep turning while the workspace loads. The icon has five-fold symmetry about the middle of its rings (235.3, 225.7): turned 72 degrees, 0.65% of its edge pixels differ. So a flight that starts mid-turn goes on to the next fifth. Measured on a real login: 0 to 360 degrees with an eased pace, upright at 2.1 s, landed on the sidebar logo (16, 16, 278), 428 frames with 1 over 34 ms. A flight that starts mid-turn is covered by a test only. An icon within 2 degrees past a fifth settles back onto it, so one at rest does not start again (the story and a turn end together). The turn is true: with the timers held, the middle of the five rings stayed at the same point (537, 449.8) at 180, 291, 340, and 357 degrees.

## Later the same day: a slower flight and a turning sidebar logo

- **The flight was far too fast because of a bug of mine.** The icon settling code read a box between moving the logo and setting the duration, so the move ran at the 150 ms default of the transition class. Fixed (durations first), now 900 ms on a softer curve. Measured: left edge 464, 446, 349, 180, 90, 47, 25, 17 px over 903 ms, landing on the sidebar logo.
- A click or the time limit during the flight no longer cuts it off or shows two logos.
- **Sidebar logo:** now drawn as shapes, shared with the splash (`brand-logo.tsx` moved to `components/atoms/`). It turns on a page load (2.2 s) and in step with the sidebar (400 ms, 216 degrees). See `web/DESIGN.md`, Sidebar logo. Measured on the production build: width and angle move together, 0 frames over 34 ms; a page change starts nothing.
- The sidebar itself now takes 400 ms instead of 240 ms (`components/ui/sidebar.tsx`, shared). The user rejected 1 second.
- Not verified: the phone menu in a browser, reduced motion, dark theme sidebar after the change (its "Performance" is now the lighter `--pms-logo-gray`).
- `public/logo/hrdotnet-logo.png` and `hrdotnet-icon.png` are no longer used by the sidebar. They stay.

## The SVG

The repository has no vector logo: `public/logo/hrdotnet-logo.svg` and `hrdotnet-icon.svg` wrap a PNG. The paths in `web/src/constants/brand-logo.ts` were **traced** from `public/logo/hrdotnet-logo.png` with a one-time Node script (marching squares on the alpha channel, one path for each connected part, no dependency; the script is not in the repository). Compared with the PNG on white: 8 of 196,104 ink pixels differ clearly, mean difference 0.57 of 255.

The user named `public/assets/hrdotnet-logo-full.png`. The trace uses the other file: same artwork, cleaner edges, and the one the sidebar shows, so the hand-over lines up. It is not the brand's own vector file. When the designer supplies one, replace the paths; the motion stays.

26 shapes: 1 weave, 5 rings, 8 letters, 1 rule, 11 shapes of "Performance". The path data adds about 8 KB compressed to every page, because the splash mounts in the root layout. It is not loaded lazily, so the logo is there the moment a login succeeds. The sidebar draws the same paths.

## Decisions

| Decision                                                                 | Reason                                                                                                                            |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| CSS keyframes, no animation library                                      | The story is scripted and CSS keeps moving while the app loads                                                                    |
| Build-up of 1.9 s with overlapping phases                                | Nothing stops between them: weave sweep, rings, letters, rule, tagline (`motion.css`)                                             |
| The logo flies onto the sidebar logo (500 ms) while the background fades | The reading of "seamless". No sidebar logo on screen (phone, closed sidebar, error page), a skip, or reduced motion: a plain fade |
| `--pms-logo-blue`, `--pms-logo-orange`, `--pms-logo-gray`                | The logo's own colors, not a palette change: the color hold stands. The gray is lighter in the dark theme                         |
| Kept from the first version                                              | Only after a login; at least the story and a ready workspace; 5 s at most; a click, Tab, Enter, Space, or Escape closes it        |

## Security review

`security-auditor` ran twice: on the splash, its store, and the wiring, then on `brand-logo.tsx`, `constants/brand-logo.ts`, the current splash, and the `data-brand-logo` attribute. No finding in either. The spin came later and adds CSS, a read of the icon's computed transform, and style writes on the splash's own element: no data, network, or storage access. The constants hold only path data (35 strings checked), and the splash writes styles on its own elements and hides the sidebar logo while it flies.

## Files

New: `web/src/features/auth/components/sign-in-splash.tsx`, `web/src/components/atoms/brand-logo.tsx`, `web/src/constants/brand-logo.ts`, `web/src/stores/sign-in-splash.ts`, `web/tests/component/sign-in-splash.test.tsx`, `web/tests/unit/splash-motion.test.ts`.

Changed: `styles/motion.css` (the `logo-*` utilities, `--ease-pms-move`, `--pms-motion-handoff`), `styles/colors.css`, `layouts/workspace-sidebar.tsx` (the vector logo, its turns, `data-brand-logo`), `components/ui/sidebar.tsx` (400 ms), the sidebar test, `layouts/workspace-layout.tsx`, `use-credentials-form.ts`, `app/layout.tsx`, the login form test, docs.

## Open items

- The designer watches it once at full speed. Times are in `motion.css`; `STORY_MS` is in the component.
- Ask the designer for the real vector logo.
- Commit the login work and this separately.

## Opening prompt

```
Continue in performance-management-system. Read AGENTS.md and
docs/handoffs/2026-12-11-pms-sign-in-splash.md. The code is uncommitted on main.
Next: apply the designer's notes on the build-up, then commit the login work and the splash apart.
```
