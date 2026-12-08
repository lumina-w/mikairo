# MVP scope

Last updated: 01-12-2026

The MVP is the only scope under construction. Each item below has acceptance
criteria; an item is done when every criterion holds, is covered by tests
(`/docs/quality/testing-strategy.md`) and meets the definition of done
(`/docs/quality/definition-of-done.md`). Anything not listed here is out of the
MVP and lives only in `/docs/ROADMAP.md`.

Rules referenced here are detailed in `business-rules.md`. Entities are in
`/docs/data-model/erd.md`. The app starts empty: there is no default data.

## 1. Accounts

- Registration and login with email and password, with email verification and
  password recovery sent through Brevo; or with Google (django-allauth).
- The user sets their timezone (IANA name) and their week start day.
- A first-run onboarding after sign in, completed once per account
  (`User.onboarding_completed_at`, stored on the server).
- Total data isolation per user.

Acceptance criteria:

- A new account cannot log in until the email is verified; the verification
  and recovery emails arrive in the user's language (es or en).
- Google sign-in creates the account on first use and links to the existing
  account when the verified email matches.
- Timezone defaults to the browser's timezone on first login and can be
  changed in Settings; every date computation uses it (rules R1, R2).
- Week start day is any weekday, default Monday; changing it recomputes the
  week header and future reports (rule R12).
- Every API call that reads or writes user data is scoped to the
  authenticated user; a request for another user's object by id answers 404.
- Sessions use `httpOnly` cookies with CSRF protection
  (`/docs/security/security-requirements.md`).

## 2. Categories

- Created by the user with a name and a color. No limit on count.

Acceptance criteria:

- Name is required (max 40) and unique per user (case-insensitive); color is
  a code of the allowed palette (`GET /meta/enums`).
- Deleting a category moves its habits to the category the user picks
  (`reassign_to`) or leaves them uncategorized; a habit's category is
  optional.

## 3. Habits

- No limit on count. Kind positive or negative. Title (max 60) and
  description. Optional category. Link type `calendar` or `free`. Unit
  `check`, `times`, `minutes`, `hours`, `liters`, `milliliters` or `grams`.
  Minimum and optional target. Frequency daily (optionally on specific
  weekdays), weekly or monthly (optionally "X times per period"). One or
  several check-ins per day, each with an optional label. Up to four quick add
  values for positive habits. One or several reminder times. Status active or
  archived.

Acceptance criteria:

- A positive habit requires unit and minimum; the target is optional and >=
  minimum. For unit `check`, minimum and target count check-ins and
  `checkins_per_day` sets the daily slots.
- A negative habit uses unit `check` with a clean or relapse status per day
  and has no minimum or target.
- A `calendar` habit requires an active calendar connection and a calendar
  series (recurring or single event); a `free` habit has none.
- Frequency `daily` accepts schedule days (default all); `weekly` and
  `monthly` accept "X times per period". Specific weekdays of a weekly habit
  are a daily habit with schedule days.
- Changing minimum, target, unit or frequency applies from the next period,
  except on the habit's creation day, when it applies at once (rule R6).
- Reminders are local notifications at the configured times in the user's
  timezone; they are configured on the habit and fired by the client. Server
  push is Phase 2.
- Archiving (manual or automatic, rule R8) removes the habit from the Today
  view. With "keep logging" on (default) it stays loggable and evaluated from
  the Archive; with it off it is paused (no evaluation, no coins, streak
  paused) and new logs are refused. Unarchiving is allowed.

## 4. Offline logging

- Habit logs and focus sessions work with no connection.
- Every log carries a client-generated UUID so sync is idempotent.
- Conflict resolution: last-write-wins by `updated_at`.
- Charts and sync refresh when the connection returns.
- Categories, habits, reminders and presets are edited online and pulled
  for offline reading; the UI says when an edit needs the connection.

Acceptance criteria:

- With the network off, the user can check in, run a session and see the Today
  and Week views update from local data.
- Reconnecting pushes the outbox in order; a replayed entry with a known UUID
  is accepted once and never duplicated (rule R13).
- Two devices editing the same log keep the version with the latest
  `updated_at`; the losing version is recorded in the sync report, not lost
  silently (`/docs/architecture/offline-sync.md`).
- Dashboard figures recompute after each successful sync.

## 5. Compliance rules

- Positive habit: meets the minimum when the logged value reaches it, and the
  target when it reaches the target.
- Negative habit: each day is clean or has a relapse; the streak counts days
  since the last relapse.
- Streaks count in the habit's frequency unit.

Acceptance criteria: rules R3 to R6 with their examples and edge cases, in the
user's timezone.

## 6. Automatic archive

- After 30 consecutive compliant periods the habit moves to the Archive.
- It leaves the Today view; it can still be logged and evaluated unless the
  user turns "keep logging" off (rule R8).

Acceptance criteria: rule R8; the nightly job (`/docs/architecture/background-jobs.md`)
archives at most once per habit and notifies in-app.

## 7. Milestones

- In-app congratulation and motivation messages at 7, 14, 30, 90, 180 and
  365 days, for positive and negative habits.

Acceptance criteria: rule R9; each milestone is created once per habit,
threshold and streak, in both languages, and shown on the next app open.

## 8. Weekly report

- Generated in-app when the user's week closes (local midnight after its last
  day), by their week start day.
- Details each habit against its minimum. Example: "Water: minimum 1.5 L,
  average 1.6 L, met. Quit smoking: 5 of 7 days."

Acceptance criteria: rule R11; one report per user and week, generated by the
background job in the user's timezone, readable from the Week view, never
emailed in the MVP (PDF and email are Phase 2). A local device alert at 09:00
on the first day of the new week when the user keeps the weekly report alert
on.

## 9. Week header

- Week number and date range, computed from the user's week start day.
  Example: "Week 46 · Nov 9 to 15".

Acceptance criteria: rule R12; localized dates (es, en).

## 10. Calendar integration

- Google Calendar, read-only, OAuth 2.0, in the MVP.
- Tokens encrypted at rest.
- Incremental sync with `syncToken` every 15 minutes (Celery) plus a manual
  sync button.
- The user chooses which calendars to include.
- If a linked block disappears from the calendar the habit is not deleted: it
  is flagged and keeps its history.
- The connector layer is designed so Microsoft Calendar and Google Fit can be
  added in Phase 2 without changing the core.

Acceptance criteria: `/docs/architecture/calendar-integration.md`; minimal scopes
(`calendar.readonly` plus `openid email` when used for sign-in); a `410 Gone`
from Google triggers a full resync; disconnecting revokes the token and deletes
the cached events; rule R14 for orphaned blocks.

## 11. Sessions module (pomodoro)

- Requires a connected calendar.
- Choosing a habit linked to a calendar series, measured in minutes or hours,
  is mandatory, validated on the client and the server. Free habits never
  have sessions.
- Read-only presets 25/5 and 50/10 plus custom ones (work, break, cycles,
  optional long break).
- Actions: start, pause, resume, skip break (on the device), finish or
  interrupt (sent to the server).
- Only real focus minutes count, even if the session is interrupted. The timer
  is computed from the start timestamp (not with intervals) so it survives the
  background and offline mode.
- The habit's time is the sum of its sessions. Example: minimum 2 h, target
  4 h; two sessions of 1 h 15 min meet the minimum.
- If a calendar block of the habit's series is in progress, the server
  suggests it and the session is associated with it.
- Local notification with sound and vibration at the end of work and of break,
  when the user keeps the focus alert on (synced account preference).
  iOS limitations documented: the PWA must be installed and background alerts
  are not guaranteed.
- Manual time is a session with source `manual`; source `timer` is
  preferred.

Acceptance criteria: `/docs/architecture/sessions-module.md`, rules R15 to R17.

## 12. Views (functional description only, no visual design)

- Today: active habits due today in priority order (linked blocks in
  progress first; archived habits never appear), quick check-in with the
  check-in labels and quick add values, relapse button for negative habits,
  the days of the current week (`week_days` of `GET /today`).
- Week: the week header, each day's compliance per habit, the weekly report
  once generated.
- Monthly calendar: compliance of each day (met, partial, missed, clean,
  relapse, frozen).
- Sessions: start a session for a linked habit, running timer, history of the
  day.
- Dashboard with a filter by week, month and quarter:
  - Indicators: global compliance, longest streak, habits at risk, coins.
  - Bars: compliance per habit.
  - Donut: compliance per category.
  - Line: weekly trend.
  - GitHub-style heatmap (own component).
  - Planned hours versus logged hours, separating session time and manual
    time.
  - Focus minutes per habit and per category.
- Archive: archived habits, their history, the "keep logging" switch,
  unarchive action.
- Settings: profile, timezone, week start day, language, calendar connection
  and calendar selection (with the number of events this week per included
  calendar), reminders permission, device alerts (end of a focus phase,
  weekly report), focus presets, CSV import, export and account deletion.

Acceptance criteria: each view reads from the local database first and never
blocks on the network; every figure matches the rules in `business-rules.md`
and the definitions in the glossary.

## 13. CSV import of habits

- Downloadable template, validation and a per-row error report.

Acceptance criteria: the template lists every habit field with its allowed
values; the import validates each row with the same rules as the habit form,
creates nothing when a row fails unless the user chooses "import valid rows",
and reports row number, field and message for each error, in the user's
language.

## 14. Gamification

- Coins for meeting habits.
- A streak freeze purchasable with coins that saves one missed period.
- Coin amounts and the freeze price are configurable settings
  (`COINS_PER_MINIMUM` 5, `COINS_PER_TARGET` 5, `STREAK_FREEZE_PRICE` 100,
  `/docs/VARIABLES.md`). A freeze is applied by the user to a closed,
  failed period within 48 hours. A user holds at most
  `STREAK_FREEZE_MAX_AVAILABLE` (3) available freezes.

Acceptance criteria: rules R18 and R19; every coin movement is a
`CoinTransaction`; parameters live in server configuration, not in code.

## 15. Privacy

- Export and delete the account and its data; cancel a pending deletion by
  signing in during the grace period.
- Withdraw or give again the sensitive data consent in Settings.
- Privacy policy aligned with Colombian Law 1581 of 2012 (Habeas Data) and
  prepared for GDPR.

Acceptance criteria: `/docs/privacy/privacy-requirements.md`; export is a
downloadable archive (JSON plus CSV) produced by a background job; deletion
requires a recent reauthentication and typing the account email, revokes
calendar tokens at once and removes the user's data within
the documented window; signing in during that window (email and password,
or Google) offers to cancel the deletion, which restores the account as it
was except the Google Calendar connection, and declining keeps it scheduled
and signs the user out (owner decision, 10-11-2026); the sensitive data
consent is withdrawn or given again with a switch in Settings, with a
confirmation before withdrawing, and withdrawing deletes no data.

## 16. Internal commercial integration (operational)

Not an end-user feature: the company's back-office, Lúmina OS, reads account
and activity facts of Mikairo through the internal API of the Lúmina W
Internal Product Integration Standard (LW-STD-IPI 1.0.0). Added by the owner
on 01-12-2026; design in `/docs/adr/0015-internal-commercial-integration-with-lumina-os.md`.

- Internal read-only namespace `/internal/commercial/v1/` with the `accounts`,
  `events` and `activity` capabilities (`/docs/api/internal-commercial.md`).
- Account lifecycle events recorded at the source, including the purge.
- Daily activity aggregates (registered, new and active users, feature
  adoption), counts only.

Acceptance criteria: the standard's contract test kit passes against
staging; every negative authentication case of SR-27 is refused; no response
contains a field outside the contract or any personal, habit, log, focus,
calendar or coin data (SR-28); every registration, deletion request,
cancelled deletion and purge produces exactly one event in the same
transaction as the change; the purge leaves only a tombstone; the namespace
answers `404` while `INTERNAL_COMMERCIAL_API_ENABLED` is off, and it is not
enabled in production before the privacy policy names the new purpose
(`/docs/privacy/privacy-requirements.md`).

## Out of the MVP

Phase 2, Phase 3+ and the backlog are only in `/docs/ROADMAP.md`. Nothing there
is designed, estimated or started before every item above is done.
