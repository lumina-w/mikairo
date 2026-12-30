# Flow 04. Profile and settings

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended; decision 2 replaced and decisions 8 and 9 added on 28-12-2026); API
built on 19-12-2026, the email change and the photo on 28-12-2026. The Profile, preference and week
start screens are built on `@mikairo/ui` (`web/src/features/settings/`); the
tabs and the section modals of decision 9 on 28-12-2026.

How the user reviews and changes their profile and preferences after the
onboarding: personal details, password, onboarding answers and starting
point, language, theme, timezone, week start day and signed-in devices.
Rules: R1, R12 and R31 of `api/docs/product/business-rules.md`, items 1 and 12
of `api/docs/product/mvp-scope.md`, SR-3 and SR-8 of
`api/docs/security/security-requirements.md`, `api/docs/product/onboarding.md`
("Answers after onboarding") and `api/docs/product/navigation.md` ("Settings
and profile"). Other Settings screens have their own flows: the calendar
(flow 12), focus presets (flow 16), notices and device alerts (flow 18), the
app, install and sync (flow 20), and export, consent and account deletion
(flow 05).

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Profile](#profile)
  - [Changing the email](#changing-the-email)
- [Preferences](#preferences)
- [Changing the week start day](#changing-the-week-start-day)
  - [Weekly requirements in a short week (decision 4)](#weekly-requirements-in-a-short-week-decision-4)
- [Signed-in devices](#signed-in-devices)
- [API](#api)
  - [Operations](#operations)
  - [Data](#data)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **Open Settings** (More › Settings). **General** lists Profile,
   Preferences, My answers (with the starting point) and App; the other five
   tabs are Notifications, Focus, Calendar, Privacy and data, and Security
   (decision 9).
2. **Edit a section.** It opens read only in a modal; "Edit" turns the modal
   into a form with every field and the onboarding step's validation, and
   "Save" sends the whole section (`PATCH /me` or
   `PATCH /me/onboarding-answers`). "Cancel" asks before it drops changes.
   Saving an answer recomputes the starting
   point on the device and shows its suggestions; nothing already created
   changes.
3. **Change the password** (Settings › Security). With the current one; a Google-only account sets
   its first one without it (SR-3). Every other session ends (decision 7).
4. **Preferences:** language and theme apply as soon as they are saved (decision 6); the
   timezone shows a notice when the device's differs, with "Use this
   device's timezone" (decision 5); the week start day explains when the new
   weeks begin before saving (decisions 3 and 4).
5. **Signed-in devices** (Settings › Security): the list of sessions with their device and last
   activity, "Sign out" per session and "Sign out of all other devices"
   (decision 7).

## What exists and what changes

| Today | After this flow |
|---|---|
| `display_name` may be blank | 1 to 80 characters after trimming (decision 1) |
| The email is shown, never changed | It can be changed, once the new address is confirmed (decision 2) |
| No photo | An optional photo, or the initials (decision 8) |
| Changing `week_start_day` moves every week, past ones included, the next time they are evaluated or reported | Weeks before the change keep their boundaries; a transition week ends the day before the first new start day (decision 3) |
| No rule for a week shorter than seven days | Weekly requirements prorated in the transition week (decision 4) |
| Settings shows the timezone with no device check | A notice when the device timezone differs (R1, decision 5) |
| Settings › Sessions lists the allauth sessions with "Sign out of all other devices" | Adds "Sign out" per session, plus a test that a password change ends every other session (SR-8, decision 7) |

## Profile

| Field | Rule | Saved with |
|---|---|---|
| Name | 1 to 80 characters after trimming | `PATCH /me` `display_name` |
| Photo | Optional; JPG, PNG or WebP, cropped to a square (decision 8) | `PUT` and `DELETE /me/photo` |
| Email | Confirmed from the new address (decision 2) | `POST /me/email-change` |
| Birth date | From 1900-01-01, not in the future, age at least 18 (R31) | `PATCH /me` `birth_date` |
| Password | Current password, new one of at least 12 characters (SR-3); a Google-only account sets its first one | allauth `POST /auth/browser/v1/account/password/change` |
| Intent, areas, experience, obstacle, daily time, current tracking | As their onboarding steps | `PATCH /me/onboarding-answers` |
| Starting point | Computed on the device (`starting-plan.ts`), never stored | |

Every `PATCH` sends `updated_at` (or `If-Unmodified-Since`), so a stale edit
from another device answers `409 stale_update`.

### Changing the email

1. The user confirms their password, or signs in again with Google when the
   account has none, and gives the new address.
2. The new address gets a link valid for 24 hours. `GET /me` shows it as
   `pending_email`; the current email keeps signing in. Asking again replaces
   the link, and the change can be cancelled.
3. Opening the link (`/confirm-email?key=`) while signed in to that account
   moves it to the new address. The previous one stops signing in and gets a
   notice; Google sign-in keeps working.

An address that already has an account gets a notice instead of the link, and
the answer is the same, so nobody learns which addresses are registered.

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

- Settings › Security lists the sessions of `GET /auth/browser/v1/auth/sessions`
  (device, last activity, "This device"); "Sign out" ends one, "Sign out of
  all other devices" ends the rest (`DELETE` with their ids).
- A password change keeps the current session and ends every other one
  (SR-8); the account deletion of flow 05 ends all of them.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Change |
|---|---|
| `GET /me` | Adds `week_starts`: the week start history, `[{"effective_on": date, "day": 0..6}]`, oldest first, the last one possibly in the future (pending) |
| `PATCH /me` | `display_name` 1 to 80 characters after trimming; `week_start_day` follows decision 3 and answers the user with its `week_starts` |
| `GET /today`, `GET /calendar/month`, `GET /reports...` | Unchanged shapes; week boundaries from the history |
| `POST`, `DELETE /me/email-change`, `POST /me/email-change/confirm` | New (28-12-2026): ask for, cancel and confirm a new email |
| `GET`, `PUT`, `DELETE /me/photo` | New (28-12-2026); `GET /me` adds `photo_url` and `pending_email` |
| `PATCH /me/onboarding-answers`, allauth password change and sessions | Unchanged |

### Data

- `WeekStartChange` (new, `accounts`): `user`, `day` (0 to 6), `effective_on`
  (date), `created_at`. Unique on `(user, effective_on)`. The first change
  also writes the row of the day in force before it, dated the sign-up day.
- `ProfilePhoto` and `EmailChange` (new, `accounts`, 28-12-2026) and
  `User.photo_updated_at`: `api/docs/data-model/erd.md`.
- `User.week_start_day` keeps the latest value (pending or not), so existing
  readers stay correct from `effective_on` on.
- `User.weeks` (`core.periods.Weeks`) gives the week that contains a day
  from the history; `habits.schedule.horizon_bounds`, the evaluation, the
  reports builder and the goal periods use it.

### Validation and errors

| Code | When |
|---|---|
| `validation_error` on `display_name` | Blank after trimming, or longer than 80 |
| `validation_error` on `week_start_day` | Outside 0 to 6 |
| `stale_update` (409) | The `updated_at` sent is older than the stored one |
| `age_below_minimum` (422) | Unchanged (R31) |
| `reauthentication_required` (401) | Asking for a new email without a recent reauthentication |
| `validation_error` on `email` | Not an email, or already the account's (`unchanged`) |
| `email_change_unavailable` (410) | The link was used, replaced, cancelled or expired, belongs to another account, or its address was registered meanwhile |
| `validation_error` on `photo` (`invalid_image`) | Not a JPG, PNG or WebP, or over 4096 px per side |
| `payload_too_large` (413) | A photo over 900 KB |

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
- The email change and the photo: `accounts/tests/test_email_change.py` and
  `accounts/tests/test_photo.py`.

## Web

- **Settings:** SettingsTemplate with six tabs in a side menu that stays in
  place while the tab scrolls. A phone has no side menu: General lists the
  other tabs and each links back.
- **General:** each row opens its modal at its own address
  (`/settings/profile`, `/preferences`, `/answers`, `/app`, `/sync`). The
  avatar of the header opens the same profile modal; there is no profile
  page.
- **Preferences:** language, theme, timezone with the device check, and the
  week start, which shows the transition week and the first new week before
  saving.
- **Settings › Focus:** the preset every session starts with, saved in
  `default_focus_preset`, and the user's own presets (flow 16).
- **Settings › Security:** the password, the sessions with "Sign out" each,
  and the account deletion last (flow 05).
- Earlier addresses redirect: `/settings/account` and `/settings/sessions` to
  Security, `/settings/starting-point` to the answers, and
  `/settings/privacy?delete=1` to `/settings/security?delete=1`.
- Offline: everything here is read from the persisted `/me` and edited
  online only; the controls say so (flow 20).
- Built in `web/src/features/settings/` with `@mikairo/ui`: MainPage and
  SettingsTemplate, `SettingsTab` for each tab, ListSection and ListRow for
  every row, and `SettingsSection` (SectionDialog) for each modal.

## How it is built (19-12-2026)

- `core.periods.Weeks` holds the history as `(effective_on, day)` pairs and
  gives `start`, `bounds` (a week before a change ends the day before it)
  and the regime limits; `week_start`, `period_bounds` and
  `habits.schedule.horizon_bounds` take a `Weeks` or a plain day.
  `User.weeks` (cached per instance) reads `WeekStartChange`, and every week
  boundary uses it: the evaluation and its slots, the biweekly windows
  (`biweekly_bounds`, re-anchored on the first new week), the reports and
  their weeks of a month, the Today and week views, the habit stats, the
  calendar events of the week, goal periods and the freeze rule of flow 19.
- `accounts.services.profile.change_week_start` writes the history. No data
  migration: an account has no rows until its first change, which also
  writes the row of the day in force before it (dated the sign-up day).
- `GET /me` serves `week_starts` as `{effective_on, day}` (not `from`, a
  Python keyword), empty until the first change.
- A transition week's slot needs `ceil(X × days / 7)` for "X times" habits.
  Weekly minimums and targets are per occurrence (R3), so there is no weekly
  quantity to prorate.
- `numbering_day` gives the last day of a transition week, so its number and
  month follow it; `GET /week` and `GET /today` return fewer than seven days
  for it.
- `display_name` was already 1 to 80 characters after trimming on
  `PATCH /me`, and a password change already ended every other session
  (`test_change_password_ends_other_sessions`): no change there.

## Owner decisions (approved on 19-12-2026)

1. **Profile contents:** name (1 to 80, required), email, birth
   date with the age (R31), password, the six onboarding answers and the
   starting point, each edited on its own with the onboarding step's
   validation.
2. **Email change in the MVP** (28-12-2026; until then the email was read only
   and the change was in Phase 2): with a recent reauthentication and the
   confirmation of the new address; the previous one works until then and gets
   a notice.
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
8. **Profile photo** (28-12-2026): optional, cropped at the centre to a
   square, served from the app's own domain to its owner only; the initials
   show when there is none.
9. **Six tabs and one modal per section** (28-12-2026): General,
   Notifications, Focus, Calendar, Privacy and data, Security, in that order;
   nothing shows in two places. A section is read first and edited whole. A
   modal may scroll on a phone, not on a desktop.
10. **Notifications save at once** (28-12-2026): each reminder and alert is a
   switch in its tab, with no edit modal; one that cannot be saved goes back
   and a Banner says why. Offline they are only read.
