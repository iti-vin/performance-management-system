# Login redesign, forgot password, and set new password

State on 2026-12-11. Branch `main`, nothing committed.

## Objective

Implement the five designs of the designer (login, forgot password, set new password, two toasts), add a password reset by email, and replace the line decoration of the blue panel with the animated React Bits Scanner. Approved plan: [docs/plans/2026-12-10-login-and-password-reset.md](../plans/2026-12-10-login-and-password-reset.md).

## Current state

| Check                                          | Result                                                            |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm --filter @pms/shared-types test`         | 193 pass                                                          |
| Backend `vitest run`                           | 63 files, 1337 pass                                               |
| Backend `tsc --noEmit`, `pnpm lint`            | clean                                                             |
| Web `vitest run`                               | 181 files, 2049 pass                                              |
| Web `eslint .`, `pnpm typecheck`, `pnpm build` | clean; `/login`, `/forgot-password`, `/reset-password` are static |
| Browser, localhost, against a mock API         | See below                                                         |

Browser checks ran against a temporary stand-in for the backend: the three pages at 1920x1080, login at 1366x768, 1024x700 (dark) and 375x812, both toasts with countdown and redirect, the dead link state, a refused login. No horizontal overflow at 375. No canvas below 1024 px.

**Not verified:**

- Any real request with data. The developer's backend started on 2026-12-11 with these changes and answered 400 to an empty body on both new routes, so it boots. No request reached a database or a mail server.
- A real reset mail, the round trip from the mail to the new password, and the end of an older session on a live server.
- The two cookie lifetimes in a browser (tests cover them).
- Prefill by the browser's password manager, and whether Chrome offers to save the password after the in-app redirect. If it does not, add one `navigator.credentials.store` call after a successful login.
- 768 px, keyboard only pass, reduced motion, Firefox, Safari.
- Headline contrast at the brightest frame of the Scanner. The plan promised this check. The backing under the text is faint (35%, lowered by the user from 90%), so a bright line can cross the letters. Screenshots look readable, but no pixel was measured.
- Whether the browser updates its saved password after a reset. The two fields are `new-password`, but the form has no username field, which Chrome usually needs to know which saved login to update.

## Setup for the first live run

1. `backend/.env`: `APP_BASE_URL=http://localhost:3000`. With `SMTP_HOST` empty, the reset link prints in the backend terminal.
2. For a real mail: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`. A Gmail account needs an App Password (2-Step Verification). Port 465 uses TLS from the start; every other port of a remote server requires STARTTLS.
3. Restart the backend. **Everyone logs in again once**: older tokens carry no password version.
4. Test only with an account whose email is yours. The seeded addresses can belong to other people.

## Decisions

| Decision                                                                                                         | Reason                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reset link is a JWT signed with `HMAC(secret, "reset:" + [passwordHash, email])`, 15 minutes                     | No table and no SQL; the key changes on use, so the link works one time, and with the login email, so a link in an old mailbox dies                                                                                    |
| The login email follows the employee email, in one transaction with the audit row (added after the first report) | Without it a reset mail went to the old address. Only a real change of the employee email syncs: accounts that already differ stay as they are. Rows with hash `!` follow too, so the old address is not left reserved |
| Token after `#`, removed from the address bar once read                                                          | Stays out of server logs and `Referer`                                                                                                                                                                                 |
| Access tokens carry `pv`, an HMAC of the hash with another label, cut to 22 characters                           | A reset must end sessions: before this, a token renewed itself without end. `JwtStrategy` now reads the account on every guarded request of every module                                                               |
| Remember me: 7 day token with `rem`, `HttpOnly` cookie, never renewed                                            | The user chose the industry standard over saving the password in `localStorage`, which was first asked                                                                                                                 |
| Unticked login: cookie with no `maxAge`                                                                          | Ends with the browser, so the box means something on a shared computer. **This changes the old behavior**                                                                                                              |
| `autocomplete` is `username` and `current-password`                                                              | The browser prefills. **This reverses** the earlier `autocomplete="off"`                                                                                                                                               |
| Rows with hash `!` get no reset mail                                                                             | The user's decision: forgot password does not activate an employee                                                                                                                                                     |
| Two accounts whose emails differ only by case: no mail                                                           | The reset cannot know which one is meant                                                                                                                                                                               |
| Reset requests: 3 per email in 15 minutes, 300 per minute for the web server's address                           | Every request comes from the web server, so a tight address cap would block the whole company                                                                                                                          |
| Auth colors are new `--pms-auth-*` tokens                                                                        | The color hold stays for the rest of the app. Button and link are darker than the design for 4.5 to 1                                                                                                                  |
| Copy differs from the SVG                                                                                        | "If x has an account, ..." (never say whether it exists); "Use 8 to 16 characters." (login refuses more than 16); "instructions"; no dash in the toast text                                                            |
| Dashed circles dropped with the wavy lines                                                                       | The Scanner replaces both                                                                                                                                                                                              |

**For the senior developer to review:** the request was "frontend only" for Remember me, and the chosen design also changes the backend (token lifetime, login DTO, shared schema). The change also touches `components/ui/toast.tsx` (optional icon and countdown), exports `sameText` and `NO_SIGN_IN` from the employees service, and adds third party source to a public repository (`features/auth/components/scanner.tsx`, MIT plus Commons Clause, notice in the file: allowed inside an app, not to be redistributed on its own).

## Security audit

`security-auditor` review of the changed code in `backend`, `web`, and `shared-types`. No dependency or manifest changed. Overall: MEDIUM.

| #   | Rating             | Finding                                                                                                                                                                                     | Where                                          | State                                                                                    |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1   | MEDIUM             | A remembered token works up to 7 days. Logout only deletes the cookie, so a copied token stays valid until a password reset (CWE-613)                                                       | `auth.service.ts`, `sign-out.ts`               | Accepted with the plan. `REMEMBERED_SESSION_SECONDS` is the one constant                 |
| 2   | MEDIUM, older code | Editing an employee's email did not change `pms.users.email`, so a reset mail still went to the old mailbox, whose owner could take the account (CWE-640)                                   | `employee.service.ts` `update`                 | Fixed on 2026-12-11, tests added                                                         |
| 6   | MEDIUM             | Follows from fix 2: an HR administrator can set another account's email to their own, reset the password, and sign in as that person, administrators of the same company included (CWE-640) | `employee.service.ts` `update`                 | Accepted by the user. The audit row names the administrator, the old and the new address |
| 7   | LOW                | Nobody tells the account holder that the login email changed (CWE-778)                                                                                                                      | same                                           | Open: a notice to the old address, if wanted                                             |
| 3   | LOW                | A remote mail server on a port other than 587 could take the mail without TLS (CWE-319)                                                                                                     | `reset-mail.service.ts`                        | Fixed, test added                                                                        |
| 4   | LOW, older code    | Neither login nor reset looks at the employee status, so an inactive employee can still sign in (CWE-284)                                                                                   | `auth.service.ts`, `password-reset.service.ts` | Open, owner decision                                                                     |
| 5   | LOW                | Reset requests and refused reset links leave no log line; only a successful reset does (CWE-778)                                                                                            | `auth.controller.ts`, the two reset routes     | Open                                                                                     |

Checked with no finding: the email lookup is a bound parameter; the reset token is verified with `HS256`, a required end, and a key of its own; no password, token, or address is logged outside the localhost mail fallback; Next server function logging is off in `next.config.ts`; the Scanner source makes no network call.

Not checked: known advisories of `nodemailer` and the other installed packages (no audit command was run). Hardening for later: the app sends no `frame-ancestors` header, and the shared address cap of the reset request can be used up by one anonymous caller for a minute, as the login cap can.

## Dead ends

- A 90% backing under the headline read as a box when a line passed. Now 35%.
- The designer's dashboard SVG had a square header over a rounded card, which showed as a notch at the top left. Fixed in `public/login/floating-dashboard.svg`; ask the designer to clip the card in Figma.
- Disabling "Update Password" until the token was read made the button flash as disabled on load. Removed: a submit without a token gets the form message.
- Remember me first used `localStorage` for the password. Dropped by the user after asking what the industry does.

## Files

New: `backend/src/modules/auth/` (`services/account-keys.ts`, `services/password-reset.service.ts`, `services/reset-mail.service.ts`, `dtos/password-reset.dto.ts`, their specs, `strategies/jwt.strategy.spec.ts`, `auth.module.spec.ts`); `web/src/features/auth/` (components, hooks, and services of the two new pages, `scanner.tsx`, `auth-showcase.tsx`); `web/src/app/(auth)/forgot-password/`, `reset-password/`; `web/src/constants/auth-visual.ts`; `web/public/login/floating-dashboard.svg` (from the designer, used by the panel).

Changed: auth module (service, controller, strategy, module, login DTO, payload type), `common/rate-limit/`, `config/env.config.ts`, `employee.service.ts` (two exports), `shared-types` auth schema, web login page and form, session guard, session cookie, proxy, toast, auth layout, styles, docs, `backend/.env.example`.

The five design SVGs were in `web/images/`, never committed. The user had them deleted on 2026-12-11. Ask the designer for a new export to compare a screen.

## Open items

- The live checks listed under Not verified.
- Finding 4, and the notice of finding 7.
- Run the check below to find accounts that already differ. Decide row by row: seeded accounts may differ on purpose, and a bulk update would change how they log in.
- No way yet for an employee added on the Employees page to set a first password.
- Dev only warnings from Next on the panel picture (largest paint, one pixel of rounding). Left as is: loading it eagerly would also download it on phones.

## Login email follows the employee email

- **Employees module changed** (its owner should review): `update` loads the account when the email or the user type changes, refuses an address another account has (409 on `email`), and saves everything in one transaction. `EmployeeScope` gains `actorGuid`, set for administrators. `sameText` and `NO_SIGN_IN` are exported.
- The unique email of `pms.users` is `users_email_key`, the default name of the repository SQL (`schema/users.sql` and the 2026-11-24 migration declare it inline, and TypeORM runs with `synchronize: false`). Not read from a database. With another name, a same-moment duplicate would answer with the company, code, and email message.
- The unit tests show the order of the writes, not a real rollback.
- `pms.users.employee_id` is not unique. The application creates one account for an employee; if a second existed, only one would follow.
- Left as before: login by email is case sensitive, and a token already issued keeps the old `email` claim until it ends (no code authorizes by it).

Read-only check, for the developer to run:

```sql
SELECT u.id AS user_id, u.username, u.email AS login_email, e.email AS employee_email, e.company
FROM pms.users u
JOIN pms.employees e ON e.id = u.employee_id
WHERE lower(trim(u.email)) <> lower(trim(e.email))
ORDER BY e.company, u.id;
```

## Opening prompt

```
Continue the auth work in performance-management-system. Read AGENTS.md and
docs/handoffs/2026-12-11-login-and-password-reset.md first. The code is uncommitted on main.
Next: run the live checks of the reset round trip, Remember me, and an employee email change.
```
