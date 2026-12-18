# Endpoint reference

Last updated: 10-11-2026

Readable summary of `openapi.yaml`, the approved contract (schemas, examples,
errors and permissions per operation live there). All paths are under
`/api/v1/`. Unless noted:

- **Auth**: session cookie; unsafe methods send `X-CSRFToken`.
- **Permission**: owner only. Every query is scoped to the authenticated user
  and another user's id answers `404 not_found` (SR-1).
- **Errors**: RFC 9457 with a stable `code` (`README.md`). `401` and `429`
  apply to every authenticated endpoint and are not repeated below.
- **Pagination**: `page` = page number (`page`, `page_size`, max 100);
  `cursor` = cursor (`cursor`, `limit`, max 200); `none` = unpaginated.

## Meta

| Method | Path | Auth | Pagination | Purpose | Main error codes |
|---|---|---|---|---|---|
| GET | `/health` | none | none | Liveness, no sensitive data | |
| GET | `/meta/enums` | none | none | Units, frequencies, colors, milestone thresholds, limits (check-in label length, quick adds), gamification settings (freeze price, window and maximum), privacy policy version for signup | |

## Auth

`/auth/csrf` and `/auth/restore` are Mikairo views (RFC 9457 errors). Every other path is served by django-allauth
headless (`browser` client, mounted at `/api/v1/auth/`), with allauth's own
envelope instead of RFC 9457 (`README.md`, "Authentication").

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
| POST | `/auth/browser/v1/auth/reauthenticate` | session | Recent authentication, needed by `DELETE /me` |
| POST | `/auth/browser/v1/auth/provider/redirect` | none | Start Google login (form post) |
| POST | `/auth/browser/v1/auth/provider/signup` | none | Complete the first Google login with the consent fields (Law 1581) |
| GET | `/auth/accounts/google/login/callback/` | none | Google login callback; an account pending deletion returns to the PWA with `error=account_pending_deletion` |
| GET, DELETE | `/auth/browser/v1/auth/sessions` | session | List sessions, end the others (SR-8) |
| GET | `/auth/restore` | pending restore in the session | `purge_after` of the account pending deletion that just signed in (`account_restore_unavailable`) |
| POST | `/auth/restore` | pending restore in the session | Cancel the deletion, reactivate the account and sign in; answers `User` (`account_restore_unavailable`) |
| DELETE | `/auth/restore` | none | Keep the deletion: drop the pending restore (idempotent `204`) |

The pinned allauth (65.21.1) also serves `account/email`, `account/providers`,
`auth/provider/token`, `auth/code/confirm` and the phone endpoints. The frontend
does not use them in the MVP; the phone and code ones stay inactive because
login is by email and password only.

## Account

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/me` | none | Current user | | |
| PATCH | `/me` | none | Name, locale, timezone, week start day, theme, sensitive data consent, birth date, onboarding completion (`onboarding_completed`, refused while a step is missing), device alert preferences (`notify_focus_phase_end`, `notify_weekly_report`) | `validation_error`, `stale_update`, `age_below_minimum`, `onboarding_incomplete` | R1, R12, R31 |
| GET | `/me/onboarding-answers` | none | The six onboarding answers, null until answered | | |
| PATCH | `/me/onboarding-answers` | none | Save answers, one or more per call (flow 03) | `validation_error` | |
| DELETE | `/me` | none | Delete the account: recent reauthentication plus `confirm_email`; purge after the grace period | `reauthentication_required`, `confirmation_mismatch` | |
| POST | `/me/export` | none | Request an export (asynchronous, `Idempotency-Key`) | `idempotency_key_required` | |
| GET | `/me/exports/{id}` | none | `202` status while pending, `200` ZIP when ready, `410` after 72 h | `not_found`, `export_expired` | |

## Categories

| Method | Path | Pagination | Purpose | Main error codes |
|---|---|---|---|---|
| GET | `/life-areas` | none | The eight fixed areas, ordered, names in both languages | |
| GET | `/life-areas/tree` | none | Areas, categories and subcategories (factory, then the user's own "Otro"), with allowed units and one suggestion per unit (R21, R22, R25) | |
| POST | `/subcategories` | | Create an "Otro" subcategory: one word, polarity fixed, every unit allowed | `validation_error`, `name_invalid_characters`, `subcategory_name_taken` |
| PATCH | `/subcategories/{id}` | | Rename one of the user's own; the key is checked again | `not_found`, `subcategory_name_taken` |
| DELETE | `/subcategories/{id}` | | Soft delete; refused while an active habit uses it | `not_found`, `subcategory_in_use` |
| GET | `/labels` | page | The user's labels by name key, with live habit counts (R23) | |
| POST | `/labels` | | Create (letters and spaces, 1 to 30); a taken key returns `existing_id` | `validation_error`, `name_invalid_characters`, `label_name_taken` |
| PATCH | `/labels/{id}` | | Rename; the key is checked again | `not_found`, `label_name_taken`, `stale_update` |
| DELETE | `/labels/{id}` | | Soft delete; its habits lose the label, nothing else changes | `not_found` |
| GET | `/categories` | page | List | |
| POST | `/categories` | | Create (name unique per user, palette color) | `validation_error`, `duplicate_name` |
| GET | `/categories/{id}` | | Detail | `not_found` |
| PATCH | `/categories/{id}` | | Update | `duplicate_name`, `stale_update` |
| DELETE | `/categories/{id}?reassign_to=` | | Delete; habits move to `reassign_to` or become uncategorized | `validation_error`, `not_found` |

## Habits

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/habits?status=&kind=&category=&link_type=&search=` | page | List | | |
| POST | `/habits` | | Create, with reminders, check-in labels and quick adds (positive habits only) | `validation_error`, `calendar_connection_required`, `calendar_series_invalid` | R3, R4, R6 |
| GET | `/habits/{id}` | | Detail | `not_found` | |
| PATCH | `/habits/{id}` | | Update; rule fields scheduled from the next period (`scheduled_config`); relink or unlink a calendar series; labels, quick adds and `keep_logging` apply at once | same as create, `stale_update` | R6, R8, R14 |
| DELETE | `/habits/{id}` | | Soft delete | `not_found` | R7 |
| POST | `/habits/{id}/archive` | | Manual archive; the habit leaves Today, `keep_logging` decides whether it is still evaluated | `not_found` | R8 |
| POST | `/habits/{id}/unarchive` | | Unarchive; a paused habit resumes its evaluation from that day | `not_found` | R8 |
| GET | `/habits/{id}/stats?period=week\|month\|quarter&anchor=` | none | Stats of a range | `validation_error` | R3 to R5 |
| GET | `/habits/{id}/history?from=&to=` | page | Closed `PeriodResult`s | | R3, R6 |
| GET | `/habits/{id}/reminders` | page | List reminders | | |
| POST | `/habits/{id}/reminders` | | Add a reminder (max 10) | `validation_error` | |
| PATCH | `/reminders/{id}` | | Update a reminder | `stale_update` | |
| DELETE | `/reminders/{id}` | | Delete a reminder | `not_found` | |

## Logs

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/logs?from=&to=&habit=` | cursor | List (range required, max 366 days) | `validation_error` | |
| POST | `/logs` | | Create with the client UUID; replay answers `200` | `checkin_already_logged`, `habit_tracked_by_sessions`, `habit_logging_off` | R1, R3, R4, R8, R13, R16 |
| PATCH | `/logs/{id}` | | Edit; re-evaluates closed periods | `stale_update` | R3, R5, R13 |
| DELETE | `/logs/{id}` | | Tombstone | `not_found` | R13 |

## Aggregated views

One call per screen; all computed in the user's timezone.

| Method | Path | Purpose | Rules |
|---|---|---|---|
| GET | `/today?date=` | Active habits with today's and the period's progress (archived habits never appear), today's linked calendar blocks, week header, the seven days of the week (`week_days`), summary, wallet | R3, R4, R5, R8, R10, R12 |
| GET | `/week?start=` | Grid of habits by day with counters | R2, R3, R12 |
| GET | `/calendar/month?year=&month=` | Compliance of each day | R3, R4 |
| GET | `/calendar/days/{date}` | Day detail: habits, logs, sessions, events | |

## Sync

| Method | Path | Purpose | Main error codes | Rules |
|---|---|---|---|---|
| POST | `/sync/push` | Batch of up to 500 log and session operations, `Idempotency-Key`; per item `applied`, `duplicate`, `conflict` or `rejected` | `payload_too_large`, `idempotency_key_required`; per item `habit_logging_off` among others | R8, R13 |
| GET | `/sync/pull?cursor=&limit=` | Changes since the cursor (categories, habits, reminders, logs, sessions, presets, period results, milestones, notifications), tombstones included | `invalid_cursor`, `sync_cursor_expired` | R13 |

Protocol: `/docs/architecture/offline-sync.md`.

## Dashboard

Common filters: `period=week|month|quarter`, `anchor=YYYY-MM-DD`,
`category=<id>|none`, `kind=positive|negative`.

| Method | Path | Purpose | Rules |
|---|---|---|---|
| GET | `/dashboard/summary` | KPIs: compliance, longest streak, habits at risk, coins, focus minutes | R5, R10, R18 |
| GET | `/dashboard/habits` | Compliance per habit | |
| GET | `/dashboard/categories` | Compliance per category | |
| GET | `/dashboard/trend` | Weekly trend | |
| GET | `/dashboard/heatmap?year=` | Day levels of the year | |
| GET | `/dashboard/planned-vs-logged` | Planned versus focused minutes, timer and manual | R17 |
| GET | `/dashboard/focus` | Focus minutes per habit and per category | R16 |

## Calendar integration

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/integrations/calendar` | none | Connection status (no tokens) | | |
| POST | `/integrations/google-calendar/connect` | | Authorization URL (`calendar.readonly`, state, PKCE) | `calendar_already_connected` | |
| GET | `/integrations/google-calendar/callback` | | OAuth callback, redirects to the PWA | | |
| DELETE | `/integrations/google-calendar` | | Disconnect, revoke, delete the cache, break links | `not_found` | R14 |
| GET | `/integrations/calendar/sources` | page | Calendars of the account, with linked habits and events this week | `not_found` | |
| PATCH | `/integrations/calendar/sources/{id}` | | Include or exclude a calendar | `not_found` | R14 |
| POST | `/integrations/calendar/sync` | | Manual sync, once per minute | `rate_limited` | |
| GET | `/calendar/series?search=&source=` | page | Series to link habits | | |
| GET | `/calendar/events?from=&to=&series=` | none | Cached instances (max 62 days) | `validation_error` | |

## Focus

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/focus/presets` | page | Defaults (read-only) and own presets | | |
| POST | `/focus/presets` | | Create | `validation_error` | |
| PATCH | `/focus/presets/{id}` | | Update | `preset_not_editable` | |
| DELETE | `/focus/presets/{id}` | | Delete | `preset_not_editable` | |
| GET | `/focus/sessions?from=&to=&habit=&status=` | cursor | List | | |
| POST | `/focus/sessions` | | Start (timer) or record (manual); suggests the block in progress | `focus_calendar_not_connected`, `focus_habit_not_linked`, `focus_calendar_link_broken`, `focus_unit_not_time`, `focus_session_running`, `focus_seconds_exceed_duration`, `habit_logging_off` | R8, R15, R16 |
| PATCH | `/focus/sessions/{id}` | | Close, interrupt or edit | `focus_seconds_exceed_duration`, `stale_update` | R16 |
| DELETE | `/focus/sessions/{id}` | | Tombstone | `not_found` | |
| GET | `/focus/current-block?habit=` | none | Calendar instance in progress | `focus_habit_not_linked` | |

## Gamification

| Method | Path | Pagination | Purpose | Main error codes | Rules |
|---|---|---|---|---|---|
| GET | `/wallet` | none | Balance, available freezes and their maximum, prices | | R18, R19 |
| GET | `/wallet/transactions` | cursor | Coin transactions | | R18 |
| POST | `/store/streak-freezes/purchase` | | Buy a freeze (`Idempotency-Key`), at most `STREAK_FREEZE_MAX_AVAILABLE` (3) available | `insufficient_coins`, `freeze_limit_reached` | R19 |
| POST | `/habits/{id}/streak-freeze` | | Protect a closed, failed period within 48 h | `freeze_not_available`, `period_not_closed`, `period_not_failed`, `freeze_window_closed`, `period_already_protected` | R19 |

## Notifications and milestones

| Method | Path | Pagination | Purpose | Rules |
|---|---|---|---|---|
| GET | `/notifications?unread=` | cursor | In-app notifications | |
| POST | `/notifications/{id}/read` | | Mark read | |
| POST | `/notifications/read-all` | | Mark all read | |
| GET | `/milestones?unseen=&habit=` | page | Milestones (revoked excluded) | R9 |
| POST | `/milestones/{id}/seen` | | Mark seen | R9 |

## Reports

| Method | Path | Pagination | Purpose | Rules |
|---|---|---|---|---|
| GET | `/reports/weekly` | page | List | R11 |
| GET | `/reports/weekly/{week_start}` | | One report (per habit best streak; days due and met of the daily habits) | R11 |
| POST | `/reports/weekly/{week_start}/read` | | Mark read | |

## Import

| Method | Path | Purpose | Main error codes | Rules |
|---|---|---|---|---|
| GET | `/imports/habits/template` | CSV template (`text/csv`) | | R20 |
| POST | `/imports/habits` | Upload (multipart, 1 MB, 500 rows), validate, preview; creates nothing | `payload_too_large`, `unsupported_media_type`, `import_too_many_rows`, `import_invalid_encoding`, `import_invalid_header` | R20 |
| POST | `/imports/{id}/confirm` | Create the habits (`mode = all` or `valid_only`) | `import_has_errors`, `import_expired`, `import_already_confirmed` | R20 |
| GET | `/imports/{id}` | Job status and report | `not_found` | R20 |

## Rate limit scopes

`anon`, `user`, `sync`, `calendar_sync`, `calendar_connect`, `export`,
`import`, `purchase`, `account_delete`, `account_restore`, plus the allauth scopes (`login`,
`login_failed`, `signup`, `confirm_email`, `reset_password`). Values:
`README.md`.
