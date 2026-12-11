# API Contracts

**System:** HRDotNet Performance (PMS)  
**Backend:** NestJS  
**Persistence:** PostgreSQL logical model  
**Status:** Proposed API contract baseline derived from the PRD and database design

## 1. Purpose and contract status

The supplied PRD describes user workflows, roles, validations and acceptance behavior, but it does not define a complete route catalogue, authentication provider, exact request/response schemas or API versioning policy. Therefore, this document establishes consistent contract rules and a proposed resource map. Endpoint paths and payload examples below are implementation proposals and require engineering review before being treated as final.

## 2. General API conventions

- Base path: `/swagger/v1` (proposed).
- Use JSON for request and response bodies unless a documented export/download endpoint requires another media type.
- Use UUID identifiers for resource IDs, consistent with the database design.
- Use ISO 8601 timestamps with timezone offsets for instants; use `YYYY-MM-DD` for company calendar dates.
- Use `snake_case` in database storage and choose one consistent public JSON convention. This proposal uses `camelCase`.
- Use pagination for collection endpoints.
- Apply authorization scope before search, filtering, aggregation, counting and pagination.
- Validate every request; never trust caller-provided actor identity or role.
- Return stable error codes and correlation IDs as specified in `error-handling.md`.
- Do not expose internal database entity structures directly.

## 3. Standard response envelopes

### Success

```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "status": "draft"
  },
  "meta": {
    "correlationId": "request-correlation-id"
  }
}
```

### Collection

```json
{
  "success": true,
  "data": [],
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "correlationId": "request-correlation-id"
  }
}
```

### Error

```json
{
  "success": false,
  "error": {
    "code": "BUSINESS_RULE_VIOLATION",
    "message": "The requested action is not available in the current state.",
    "details": [],
    "correlationId": "request-correlation-id"
  }
}
```

## 4. HTTP method semantics

| Method   | Intended use                                                           |
| -------- | ---------------------------------------------------------------------- |
| `GET`    | Read a resource or collection; no state mutation                       |
| `POST`   | Create a resource or execute a named workflow command                  |
| `PATCH`  | Partially update an editable resource                                  |
| `PUT`    | Replace a resource only where full replacement is explicitly supported |
| `DELETE` | Avoid for business records; use cancel lifecycle actions instead       |

Workflow transitions should use explicit action routes or command DTOs rather than allowing clients to set arbitrary `status` fields.

## 5. Proposed resource and route map

These routes are a suggested organization of PRD capabilities, not existing endpoints.

| Resource              | Proposed routes                                                                                                                                                                                                                                                                                                                                                                                                                                | Main actors                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Authentication        | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`                                                                                                                                                                                                                                                                                                                                                                  | Authenticated users                                                                            |
| Employees             | `GET /employees`, `GET /employees/:employeeId`                                                                                                                                                                                                                                                                                                                                                                                                 | HR; Manager within team scope                                                                  |
| Manager assignments   | `GET /manager-assignments`, `POST /manager-assignments`, `POST /manager-assignments/:id/cancel`                                                                                                                                                                                                                                                                                                                                                | HR                                                                                             |
| KPI templates         | `GET/POST /kpi-templates`, `GET/PATCH /kpi-templates/:id`, `POST /kpi-templates/:id/publish`                                                                                                                                                                                                                                                                                                                                                   | HR                                                                                             |
| Behavioral templates  | `GET/POST /behavioral-templates`, `GET/PATCH /behavioral-templates/:id`, `POST /behavioral-templates/:id/publish`                                                                                                                                                                                                                                                                                                                              | HR                                                                                             |
| Cycles                | `GET/POST /cycles`, `GET/PATCH /cycles/:id`, `POST /cycles/:id/validate`, `POST /cycles/:id/launch`, `POST /cycles/:id/schedule`, `POST /cycles/:id/cancel`                                                                                                                                                                                                                                                                                    | HR                                                                                             |
| Accomplishments       | `GET /cycles/:cycleId/accomplishments`, `GET /accomplishments/:id`, `PATCH /accomplishments/:id`, `POST /accomplishments/:id/submit`, `POST /accomplishments/:id/verify`, `POST /accomplishments/:id/return`                                                                                                                                                                                                                                   | Employee, eligible Manager, HR per policy                                                      |
| Evaluator assignments | `GET /assignments`, `GET /assignments/:id`, `PATCH /assignments/:id/response`, `POST /assignments/:id/submit`, `POST /assignments/:id/reopen`                                                                                                                                                                                                                                                                                                  | Assigned evaluator; HR for reopen                                                              |
| Evaluation results    | `GET /cycles/:cycleId/results`, `GET /evaluation-snapshots/:id`, `POST /cycles/:cycleId/finalize`, `POST /cycles/:cycleId/release`                                                                                                                                                                                                                                                                                                             | HR; scoped viewers                                                                             |
| Journals              | `GET /journal-entries`, `POST /journal-entries`, `GET /journal-entries/:id`                                                                                                                                                                                                                                                                                                                                                                    | HR/Manager within permitted scope                                                              |
| NTE                   | `GET/POST /nte-notices`, `GET /nte-notices/:id`, `POST /nte-notices/:id/issue`, `POST /nte-notices/:id/respond`, `POST /nte-notices/:id/close`, `POST /nte-notices/:id/cancel`, `POST /nte-notices/:id/read`                                                                                                                                                                                                                                   | HR; employee own response/read; Manager read-only team scope                                   |
| PIP                   | `GET/POST /pip-plans`, `GET /pip-plans/:id`, `GET /pip-plans/:id/history`, `POST /pip-plans/:id/weeks`, `POST /pip-plans/:id/activation`, `POST /pip-plans/:id/acknowledgement`, `POST /pip-plans/:id/close`, `POST /pip-plans/:id/cancel`, `PUT /pip-weeks/:id`, `PUT /pip-weeks/:id/progress`, `POST /pip-weeks/:id/return`, `POST /pip-weeks/:id/assess`, `POST/DELETE /pip-sources/:id/exclusion`, `POST /pip-sources/:id/referral-review` | HR and the current manager of the employee; the employee acknowledges and reports own progress |
| Operational goals     | `GET/POST /operational-goals`, `GET/PATCH /operational-goals/:id`, `POST /operational-goals/:id/progress`                                                                                                                                                                                                                                                                                                                                      | Employee, Manager, HR by scope                                                                 |
| Notifications         | `GET /notifications`, `POST /notifications/:id/read`, `GET/PATCH /notification-preferences`                                                                                                                                                                                                                                                                                                                                                    | Recipient                                                                                      |
| Reports               | `GET /reports/...`                                                                                                                                                                                                                                                                                                                                                                                                                             | Manager/HR by report scope                                                                     |

## 6. Request contract examples

### 6.1 Login

```json
{
  "identifier": "user@example.com",
  "password": "provided-secret",
  "rememberMe": false
}
```

`identifier` is an email or a username. `rememberMe` is optional: `true` gives a 7 day token that is never renewed, otherwise the token lasts 1 hour and can be renewed. The authentication implementation and exact credential fields must match the selected identity provider. Never log the password.

Every access token carries a version of the password. A token signed before the password changed answers 401 on every guarded route and on `POST /auth/refresh-token`.

#### Password reset

| Route                                | Body                                         | Answers                                                                                                                           |
| ------------------------------------ | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/password-reset-requests` | `{ "email" }`                                | 202 with the same words for every address. 400 for a text that is not an email. 429 after 3 requests of one address in 15 minutes |
| `POST /auth/password-resets`         | `{ "token", "password", "confirmPassword" }` | 200. 400 with field details for a bad body, 400 with no details for a link that is invalid, used, or expired                      |

The token comes from the mailed link `{APP_BASE_URL}/reset-password#token=...`. It lasts 15 minutes and works one time, and it stops working when the login email changes. An account with no password (an employee row that only keeps the user type) gets no mail.

`POST /employees/:id/update` with a new `email` also changes the login email of that employee, in the same transaction, and writes an audit row (`login_email_changed`). It answers 409 on `email` when another account of any company has the address.

### 6.2 Create KPI accomplishment draft

```json
{
  "remarks": "Optional employee remarks",
  "actuals": [
    {
      "indicatorId": "uuid",
      "actualValue": 0
    }
  ]
}
```

Rules: actuals must reference indicators in the participant's frozen KPI template; values must be finite and nonnegative; zero is valid. Actor and employee ownership come from the authenticated principal and authorized participant relationship.

### 6.3 Submit accomplishment

```json
{
  "correctionReason": "Required only when the workflow is a correction/resubmission"
}
```

The service must validate evaluation period, completeness and current state. Preserve prior submitted versions.

### 6.4 Verify or return accomplishment

```json
{
  "decision": "verified"
}
```

For return:

```json
{
  "decision": "returned",
  "reason": "Please correct the reported actual for the specified indicator."
}
```

The eligible manager is resolved from server-side current scope. A return requires a reason.

### 6.5 Submit assessment response

```json
{
  "answers": [
    {
      "questionId": "uuid",
      "value": 4
    },
    {
      "questionId": "uuid",
      "value": "Example narrative response"
    }
  ]
}
```

Validate each answer against the frozen question type and requiredness. A multiple choice or dropdown answer is one `optionId`; a multi select answer is `optionIds`, each listed option at most once; a title and description block takes no answer. A behavioral template question may carry a `description` (at most 2000 characters). Rating values must be 1–5 or configured Not Observed. Submitted responses lock.

### 6.6 Finalize and release

Finalization and release are separate commands. The client must not set `finalizedAt`, `releasedAt`, scores or evidence directly.

```json
{
  "reason": "Optional administrative note where policy requires"
}
```

The service calculates and freezes the evidence snapshot. Release is allowed only after successful finalization and visibility checks.

### 6.7 NTE response

```json
{
  "explanationText": "Employee explanation"
}
```

One response is allowed while the notice remains open, including after the deadline. The service determines notice ownership and state.

**202 Files read fields (existing routes, 2026-12-04):**

| Route                                              | Added field               | Meaning                                                                     |
| -------------------------------------------------- | ------------------------- | --------------------------------------------------------------------------- |
| `GET /nte-employees`                               | `managerName`             | The performance manager of today, or `null`                                 |
| `GET /journal-entries`, `GET /journal-entries/:id` | `authorName`, `cycleName` | Names of the author and of the related cycle of the same company, or `null` |

### 6.8 PIP week assessment

```json
{
  "verifiedActual": 0,
  "remarks": "Assessment remarks",
  "missedReason": "Required when no update was submitted"
}
```

The client sends no outcome: the service derives it (Pip-010). With no submitted update the outcome is `missed` and `missedReason` is required; otherwise `met` or `not_met` from `verifiedActual` against the week target and direction. `verifiedActual` is always required, and 0 is a real value: a missing value is never read as zero. The service validates assessor authority, the week end date, and that the week is not assessed yet. A closure sends only `completionNote`: the outcome follows the latest assessed week of each follow-up chain (Pip-011, Pip-012).

### 6.9 PIP list summaries

`GET /pip-plans` returns an array of plans in the caller's existing scope.
Each row also includes `totalWeeks`, `assessedWeeks`, `periodStart`,
`periodEnd`, `referralCount`, and `hasWeekAwaitingAssessment`.

Staff can find a selected employee's released KPI evaluations with
`GET /pip-plans/enrollment-evaluations?employeeId=<guid>`. The endpoint
returns `{ snapshotId, name }[]`, using the same company and team scope as
manual enrollment. `POST /pip-plans` returns the created draft, including its ID.

`PUT /pip-plans/:id/planning` saves title, enrollment reason and the complete
proposed weekly schedule in one transaction for Draft and Awaiting Planning.
Send `expected` with the state, title, reason and all week IDs and update timestamps
from the last read. Each proposed entry is `{ weekId, week }`, with a null ID for
a new week. A stale or locked plan returns 409. Existing assessments, progress and
follow-up dependencies protect weeks from removal. Active plans add sections through
the existing `POST /pip-plans/:id/weeks` route. Staff plan detail includes evaluation
and frozen indicator labels when available.

The dates are YYYY-MM-DD or null when the plan has no weeks. Assessments
count by week. Referrals count source rows. The awaiting-assessment flag is
true for an active plan with an unassessed week whose end date is on or before
today in Manila. Employee-view field redactions apply as before.

### 6.10 Role dashboard

`GET /dashboards/me?from=YYYY-MM-DD&to=YYYY-MM-DD` returns the dashboard of the
signed-in account. Both days are required, `from` must not be after `to`, and an
unknown key is a 400. The account decides the company, the person, the team, and
the `view` (`hr`, `manager`, or `employee`): no request field does. An account with
no company gets 403, and a person with no employee GUID gets zeros.

The body holds `metrics` (four cards), `goalStatus`, `reviewStatus`, `progress`
(departments, team plan states, or own parts), `nextActions` and `deadlines`
(three at most each). The period limits the cards and charts to cycles whose
window touches it; the two work lists ignore it. A finished cycle outside the period
is not read at all, and a manager or employee reads only their own work and team. A manager and HR receive the
name and code of the person an action is about. An employee receives no name.
No evaluator name and no score is sent. The schema is `dashboardDtoSchema` in
`@pms/shared-types`.

### 6.11 Reports

`GET /reports/options` returns the choices of the filter dialogs. `GET /reports/{reportId}` returns one
report as a table. The ids are `evaluation-summary`, `kpi-achievement`, `goal-progress`,
`cycle-completion`, `behavioral-assessment`, `accomplishment-verification`, `improvement-plans`,
`notices-to-explain`, `journal-coaching`, and `performance-trends`; any other is a 404. Every report
takes `from`, `to`, and `asOf` (YYYY-MM-DD, `from` not after `to`) and the filters of that report
only; an unknown key is a 400. Only an HR administrator (the company) and a manager (the current
team) read reports; other roles get 403. The company comes from the account.

The answer holds `columns`, `rows`, `summary`, the applied `filters` in words, and `isOverLimit`
(more than 2,000 rows send none). The schemas are `reportQuerySchema(reportId)`, `reportTableSchema`,
and `reportOptionsSchema` in `@pms/shared-types`.

The web server makes the files from that answer: `GET /reports/{reportId}/pdf` and
`GET /reports/{reportId}/csv`, both `Cache-Control: no-store`.

### 6.12 KPI goal template description

Create and update of a KPI goal template require `description` (1 to 2000 characters). A saved draft
with an empty description must get one at its next save.

The template tree (`GET /kpi-goals/{templateId}`) and the accomplishment detail return `sortOrder`
(integer or null) on each indicator, and list the indicators in that order. The request does not send
it: the position in the `indicators` array decides.

## 7. Pagination and filtering

Suggested query parameters:

- `page`: 1-based page number.
- `pageSize`: bounded page size.
- `search`: text search.
- `status`: allowed lifecycle state.
- `companyId`: accepted only if validated against authenticated company membership; preferably derive active company from context.
- `employeeId`, `cycleId`, `fromDate`, `toDate`: accepted only after scope validation.
- `sortBy`, `sortOrder`: allowlisted fields and directions only.

Do not accept arbitrary SQL column names or unbounded page sizes.

## 8. Workflow contract rules

- The server derives actor identity and role.
- The server verifies company scope and record ownership on every command.
- State transitions are explicit commands, not arbitrary status updates.
- Commands validate lifecycle state and preconditions.
- Commands that can be retried accept idempotency keys in a header such as `Idempotency-Key` (proposed).
- Stale updates return a conflict response.
- Mutations return the resulting resource state or a stable operation result.
- No success response is sent before transaction commit.
- Notification delivery failure does not roll back a committed business event; it is retried through durable delivery handling.

## 9. Authorization summary

| Operation                          | Employee                     | Manager                                     | HR Administrator                     |
| ---------------------------------- | ---------------------------- | ------------------------------------------- | ------------------------------------ |
| Read own released result           | Yes                          | Own result if applicable                    | Authorized scope                     |
| Read another employee result       | No                           | Permitted team scope                        | Authorized scope                     |
| Submit own KPI actual              | Yes                          | Only if also the subject and policy permits | Administrative workflow only         |
| Verify accomplishment              | No                           | Eligible current manager                    | As explicitly authorized             |
| Submit evaluator response          | Exact assignment only        | Exact assignment only                       | Not as another evaluator             |
| Reopen submitted assessment        | No                           | No                                          | Yes, with reason/impact confirmation |
| Issue/close/cancel NTE             | No                           | No                                          | Yes                                  |
| Respond to own NTE                 | Yes, one response while open | No                                          | Administrative access as approved    |
| Submit own PIP progress            | Yes                          | No, unless also employee actor              | Administrative workflow              |
| Assess team PIP week               | No                           | Permitted team scope                        | Authorized scope                     |
| Publish templates/finalize/release | No                           | No                                          | Yes                                  |

## 10. Contract versioning and compatibility

- Version public APIs under a stable prefix.
- Add optional response fields compatibly where possible.
- Treat breaking request/response changes as a versioning decision.
- Keep DTOs separate from database entities.
- Document deprecated fields and removal windows.
- Keep PRD requirement references in endpoint tests and API documentation.

## 11. Open API decisions

Before implementation is considered contract-complete, approve: authentication provider and claims, exact route names, public JSON casing, pagination limits, error code catalogue, idempotency header/storage semantics, export formats, file upload/download strategy, report filters, API versioning policy and HRDotNet integration contract. The PRD explicitly excludes HRDotNet write-back from current scope.
