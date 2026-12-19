# Flow 04. Profile and settings

Status: proposal, waiting for the owner (19-12-2026).

How the user reviews and changes their profile and preferences after the
onboarding: personal details, password, onboarding answers and starting
point, language, theme, timezone, week start day and signed-in devices.
Rules: R1, R12 and R31 of `/docs/product/business-rules.md`, items 1 and 12
of `/docs/product/mvp-scope.md`, SR-3 and SR-8 of
`/docs/security/security-requirements.md`, `/docs/product/onboarding.md`
("Answers after onboarding") and `/docs/product/navigation.md` ("Settings
and profile"). Other Settings screens have their own flows: the calendar
(flow 12), focus presets (flow 16), notices and device alerts (flow 18), the
app, install and sync (flow 20), and export, consent and account deletion
(flow 05).

## Contents

- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Profile](#profile)
- [Preferences](#preferences)
- [Changing the week start day](#changing-the-week-start-day)
- [Signed-in devices](#signed-in-devices)
- [API](#api)
- [Web](#web)
- [Decisions for the owner](#decisions-for-the-owner)

## Journey

1. **Open Settings** (More › Settings). The first section is **Profile**:
   name, email, birth date with the age, password, the six onboarding answers
   and the starting point (decision 1).
2. **Edit a detail.** Each field opens its own form with the onboarding
   step's validation and saves on its own (`PATCH /me` or
   `PATCH /me/onboarding-answers`). Saving an answer recomputes the starting
   point on the device and shows its suggestions; nothing already created
   changes.
3. **Change the password.** With the current one; a Google-only account sets
   its first one without it (SR-3). Every other session ends (decision 7).
4. **Preferences:** language and theme apply at once (decision 6); the
   timezone shows a notice when the device's differs, with "Use this
   device's timezone" (decision 5); the week start day explains when the new
   weeks begin before saving (decisions 3 and 4).
5. **Signed-in devices:** the list of sessions with their device and last
   activity, "Sign out" per session and "Sign out of all other devices"
   (decision 7).

## What exists and what changes

| Today | After this flow |
|---|---|
| `display_name` may be blank | 1 to 80 characters after trimming (decision 1) |
| The email is shown, never changed | Read-only in the MVP; changing it is a Phase 2 item (decision 2) |
| Changing `week_start_day` moves every week, past ones included, the next time they are evaluated or reported | Weeks before the change keep their boundaries; a transition week ends the day before the first new start day (decision 3) |
| No rule for a week shorter than seven days | Weekly requirements prorated in the transition week (decision 4) |
| Settings shows the timezone with no device check | A notice when the device timezone differs (R1, decision 5) |
| Settings › Sessions lists the allauth sessions with "Sign out of all other devices" | Adds "Sign out" per session, plus a test that a password change ends every other session (SR-8, decision 7) |

## Profile

| Field | Rule | Saved with |
|---|---|---|
| Name | 1 to 80 characters after trimming | `PATCH /me` `display_name` |
| Email | Read only (decision 2) | |
| Birth date | From 1900-01-01, not in the future, age at least 18 (R31) | `PATCH /me` `birth_date` |
| Password | Current password, new one of at least 12 characters (SR-3); a Google-only account sets its first one | allauth `POST /auth/browser/v1/account/password/change` |
| Intent, areas, experience, obstacle, daily time, current tracking | As their onboarding steps | `PATCH /me/onboarding-answers` |
| Starting point | Computed on the device (`starting-plan.ts`), never stored | |

Every write sends `updated_at` (or `If-Unmodified-Since`), so a stale edit
from another device answers `409 stale_update`.

## Preferences

| Preference | Values | Effect |
|---|---|---|
| Language | `es`, `en` | The app, the emails and the server's translated text, at once (decision 6) |
| Theme | `system`, `light`, `dark` | Synced; each device applies it at once |
| Timezone | IANA name | From the change onward (R1): past logs keep their `local_date`, closed periods are not recomputed (decision 5) |
| Week start day | Monday to Sunday | From the first new start day; a transition week before it (decisions 3 and 4) |

## Changing the week start day

Example: weeks start on Monday, and on Wednesday 16-12-2026 the user picks
Saturday.

- The current week (from Monday 14-12) becomes a **transition week** that
  ends on Friday 18-12, the day before the first Saturday on or after
  today. The new weeks start on Saturday 19-12.
- When today already is the new start day, the transition week ends
  yesterday and the new weeks start today.
- Weeks that ended before the change keep their boundaries, results, coins
  and reports. The evaluation, the reports, the week header and the weekly
  goals read the week boundaries from the history of changes, never from
  the current setting alone.
- Saving again before the new weeks start replaces the pending change; at
  most one change is pending.
- Biweekly habits: the biweekly period that contains the transition week
  ends with it, and the next one starts on the first new start day.
  Monthly and quarterly periods are calendar periods and do not change.
- A weekly goal whose period is open at the change keeps its dates; weekly
  goals created later use the new weeks.
- The transition week has its own weekly report; it belongs to the month of
  its last day.

### Weekly requirements in a short week (decision 4)

- A habit due on chosen weekdays needs the due days inside the transition
  week only.
- An "X times a week" habit needs `ceil(X × days / 7)` days, at least 1.
- A weekly quantity (minimum and target over the week) is prorated the same
  way, rounded up.

## Signed-in devices

- Settings › Sessions lists the sessions of `GET /auth/browser/v1/auth/sessions`
  (device, last activity, "This device"); "Sign out" ends one, "Sign out of
  all other devices" ends the rest (`DELETE` with their ids).
- A password change keeps the current session and ends every other one
  (SR-8); the account deletion of flow 05 ends all of them.

## API

Contract first: `api/openapi.yaml` and `/docs/reference/endpoints.md`.

### Operations

| Operation | Change |
|---|---|
| `GET /me` | Adds `week_starts`: the week start history, `[{"from": date, "day": 0..6}]`, oldest first, the last one possibly in the future (pending) |
| `PATCH /me` | `display_name` 1 to 80 characters after trimming; `week_start_day` follows decision 3 and answers the user with its `week_starts` |
| `GET /today`, `GET /calendar/month`, `GET /reports...` | Unchanged shapes; week boundaries from the history |
| `PATCH /me/onboarding-answers`, allauth password change and sessions | Unchanged |

### Data

- `WeekStartChange` (new, `accounts`): `user`, `day` (0 to 6), `effective_on`
  (date), `created_at`. Unique on `(user, effective_on)`. The account's
  first row is its sign-up day with the initial value, created by a data
  migration for existing accounts.
- `User.week_start_day` keeps the latest value (pending or not), so existing
  readers stay correct from `effective_on` on.
- A shared selector (`core.periods.week_bounds(user, day)`) gives the week
  that contains a day from the history; `habits.schedule.horizon_bounds`,
  the evaluation, the reports builder and the goal periods use it.

### Validation and errors

| Code | When |
|---|---|
| `validation_error` on `display_name` | Blank after trimming, or longer than 80 |
| `validation_error` on `week_start_day` | Outside 0 to 6 |
| `stale_update` (409) | The `updated_at` sent is older than the stored one |
| `age_below_minimum` (422) | Unchanged (R31) |

No new error code.

### Tests

- Week history: a change on a Wednesday to Saturday makes a five-day
  transition week, keeps the closed weeks, evaluates the transition week
  with prorated requirements and starts the new weeks on Saturday; a change
  on the new start day starts today; a second change before it replaces the
  pending one; the biweekly period ends with the transition week; reports
  and the week header follow the history.
- Proration: weekday habits, "X times" habits and weekly quantities.
- A blank or too long name is refused.
- A password change ends every other session and keeps the current one.

## Web

- **Settings › Profile:** the profile table above, each field with its own
  edit sheet, the answers with the onboarding step components, the starting
  point card.
- **Preferences:** language, theme, timezone with the device check, week
  start with a sheet that shows the transition week and the first new week
  before saving.
- **Settings › Sessions:** the existing screen, plus "Sign out" per
  session.
- Offline: everything here is read from the persisted `/me` and edited
  online only; the controls say so (flow 20).
- Components from `@mikairo/ui`, proposed after this flow is approved:
  profile row with value and chevron, edit sheet with one field, starting
  point card, week start change preview, timezone mismatch notice, session
  row with "This device".

## Decisions for the owner

Each one has a recommendation; the owner approves or changes it.

1. **Profile contents:** name (1 to 80, required), email (read only), birth
   date with the age (R31), password, the six onboarding answers and the
   starting point, each edited on its own with the onboarding step's
   validation.
2. **Email change out of the MVP:** the email stays read only; changing it
   (with verification of the new address) is added to the Phase 2 list.
3. **Week start change from the next new start day:** the current week
   becomes a transition week that ends the day before; earlier weeks keep
   their boundaries, results, coins and reports; at most one pending change.
   This refines R12 ("the open weekly period is cut at the change") with an
   exact date.
4. **Prorated short week:** in the transition week, weekday habits need
   their due days inside it, "X times" habits `ceil(X × days / 7)` (at least
   1), weekly quantities prorated and rounded up; it gets its own report, in
   the month of its last day.
5. **Timezone:** free to change at any time, from the change onward (R1);
   Settings shows a notice when the device timezone differs, with "Use this
   device's timezone". No automatic change.
6. **Language and theme apply at once** on this device, are synced to the
   others through `/me`, and the language also sets the emails and the
   server's translated text.
7. **Signed-in devices:** list with "Sign out" per session and "Sign out of
   all other devices"; a password change ends every other session (SR-8).
