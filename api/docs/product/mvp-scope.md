# MVP scope

Last updated: 17-12-2026

The MVP is the only scope under construction. Each item below has acceptance
criteria; an item is done when every criterion holds, is covered by tests
(`/docs/quality/testing-strategy.md`) and meets the definition of done
(`/docs/quality/definition-of-done.md`). Anything not listed here is out of the
MVP and lives only in `/docs/roadmap.md`.

Rules referenced here are detailed in `business-rules.md`. Entities are in
`/docs/data-model/erd.md`. The app starts with the fixed life-area tree and
no habits or goals. Items 2, 3, 5, 6, 8, 11, 14 and 17 follow ADR 0019
(owner decision, 17-12-2026), which wins where a rule still says otherwise.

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

## 2. Life areas

- A fixed tree of six areas (Salud, Relaciones, Trabajo, Educación, Dinero,
  Propósito), their categories and their subcategories, the same for every
  user and translated (es, en).
- Each subcategory is a single noun with one polarity (build or quit) and
  the units it allows. Under a subcategory the user may add one node of
  their own.

Acceptance criteria:

- Users cannot create, rename or delete areas, categories or subcategories.
- Every habit and goal sits in the tree; a habit sits in a subcategory or a
  user node, and its kind is the polarity of that branch.
- The tree is in the business rules; until the owner approves its content it
  is not seeded.

## 3. Habits

- No limit on count. Positive (build) or negative (quit), set by the
  subcategory. Title, optional personal notes, mandatory subcategory or user
  node, optional goal. Link type `calendar` or `free`. Unit from the
  subcategory's allowed list, stored as integers in a base unit. Minimum and
  target, both mandatory; negative habits call the minimum a limit. Repeatable
  habits with an optional serving and optional moments of the day.
  Frequency daily, weekly, biweekly, monthly or quarterly with chosen days and
  an end rule. Reminders. Status active or archived.

Acceptance criteria:

- A "minimum equals target" option disables the target and copies the
  minimum. Positive: minimum > 0, target >= minimum. Negative: 0 <= target <=
  limit, target 0 by default.
- A habit has an implementation horizon: its goal's period, or 30 days from
  its start by default (7 or 90 days on request); approval of the horizon
  offers to archive it, never archives it by itself.
- A `calendar` habit requires a goal, a calendar series held by no other
  active habit and a plan; its due days are its series' events.
- Positive minimum and target go up from the next period and down only when
  the horizon renews; a negative limit and target never go up, and the app
  proposes a lower limit after each approved week.
- Archiving freezes the habit (no logs, no evaluation, streaks kept) until it
  is unarchived. Reminders stay local notifications; server push is Phase 2.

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

- Day: failed, minimum, partial or target (for negative habits, the limit
  mirrors the minimum and exceeding it is a relapse that resets the streak).
- Week and biweekly: approved by the habit's own minimum (every due day, or X
  times). Month and quarter: approved when 90% of the due occurrences reach
  the minimum, rounded up.
- Above the day: failed, approved or approved at target. Every horizon
  stores its percentage; streaks are kept per horizon.

Acceptance criteria: ADR 0019 section 4 and the rules that replace R3 to R6,
in the user's timezone.

## 6. Archive proposal

- When a habit or a goal is approved at the end of its horizon, the app
  shows its result and offers to archive it. Nothing is archived by itself.

Acceptance criteria: an archived habit leaves the Today view, refuses logs
and sessions, is not evaluated and keeps its streaks; unarchiving resumes it.

## 7. Milestones

- In-app congratulation and motivation messages at 7, 14, 30, 90, 180 and
  365 days, for positive and negative habits.

Acceptance criteria: rule R9; each milestone is created once per habit,
threshold and streak, in both languages, and shown on the next app open.

## 8. Reports

- Weekly, monthly and quarterly reports, generated in-app when each period
  closes, for every habit and every branch of the tree whatever its horizon.
- Compliance per habit and per branch, heatmap, planned versus focused time,
  focus per habit and branch, each goal against its expected pace, plan items
  done and moved. The monthly report breaks down weeks and days, the
  quarterly report months, weeks and days.

Acceptance criteria: one report per user and period, generated by the
background job in the user's timezone, with a notification; filters by
polarity, result, branch and goal; never emailed in the MVP (PDF and email
are Phase 2).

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
- Manual time does not exist: a session starts at most 5 minutes before an
  event of the habit's series and counts only while that event is current
  (ADR 0019). Each session shows the next pending plan items of its goal.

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
- Archive: archived habits and goals, their history, unarchive action.
- Goals: the goals of each horizon with their sub-goals, metrics, plan and
  linked habits, and read-only progress bars against the horizon.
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

- Coins per closed period of a habit's frequency (daily: minimum 2, partial
  4, target 6; weekly three times that) and per approved goal (weekly 20,
  monthly 100, quarterly 300; a sub-goal 30% of its parent). A failure
  deducts twice the reward, and the balance never goes below zero.
- An unpaid penalty of a monthly or quarterly goal locks goals of that
  horizon until repurchased at the penalty price.
- Streak freezes at 100 coins, at most three held, only for habits due every
  day: one day per week, never consecutive, one habit per day; they keep the
  streak but not the coins.

Acceptance criteria: ADR 0019 section 6; every coin movement is a
`CoinTransaction`; amounts live in server configuration, not in code.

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

## 17. Goals and plans

- SMART goals on weekly, monthly and quarterly horizons (calendar periods),
  at most one parent goal per period of each horizon, optionally nested
  (weekly in monthly in quarterly, same area). A parent goal has a SMART
  title, an area, metrics, how it is verified, notes and a plan; sub-goals sit
  in one category of the parent's area with their own metrics.
- Metrics with a minimum and a target: outcome metrics entered by the user,
  process metrics computed from habits and the plan.
- A plan of stages, topics, subtopics and micro-tasks with estimated minutes
  and optional dates, handed out to the sessions of the goal's calendar
  habits; unfinished items move to the next event of the same series.

Acceptance criteria: ADR 0019 sections 8 and 9; a goal is approved when
every metric reaches its minimum; a failed goal can be rescheduled to the
next free period with its metrics, habits and pending items.

## Out of the MVP

Phase 2, Phase 3+ and the backlog are only in `/docs/roadmap.md`. Nothing there
is designed, estimated or started before every item above is done.
