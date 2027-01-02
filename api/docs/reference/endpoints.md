# Endpoint reference

Last updated: 28-12-2026

Readable summary of `openapi.yaml`, the approved contract (schemas, examples,
errors and permissions per operation live there). All paths are under
`/api/v1/`. The public catalog (`/api/v1/public/*`, `catalog` app, ADR 0016)
has its own contract, `api/contract/catalog/v1/openapi.yaml`, and is not
listed here. Unless noted:

- **Auth**: session cookie; unsafe methods send `X-CSRFToken`.
- **Permission**: owner only. Every query is scoped to the authenticated user
  and another user's id answers `404 not_found` (SR-1).
- **Errors**: RFC 9457 with a stable `code` (`conventions.md`). `401` and `429`
  apply to every authenticated endpoint and are not repeated below. While
  the sensitive data consent is withdrawn, the create and update of habits,
  logs, sessions, stopwatch runs, backlog stages, items and order, and
  metric readings answer `422 sensitive_consent_required` (flow 05);
  deletions do not.
- **Pagination**: `page` = page number (`page`, `page_size`, max 100);
  `cursor` = cursor (`cursor`, `limit`, max 200); `none` = unpaginated.

## Contents

<!-- toc -->
- [Meta](#meta)
- [Auth](#auth)
- [Account](#account)
- [Categories](#categories)
- [Habits](#habits)
- [Logs](#logs)
- [Aggregated views](#aggregated-views)
- [Vision](#vision)
- [Tasks](#tasks)
- [Routines](#routines)
- [Savings plans](#savings-plans)
- [Goals](#goals)
- [Sync](#sync)
- [Calendar integration](#calendar-integration)
- [Focus](#focus)
- [Stopwatch](#stopwatch)
- [Gamification](#gamification)
- [Notifications and milestones](#notifications-and-milestones)
- [Reports](#reports)
- [Rate limit scopes](#rate-limit-scopes)
<!-- tocstop -->

## Meta

| Method | Path | Auth | Pagination | Purpose | Main error codes |
|---|---|---|---|---|---|
| GET | `/health` | none | none | Liveness, no sensitive data | |
| GET | `/meta/enums` | none | none | Units, frequencies, habit kinds, link types, moments, currencies, milestone thresholds by unit, locales, themes, notification types, limits (habits, own subcategories and labels per user, title, description, note, reminders and sync sizes), gamification settings (freeze price and maximum), privacy policy version for signup, the guide and legal page URLs per locale (`links`) and the support mailbox (`support_email`) for the app layout and sign-in screens | |

## Auth

`/auth/csrf` and `/auth/restore` are Mikairo views (RFC 9457 errors). Every other path is served by django-allauth
headless (`browser` client, mounted at `/api/v1/auth/`), with allauth's own
envelope instead of RFC 9457 (`conventions.md`, "Authentication").

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/auth/csrf` | none | CSRF cookie and token |
| GET | `/auth/browser/v1/config` | none | Enabled login methods |
| POST | `/auth/browser/v1/auth/signup` | none | Register (no enumeration; records consent) |
| POST | `/auth/browser/v1/auth/login` | none | Login; verified email required; progressive lockout; an account pending deletion answers `409 account_pending_deletion` with `purge_after` (RFC 9457) |
| GET | `/auth/browser/v1/auth/session` | session | Current session |
| DELETE | `/auth/browser/v1/auth/session` | session | Logout |
| GET, POST | `/auth/browser/v1/auth/email/verify` | none | Inspect and confirm a verification key |
| POST | `/auth/browser/v1/auth/email/verify/resend` | none | Resend verification of the pending flow |
| POST | `/auth/browser/v1/auth/password/request` | none | Recovery email, same answer for unknown emails |
| GET, POST | `/auth/browser/v1/auth/password/reset` | none | Inspect key and set the new password |
| POST | `/auth/browser/v1/account/password/change` | session | Change password |
| POST | `/auth/browser/v1/auth/reauthenticate` | session | Recent authentication, needed by `DELETE /me` and `POST /me/email-change` |
| POST | `/auth/browser/v1/auth/provider/redirect` | none | Start Google login (form post) |
| GET | `/auth/browser/v1/auth/provider/signup` | none | The pending Google sign up: the name and the email the account will take |
| POST | `/auth/browser/v1/auth/provider/signup` | none | Complete the first Google login with the consent fields (Law 1581) |
| GET | `/auth/accounts/google/login/callback/` | none | Google login callback; an account pending deletion returns to the PWA with `error=account_pending_deletion` |
| GET, DELETE | `/auth/browser/v1/auth/sessions` | session | List sessions, end the others (SR-8) |
| GET | `/auth/restore` | pending restore in the session | `purge_after` of the account pending deletion that just signed in (`account_restore_unavailable`) |
| POST | `/auth/restore` | pending restore in the session | Cancel the deletion, reactivate the account and sign in; answers `User` (`account_restore_unavailable`) |
| DELETE | `/auth/restore` | none | Keep the deletion: drop the pending restore (idempotent `204`) |

The pinned allauth (65.23.2) also serves `account/providers`,
`auth/provider/token`, `auth/code/confirm` and the phone endpoints. The frontend
does not use them in the MVP; the phone and code ones stay inactive because
login is by email and password only. Its `account/email` answers `404`: it asks
for no recent reauthentication and an unconfirmed address there could already
sign in, so the email changes through `/me/email-change`.

## Account

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/me` | none | Current user, with the week start history (`week_starts`), the accepted privacy policy (`privacy_policy_version`, `privacy_policy_current`), the email waiting for its confirmation (`pending_email`) and the photo address (`photo_url`), both null when there is none | | |
| PATCH | `/me` | none | Name, locale, timezone, week start day (from the first such day on or after today, flow 04), theme, sensitive data consent, birth date, onboarding completion (`onboarding_completed`, refused while a step is missing), device alert preferences (`notify_focus_phase_end`, `notify_reports`), default focus preset (`default_focus_preset`, flow 16) | `validation_error`, `stale_update`, `age_below_minimum`, `onboarding_incomplete` | R1, R12, R31 |
| GET | `/me/onboarding-answers` | none | The six onboarding answers, null until answered | | |
| PATCH | `/me/onboarding-answers` | none | Save answers, one or more per call (flow 03) | `validation_error` | |
| DELETE | `/me` | none | Delete the account: recent reauthentication (the password, or a Google sign-in for an account without one) plus `confirm_email`; purge after the grace period; throttled by `account_delete` (3 per hour, `DELETE` only) | `reauthentication_required`, `confirmation_mismatch` | |
| POST | `/me/email-change` | none | Ask for a new email (flow 04): recent reauthentication; `202` sends a 24 h link to the new address and replaces an earlier one; the account keeps its email until it is confirmed; a registered address gets a notice instead and the answer is the same | `reauthentication_required`, `validation_error` | |
| DELETE | `/me/email-change` | none | Cancel the pending change (idempotent) | | |
| POST | `/me/email-change/confirm` | none | Confirm with the `key` of the link, only from the signed-in account that asked; the previous address stops signing in and gets a notice | `email_change_unavailable` | |
| GET | `/me/photo` | none | The user's own photo, a 256 px square WebP | `not_found` | |
| PUT | `/me/photo` | none | Set the photo (multipart field `photo`: JPG, PNG or WebP, up to 900 KB and 4096 px per side), cropped at the centre and re-encoded without metadata | `validation_error`, `payload_too_large` | |
| DELETE | `/me/photo` | none | Remove the photo (idempotent) | | |
| POST | `/me/privacy-acceptance` | none | Accept the privacy policy in force (`version`, flow 05) | `validation_error` | |
| POST | `/me/export` | none | Request an export (asynchronous, `Idempotency-Key`); `202` with a new job, `200` with the pending one; an `export_ready` notice when ready | `idempotency_key_required` | |
| GET | `/me/exports/latest` | none | The newest export as JSON, any status (`ready` past `expires_at` reads `expired`), for the export card after a reload | `not_found` | |
| GET | `/me/exports/{id}` | none | `202` status while pending, `200` ZIP when ready, `410` after 72 h | `not_found`, `export_expired` | |

## Categories

| Method | Path | Pagination | Purpose | Main error codes |
|---|---|---|---|---|
| GET | `/life-areas` | none | The eight fixed areas, ordered, names in both languages | |
| GET | `/life-areas/tree` | none | Areas, categories and subcategories (factory, then the user's own "Otro"), with allowed units, search keywords in both languages (factory rows only) and one suggestion per unit (R21, R22, R25) | |
| POST | `/subcategories` | | Create an "Otro" subcategory: one word, polarity fixed, every unit allowed | `validation_error` (field code `name_invalid_characters`), `subcategory_name_taken`, `subcategory_limit_reached` (30 live) |
| PATCH | `/subcategories/{id}` | | Rename one of the user's own; the key is checked again | `validation_error`, `not_found`, `subcategory_name_taken` |
| DELETE | `/subcategories/{id}` | | Soft delete; refused while an active habit uses it | `not_found`, `subcategory_in_use` |
| GET | `/labels` | page | The user's labels by name key, with live habit counts (R23) | |
| POST | `/labels` | | Create (letters and spaces, 1 to 30); a taken key returns `existing_id` | `validation_error` (field code `name_invalid_characters`), `label_name_taken`, `label_limit_reached` (50 live) |
| PATCH | `/labels/{id}` | | Rename; the key is checked again | `not_found`, `label_name_taken`, `stale_update` |
| DELETE | `/labels/{id}` | | Soft delete; its habits lose the label, nothing else changes | `not_found` |

## Habits

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/habits?status=&kind=&category=&area=&subcategory=&label=&link_type=&timed=&search=` | page | List; `category` is a tree key such as `health.physical`; `timed=true` lists the stopwatch habits (free, unit or extra unit `minutes`) | | |
| POST | `/habits` | | Create in a subcategory, with unit, horizons (minimum and target per period), schedule, labels, reminders and an optional `goal` (required for calendar habits; a linked habit's horizon is the goal's period, flow 13) (flow 06); `frequency` is required for free habits and ignored for calendar ones, due on the days of their series (`follows_calendar`, R14); before onboarding ends the subcategory must be in the chosen areas and intent (field codes `area_not_chosen`, `polarity_not_chosen`, flow 03); `Idempotency-Key`, so a retry answers the stored result | `validation_error`, `idempotency_key_required`, `habit_limit_reached` (100 live, archived included), `habit_title_taken`, `month_day_confirmation_required`, `calendar_connection_required`, `calendar_series_invalid`, `calendar_series_taken`, `goal_branch_mismatch`, `goal_not_open` | R3, R4, R6 |
| GET | `/habits/{id}` | | Detail | `not_found` | |
| PATCH | `/habits/{id}` | | Update; rule fields scheduled from the next period (`scheduled_config`); relink a calendar habit to another series (its link type never changes, and its frequency fields are ignored); title, labels and reminders apply at once; changing `goal` replaces the current horizon (the cut one closes `dropped`), unlinking starts a new 30-day one, a calendar habit cannot unlink, and once its goal's period started a habit feeding a process metric cannot leave it | same as create, `stale_update`, `habit_feeds_metric` | R6, R14 |
| DELETE | `/habits/{id}` | | Soft delete | `not_found` | |
| POST | `/habits/{id}/archive` | | Freeze the habit: it leaves Today, refuses logs and sessions (`habit_archived`), is not evaluated and frees its calendar series; streaks are kept | `not_found` | R7 |
| POST | `/habits/{id}/unarchive` | | Resume from the local day of the call; archived days are never evaluated; a calendar habit whose series another active habit took comes back unlinked and flagged | `not_found` | R7, R14 |
| GET | `/habits/{id}/stats?period=week\|month\|quarter&anchor=` | none | Stats of a range; each point carries `extra_value`, the extra unit total (null without one) | `validation_error` | R3 to R5 |
| GET | `/habits/{id}/history?from=&to=` | page | Closed `PeriodResult`s of every horizon, newest first | | R3, R6 |
| GET | `/habits/{id}/reminders` | page | List reminders | | |
| POST | `/habits/{id}/reminders` | | Add a reminder (max 10) | `validation_error` | |
| PATCH | `/reminders/{id}` | | Update a reminder | `stale_update` | |
| DELETE | `/reminders/{id}` | | Delete a reminder | `not_found` | |

## Logs

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/logs?from=&to=&habit=` | cursor | List (range required, max 366 days) | `validation_error`, `invalid_cursor` | |
| POST | `/logs` | | Create with the client UUID; replay answers `200` | `day_already_logged`, `habit_tracked_by_sessions`, `habit_archived` | R1, R3, R4, R13, R16 |
| PATCH | `/logs/{id}` | | Edit; re-evaluates closed periods | `stale_update`, `day_already_logged`, `habit_archived`, `habit_tracked_by_sessions` | R3, R5, R13 |
| DELETE | `/logs/{id}` | | Tombstone | `not_found` | R13 |

## Aggregated views

One call per screen; all computed in the user's timezone.

| Method | Path | Purpose | Rules |
|---|---|---|---|
| GET | `/today?date=` | Active habits due or loggable today with the period's progress against minimum and target (archived habits never appear; each line carries `routine`, its list of the day (flow 23), and each summary what the log sheet needs: `currency`, `extra_unit`, `repeatable`, `serving`, `moments`, `start_date`), today's linked calendar blocks, the tasks due that day (and, for today, the late ones and those done today), week header, the seven days of the week (`week_days`), summary, wallet. `date` goes up to the end of the current week, or tomorrow when the week ends today | R3, R4, R5, R10, R12 |
| GET | `/week?start=` | Grid of habits by day with counters; an "X times" or quarterly habit has its `times` met of those required, and `closed_times` once its period closes; `times_result` says how each of its days counts in the share of that day, and `occurs` whether a habit has anything in the week | R2, R3, R12 |
| GET | `/calendar/month?year=&month=` | Compliance of each day, and the status of each habit on each day (`habits`), so the client filters without asking again, with the `closed_times` of the counted periods that closed in the month, how each day of a counted form counts in the share of that day (`times_results`), the amount logged each day (`values`) and whether the habit has anything in the month (`occurs`). `weeks` holds the weeks with a day in the month and, per habit, its days and times met in each, counting only the days of the month | R3, R4, R12 |
| GET | `/calendar/days/{date}` | Day detail: habits, logs, sessions, events | |
| GET | `/calendar/days/{date}/habits/{id}` | One habit on a day, as its line of `/today`, archived habits included; `not_found` before its start; `date` goes as far as in `/today` | R3, R4, R5 |
| GET | `/calendar/trend?period=week\|month&date=` | Due days met per habit in the last 8 weeks or 6 months, plus the times of its counted periods that closed in each, and in the same days of the period before; `date` from 2020 to the end of the current period | R3, R4, R12 |

## Vision

Flow 21. Online only (R30); pulled by sync as `vision`, `objective` and
`checkpoint`. The hourly job closes ended checkpoints and writes
`checkpoint_window_open` and `checkpoint_unplanned`. Every write but a
deletion answers `sensitive_consent_required` while that consent is withdrawn.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/visions` | none | The years with a vision, newest first | | R32 |
| GET | `/visions/{year}` | none | The vision with its objectives, checkpoints, goals and habit ids | `not_found` | R32 |
| PUT | `/visions/{year}` | | Create it (`201`) or edit its title and phrase; without `title` the saved one stays | `validation_error`, `vision_year_invalid` | R32 |
| PUT, DELETE | `/visions/{year}/cover` | | Set (multipart `image`) or remove the cover | `validation_error`, `payload_too_large`, `vision_year_closed` | |
| GET | `/visions/{year}/overview` | none | The year at a glance: progress against the pace, what needs a decision, the next three dates and the areas (flow 28) | `not_found` | R32 |
| GET | `/visions/{year}/balance` | none | The balance of the year: achieved, dropped, open, checkpoints, areas and what was learned (flow 28) | `not_found` | R38 |
| PUT | `/visions/{year}/balance` | | Write `{learned}`, from 1 December to 31 March | `validation_error`, `balance_closed` | R38 |
| POST | `/objectives/{id}/carry` | | Take an open objective to the next year `{target, deadline}`; `Idempotency-Key` | `validation_error`, `balance_closed`, `objective_not_active`, `objective_already_carried`, `objective_limit_reached` | R38 |
| GET | `/visions/{year}/plan?quarter=` | none | Each objective with its checkpoints of the quarter and what each has: goal, tasks, routine and savings (flow 26) | `not_found`, `validation_error` | R33 |
| GET | `/vision-reviews/current` | | The quarterly review that can be done now and how far it is, or null (flow 25) | | R38 |
| GET | `/visions/{year}/reviews/{quarter}` | none | The review of a closed quarter | `not_found`, `review_not_open` | R38 |
| PUT | `/objectives/{id}/reviews/{quarter}` | | Decide about an objective `{decision, missing, target_period_start, note}` | `validation_error`, `review_not_open`, `review_closed`, `objective_not_active`, `objective_not_met` | R38 |
| POST | `/visions/{year}/objectives` | | Create an objective with its measure and checkpoints; `Idempotency-Key` | `validation_error`, `vision_year_invalid`, `objective_limit_reached`, `checkpoint_period_invalid`, `checkpoint_period_taken` | R32, R33 |
| GET, PATCH | `/objectives/{id}` | | Read or edit while active | `validation_error`, `stale_update`, `objective_not_active`, `objective_limit_reached`, `objective_in_use`, `vision_year_closed` | R32 |
| DELETE | `/objectives/{id}` | | Without an active goal or a calendar habit | `objective_in_use`, `vision_year_closed` | R32 |
| POST | `/objectives/{id}/move` | | Take a card to a column of the board, before another one or last `{status, before}`; answers the vision. `achieved` only when it is met (flow 27) | `validation_error`, `objective_limit_reached`, `objective_not_met`, `vision_year_closed` | R32 |
| GET | `/objectives/{id}/progress` | none | Its habits, goals, tasks, savings and last record, only to read (flow 27) | | R32 |
| POST | `/objectives/{id}/achieve`, `/drop`, `/reopen` | | Change its state; `/achieve` only when it is met | `validation_error`, `objective_limit_reached`, `objective_not_met`, `vision_year_closed` | R32 |
| GET, POST | `/objectives/{id}/readings` | none | List or record values, one per day; the one that reaches the target achieves the objective | `validation_error`, `objective_not_active`, `objective_computed`, `vision_year_closed` | R32 |
| DELETE | `/objective-readings/{id}` | | Remove a value | `objective_not_active`, `vision_year_closed` | |
| POST | `/objectives/{id}/images` | | Add an image (multipart `image`, `title` and `description`, all mandatory), up to three | `validation_error`, `payload_too_large`, `image_limit_reached`, `vision_year_closed` | |
| GET, PATCH, DELETE | `/vision-images/{id}` | | The WebP bytes, its title and description (only an image of an objective, never left empty), or remove it | `validation_error`, `not_found`, `vision_year_closed` | |
| POST | `/objectives/{id}/checkpoints` | | Add a half-year, a quarter or a month | `validation_error`, `objective_not_active`, `checkpoint_period_invalid`, `checkpoint_period_taken` | R33 |
| POST | `/objectives/{id}/checkpoints/bulk` | | Add several at once, all or nothing | `validation_error`, `objective_not_active`, `checkpoint_period_invalid`, `checkpoint_period_taken` | R33 |
| PATCH, DELETE | `/checkpoints/{id}` | | Until its period ends; the only one of a quarter or a month is not deleted | `validation_error`, `checkpoint_closed`, `checkpoint_required`, `objective_in_use` | R33 |

`POST /goals`, `POST /habits` and `PATCH /habits/{id}` take `checkpoint`
(`checkpoint_not_open`, `checkpoint_not_plannable`, R34).

## Tasks

Flow 22. Edited online; only the tick works offline (R30). Pulled by sync as
`task_stage` and `task`. Every write answers the whole list. Once the period
is over or the objective is not active they answer `tasks_closed`; before the
planning window of a checkpoint, `checkpoint_not_open` with `opens_on`; a
checkpoint that became a goal answers `checkpoint_not_plannable` and a
sub-goal `tasks_need_parent_goal`.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET, POST | `/checkpoints/{id}/tasks`, `/goals/{id}/tasks` | none | Sections and tasks in order, or add a task `{title, description, stage, due_date}` | `validation_error`, `task_limit_reached`, `tasks_closed`, `checkpoint_not_open` | R35 |
| POST | `/checkpoints/{id}/task-stages`, `/goals/{id}/task-stages` | | Add a section `{title}` | `validation_error`, `task_limit_reached`, `tasks_closed`, `checkpoint_not_open` | R35 |
| PUT | `/checkpoints/{id}/tasks/order`, `/goals/{id}/tasks/order` | | The whole order, every id once | `validation_error`, `tasks_closed`, `checkpoint_not_open` | |
| POST | `/checkpoints/{id}/tasks/move` | | Bring pending tasks of the same objective, without their date | `validation_error`, `task_limit_reached`, `tasks_closed`, `checkpoint_not_open` | R35 |
| PATCH, DELETE | `/tasks/{id}` | | Edit `{title, description, stage, due_date, done}` or delete | `validation_error`, `tasks_closed`, `checkpoint_not_open` | R35 |
| PATCH, DELETE | `/task-stages/{id}` | | Rename, or delete and keep its tasks | `validation_error`, `tasks_closed`, `checkpoint_not_open` | |

## Routines

Flow 23. Edited online; only the marks work offline (R30). Pulled by sync as
`routine` (a version with its lists) and `routine_mark`. A sub-goal answers
`routine_needs_parent_goal`.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/checkpoints/{id}/routine?week=`, `/goals/{id}/routine?week=` | none | The lists in force that week, its marks, the change that waits, from which day a save applies and the routine to copy | `not_found` | R37 |
| PUT | `/checkpoints/{id}/routine`, `/goals/{id}/routine` | | Save the whole typical week `{lists}` | `validation_error`, `routine_limit_reached`, `routine_closed`, `checkpoint_not_open`, `checkpoint_not_plannable` | R33, R37 |
| POST | `/checkpoints/{id}/routine/copy`, `/goals/{id}/routine/copy` | | Start with the last lists of `{goal}` or `{checkpoint}` | `validation_error`, `routine_closed` | R37 |

## Savings plans

Flow 24. Plans are edited online; movements are also recorded offline (R30).
Pulled by sync as `savings_plan` (without the numbers of the day) and
`savings_movement`. The changes of a plan answer the whole list of its
objective.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET, POST | `/objectives/{id}/savings-plans` | none | The plans with their numbers of today and what each open checkpoint would expect; create one, with `fill_checkpoints` (`Idempotency-Key`) | `validation_error`, `savings_not_available`, `objective_computed`, `savings_limit_reached`, `objective_not_active`, `vision_year_closed` | R36 |
| POST | `/objectives/{id}/savings-plans/preview` | | The numbers of a plan without saving it | As creating, `vision_year_closed` | R36 |
| POST | `/objectives/{id}/savings-plans/checkpoints` | | The open checkpoints take the proposed amounts | `objective_not_active`, `vision_year_closed` | R36 |
| PATCH, DELETE | `/savings-plans/{id}` | | Edit, or delete with its movements | `validation_error`, `objective_not_active`, `vision_year_closed` | R36 |
| GET, POST | `/savings-plans/{id}/movements` | none | List, or record a contribution or a withdrawal (`Idempotency-Key`); the one that reaches the target achieves the objective | `validation_error`, `savings_balance_negative`, `objective_not_active`, `vision_year_closed` | R36 |
| PATCH, DELETE | `/savings-movements/{id}` | | Correct or remove one | `validation_error`, `savings_balance_negative`, `objective_not_active`, `vision_year_closed` | R36 |

## Goals

Flows 13 and 14. Online only (R30); pulled by sync as `goal`, `goal_metric`
and `metric_reading`. The hourly evaluation job recomputes open goals and
closes those whose closing window (3 days after the deadline) ended, with a
`goal_closed` notification.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/goals?horizon=&period_start=&status=` | none | Parent goals with sub-goals, metrics and linked habit ids, progress against the expected pace (`expected_pct`) and closing (`closing_ends_on`, `coins`, `rescheduled_to`), and what each one is for in its quarter (`quarter`: the quarterly objective above it or the quarter checkpoint of its `objective`); without filters, the live goals of the current periods; with `status` (repeatable), those of every period, newest first | `validation_error` | R26 |
| POST | `/goals` | | Create a parent goal (current or next period of its horizon, up to 3 per period, optional `category`, and `parent` one horizon above or the `objective` it is for) or a sub-goal (`subgoal_of`, a category of its area), with 1 to 5 metrics and optional habits; `rescheduled_from` replaces a failed goal with the `subgoals` it brings and moves their habits, all or nothing; optional `Idempotency-Key` | `validation_error`, `goal_period_invalid`, `objective_not_active`, `goal_creation_locked`, `goal_parent_invalid`, `subgoal_category_invalid`, `goal_limit_reached`, `goal_branch_mismatch`, `goal_not_open`, `goal_not_reschedulable`, `habit_feeds_metric`, `idempotency_key_reused`, `sensitive_consent_required` | R24, R26 |
| GET | `/goals/locks` | none | Horizons locked by an unpaid penalty and their repurchase price | | |
| GET | `/goals/{id}` | | One parent goal; a sub-goal id answers its parent | `not_found` | |
| PATCH | `/goals/{id}` | | Texts while open; the deadline only later once started; the category, a sub-goal's before start; the `objective` of a month or a week, or null (R34) | `validation_error`, `objective_not_active`, `goal_started`, `goal_not_open`, `subgoal_category_invalid`, `goal_branch_mismatch`, `stale_update`, `sensitive_consent_required` | R26 |
| DELETE | `/goals/{id}` | | Only before the period starts; unlinks its free habits | `goal_started`, `goal_has_calendar_habits` | R26 |
| POST | `/goals/{id}/metrics` | | Add an outcome or process metric (max 5; plan progress waits for backlogs) | `validation_error`, `goal_limit_reached`, `goal_not_open`, `sensitive_consent_required` | |
| POST | `/goals/{id}/close` | | "Close now" inside the closing window: the goal and its sub-goals close with their own results and coins, a failed monthly or quarterly parent's uncovered penalty locks the horizon, free habits leave and calendar habits stay | `goal_not_due`, `goal_not_open` | R18 |
| POST | `/goals/{id}/archive` | | Archive an approved goal, its approved sub-goals and the listed habits | `validation_error`, `goal_not_approved`, `goal_branch_mismatch` | |
| POST | `/goals/{id}/unarchive` | | Restore an archived goal and its archived sub-goals as approved; result, coins and archived habits stay | | |
| PATCH | `/goal-metrics/{id}` | | Title while open; values, unit and direction before start | `validation_error`, `goal_started`, `goal_not_open`, `subgoal_category_invalid`, `goal_branch_mismatch`, `stale_update`, `sensitive_consent_required` | R26 |
| DELETE | `/goal-metrics/{id}` | | Before start, never the last one | `goal_started`, `goal_metric_required` | R26 |
| GET | `/goal-metrics/{id}/readings` | none | Readings of a metric, newest day first, the starting value included | `not_found` | |
| GET | `/goal-metrics/{id}/history` | none | Value of a computed metric on each counted day, oldest first, up to today or the deadline; derived, never stored. Empty for an outcome metric and when its data no longer adds up to the final value of a closed goal | `not_found` | R30 |
| POST | `/goal-metrics/{id}/readings` | | Record a value of an outcome metric, one per day (the same day replaces it, `200`), from the goal's first counted day to its deadline, never after today | `validation_error`, `metric_not_outcome`, `goal_not_open` | |
| DELETE | `/metric-readings/{id}` | | Remove a reading, never the starting value | `reading_is_start`, `goal_not_open` | R26 |

## Sync

| Method | Path | Purpose | Main error codes | Rules |
|---|---|---|---|---|
| POST | `/sync/push` | Batch of up to 500 log, session, stopwatch, session plan row, outcome metric reading, task tick, routine mark and savings movement operations, `Idempotency-Key`; per item `applied`, `duplicate`, `conflict` or `rejected` | `payload_too_large`, `idempotency_key_required`; per item `habit_archived` and `sensitive_consent_required` among others | R13 |
| GET | `/sync/pull?cursor=&limit=` | Changes since the cursor (own subcategories, labels, habits, habit horizons, goals, goal metrics, metric readings, reminders, logs, sessions, presets, backlog stages and items, session plan rows, stopwatch runs, period results, milestones, notifications, visions, objectives, checkpoints, task sections, tasks, routines and their marks, savings plans and their movements), tombstones included | `invalid_cursor`, `sync_cursor_expired` | R13 |

Protocol: `api/docs/architecture/offline-sync.md`.

## Calendar integration

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/integrations/calendar` | none | Connection status (no tokens) | | |
| POST | `/integrations/google-calendar/connect` | | Authorization URL (`calendar.calendarlist.readonly` and `calendar.events.readonly`, state, PKCE); optional `return_to` (`settings`, `today`, `habit_form`); allowed while the connection is `error` or `revoked` | `calendar_already_connected` | |
| GET | `/integrations/google-calendar/callback` | | OAuth callback, redirects to the `return_to` screen; the same Google account keeps calendars, choices and links, another one replaces the connection and breaks the old links | | R14 |
| DELETE | `/integrations/google-calendar` | | Disconnect, revoke, delete the cache, break links | `not_found` | R14 |
| GET | `/integrations/calendar/sources` | page | Calendars of the account, with linked habits and events this week | `not_found` | |
| PATCH | `/integrations/calendar/sources/{id}` | | Include or exclude a calendar; excluding drops its events and keeps its linked series inactive, so including it again revives them | `not_found` | R14 |
| POST | `/integrations/calendar/sync` | | Manual sync, once per minute | `not_found` (no active connection), `rate_limited` | |
| GET | `/calendar/series?search=&source=` | page | Series to link habits; `held_by` names the active habit holding one; `weekdays` and `next_days` are the days a habit linked to it would be due | | |
| GET | `/calendar/events?from=&to=&series=` | none | Cached instances (max 62 days) | `validation_error` | |

## Focus

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/focus/presets` | page | Defaults (read-only) and own presets | | |
| POST | `/focus/presets` | | Create | `validation_error` | |
| PATCH | `/focus/presets/{id}` | | Update | `preset_not_editable` | |
| DELETE | `/focus/presets/{id}` | | Delete | `preset_not_editable` | |
| GET | `/focus/sessions?from=&to=&habit=&label=&status=` | cursor | List; the sessions left without saving only with `status=abandoned` | `invalid_cursor` | |
| POST | `/focus/sessions` | | Start a timed session, attached to the block in progress or starting within 5 minutes (flow 16) | `focus_calendar_not_connected`, `focus_habit_not_linked`, `focus_calendar_link_broken`, `focus_unit_not_time`, `focus_no_block`, `focus_block_overlaps`, `focus_session_running`, `habit_archived` | R15, R16 |
| PATCH | `/focus/sessions/{id}` | | Close, interrupt, leave without saving (`abandoned`: no time, costs coins after the first minute) or edit; focused time stops at the block's end | `focus_seconds_exceed_duration`, `stale_update` | R16, R18 |
| DELETE | `/focus/sessions/{id}` | | Tombstone, with its plan rows; deleting an open session is leaving it | `not_found` | R18 |
| GET | `/focus/sessions/{id}/plan` | none | The session's plan rows, in order (rows are written through `/sync/push`) | `not_found` | R27 |
| GET | `/focus/current-block?habit=` | none | The block in progress or starting within 5 minutes | `focus_habit_not_linked` | R15 |
| GET | `/habits/{id}/backlog` | none | Stages and items of a calendar habit's backlog, in order (flow 15) | `backlog_needs_calendar_habit` | R27 |
| POST | `/habits/{id}/backlog/stages` | | Add a stage at the end; answers the whole backlog | `validation_error`, `backlog_needs_calendar_habit`, `habit_archived`, `backlog_limit_reached` (30) | R27 |
| POST | `/habits/{id}/backlog/items` | | Add an item at the end of its stage, and with `session` to that running session's plan; answers the whole backlog | `validation_error`, `backlog_needs_calendar_habit`, `habit_archived`, `backlog_limit_reached` (300), `plan_limit_reached` (20) | R27 |
| PUT | `/habits/{id}/backlog/order` | | The whole order: every stage and item once | `validation_error`, `habit_archived` | R27 |
| PATCH | `/backlog-stages/{id}` | | Rename | `validation_error`, `habit_archived` | R27 |
| DELETE | `/backlog-stages/{id}` | | Delete; its items move to no stage | `habit_archived` | R27 |
| PATCH | `/backlog-items/{id}` | | Edit title, stage or done (`done_at`) | `validation_error`, `habit_archived` | R27 |
| DELETE | `/backlog-items/{id}` | | Soft delete; leaves the plan progress counts | `habit_archived` | R27 |

## Stopwatch

Flow 09: free habits whose unit or extra unit is `minutes`, one open run per
user, instants from the device.

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| POST | `/stopwatch-runs` | | Start; idempotent by the client id | `stopwatch_already_running` (carries `existing_id`), `stopwatch_not_allowed`, `habit_archived`, `day_already_logged` | R28 |
| GET | `/stopwatch-runs/current` | none | The open run, or `204` | | |
| PATCH | `/stopwatch-runs/{id}` | | Pause or resume | `stopwatch_closed`, `stale_update` | R28 |
| POST | `/stopwatch-runs/{id}/stop` | | Close and create the log (`source = stopwatch`) on the start day | `stopwatch_closed`, `habit_archived`, `day_already_logged` | R25, R28 |
| POST | `/stopwatch-runs/{id}/discard` | | Close without a log; costs coins after the first minute | `stopwatch_closed` | R18, R28 |

## Gamification

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/wallet` | none | Balance, available freezes and their maximum, prices, the coin table by frequency and result (`habit_coins`), the coins of a goal by horizon (`goal_coins`), `horizon_bonus_coins` and what leaving a run or session costs (`focus_leave_coins`) | | R18, R19 |
| GET | `/wallet/transactions` | page | Coin transactions, newest first (with `horizon` on a horizon bonus); filter `kind`: `habits` (`focus_left` included, with its habit), `goals`, `purchases`, `bonuses` | | R18 |
| GET | `/store/streak-freezes/today` | none | Today, when it closes, and every active habit with whether a freeze can protect it and the reason when not | | R19 |
| GET | `/store/streak-freezes/events` | page | What happened to the freezes, newest first: `purchase`, `bonus` and `used` (with its habit and day); no coin amounts | | R19 |
| POST | `/store/streak-freezes/purchase` | | Buy a freeze (`Idempotency-Key`), at most `STREAK_FREEZE_MAX_AVAILABLE` (3) available | `insufficient_coins`, `freeze_limit_reached` | R19 |
| POST | `/habits/{id}/streak-freeze` | | Protect today on a daily habit due and not met yet | `freeze_not_available`, `freeze_not_today`, `freeze_day_not_due`, `period_not_failed`, `period_already_protected`, `freeze_habit_not_eligible`, `freeze_week_used`, `freeze_consecutive_day`, `freeze_day_taken` | R19 |
| POST | `/store/goal-locks/{horizon}/repurchase` | | Pay the sum of the open locks of a horizon and lift them all (`Idempotency-Key`); answers the wallet | `insufficient_coins`, `not_found` | R18 |

## Notifications and milestones

| Method | Path | Pagination | Purpose | Rules |
|---|---|---|---|---|
| GET | `/notifications?unread=` | cursor | In-app notifications: `milestone`, `report_ready`, `goal_closed`, `goal_progress`, `habit_horizon_closed`, `limit_proposal`, `streak_lost`, `export_ready`, `calendar_sync_error`, `calendar_link_broken` (flow 18); a malformed cursor answers `invalid_cursor` | R9, R11 |
| POST | `/notifications/{id}/read` | | Mark read | |
| POST | `/notifications/read-all` | | Mark all read | |
| GET | `/milestones?unseen=&habit=` | page | Milestones (revoked excluded): `threshold` and `threshold_unit`, `message` by kind and unit | R9 |
| POST | `/milestones/{id}/seen` | | Mark seen | R9 |

## Reports

| Method | Path | Pagination | Purpose | Rules |
|---|---|---|---|---|
| GET | `/reports?horizon=` | cursor | Closed reports of `week`, `month`, `quarter` or `year`, newest first, with the R29 summary of all habits (`validation_error` without a horizon, `invalid_cursor` for a malformed cursor) | R11, R29 |
| GET | `/reports/{horizon}/current` | | Live report of the open period, built on request and never stored (`in_progress: true`, `id: null`) | R11, R29 |
| GET | `/reports/{horizon}/{period_start}` | | One report: habit lines (each with the occurrences it needs, `required`, `null` in reports stored before 01-01-2027), groups, heatmap, goals, coins and breakdown; `validation_error` when `period_start` does not start a period of the horizon, `not_found` when there is no report | R11, R29 |
| POST | `/reports/{horizon}/{period_start}/read` | | Mark read (idempotent) | R11 |

The device pools any filter from the habit lines with the R29 rule (flow 17).

## Rate limit scopes

`anon`, `internal`, `user`, `sync`, `calendar_sync`, `calendar_connect`, `export`,
`purchase`, `account_delete`, `account_restore`, `email_change`,
`email_change_confirm`, `profile_photo`, `vision_image`, plus the allauth scopes (`login`,
`login_failed`, `signup`, `confirm_email`, `reset_password`). Values:
`conventions.md`, "Rate limiting".
