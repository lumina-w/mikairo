# MVP scope

Last updated: 28-12-2026

The MVP is the only scope under construction. Each item below has acceptance
criteria; an item is done when every criterion holds, is covered by tests
(`api/docs/quality/testing-strategy.md`) and meets the definition of done
(`api/docs/quality/definition-of-done.md`). Anything not listed here is out of the
MVP and lives only in `ROADMAP.md`.

Rules referenced here are detailed in `business-rules.md`. Entities are in
`api/docs/data-model/erd.md`. The app starts with the fixed life-area tree and
no habits or goals. Items 2, 3, 5, 6, 8, 11, 14 and 17 follow ADR 0019
(owner decision, 17-12-2026), and items 1 to 4, 7, 8, 11, 12, 17 and 18
follow ADR 0020 (owner decisions, 18-12-2026); the ADRs win where a rule
still says otherwise. Items 19 to 21 follow ADR 0021 (owner decisions,
28-12-2026), which closes the scope: new ideas go to Phase 2.

## Contents

<!-- toc -->
- [1. Accounts](#1-accounts)
- [2. Life areas](#2-life-areas)
- [3. Habits](#3-habits)
- [4. Offline logging](#4-offline-logging)
- [5. Compliance rules](#5-compliance-rules)
- [6. Archive proposal](#6-archive-proposal)
- [7. Milestones](#7-milestones)
- [8. Reports](#8-reports)
- [9. Week header](#9-week-header)
- [10. Calendar integration](#10-calendar-integration)
- [11. Sessions module (pomodoro)](#11-sessions-module-pomodoro)
- [12. Views (functional description only, no visual design)](#12-views-functional-description-only-no-visual-design)
- [13. CSV import of habits (removed)](#13-csv-import-of-habits-removed)
- [14. Gamification](#14-gamification)
- [15. Privacy](#15-privacy)
- [16. Internal commercial integration (operational)](#16-internal-commercial-integration-operational)
- [17. Goals and plans](#17-goals-and-plans)
- [18. Stopwatch](#18-stopwatch)
- [19. Vision](#19-vision)
- [20. Action plans](#20-action-plans)
- [21. Quarterly review](#21-quarterly-review)
- [Out of the MVP](#out-of-the-mvp)
<!-- tocstop -->

## 1. Accounts

- Registration and login with email and password, with email verification and
  password recovery sent through Brevo; or with Google (django-allauth).
- The user sets their timezone (IANA name) and their week start day.
- A first-run onboarding after sign in, completed once per account
  (`User.onboarding_completed_at`, stored on the server), with personal
  details, a birth date (minimum age 18), a password also for Google
  accounts and mandatory profiling questions (`onboarding.md`).
- The user can change their account email and set a profile photo (owner
  decision, 28-12-2026; the email change was in Phase 2).
- Total data isolation per user.

Acceptance criteria:

- A new account cannot log in until the email is verified; the verification
  and recovery emails arrive in the user's language (es or en).
- Google sign-in creates the account on first use and links to the existing
  account when the verified email matches.
- Changing the email needs a recent reauthentication and the confirmation of
  the new address; until then the current one keeps working, and it gets a
  notice when the change is done.
- The photo is optional, shown only to its owner, exported and deleted with
  the account; without one the app shows the initials.
- Timezone defaults to the browser's timezone on first login and can be
  changed in Settings; every date computation uses it (rules R1, R2).
- Week start day is any weekday, default Monday; changing it recomputes the
  week header and future reports (rule R12).
- Every API call that reads or writes user data is scoped to the
  authenticated user; a request for another user's object by id answers 404.
- Sessions use `httpOnly` cookies with CSRF protection
  (`api/docs/security/security-requirements.md`).
- Onboarding: every step but the calendar is mandatory; a user under 18 is
  refused (rule R31); the answers stay editable in Settings › Profile, where
  editing changes nothing created and only recomputes suggestions.

## 2. Life areas

- A fixed tree of eight areas (Salud, Relaciones, Trabajo, Educación,
  Dinero, Propósito, Ocio, Hogar), 27 categories and 138 subcategories, the
  same for every user and translated (es, en):
  `life-area-tree.md`.
- Each subcategory is a single noun with one polarity (build or quit) and
  the units it allows. Every category ends with "Otro", where the user
  creates a subcategory of their own.
- Labels (level 4): free names of up to 30 characters, created once and
  reused under any subcategory, at most one per habit.

Acceptance criteria:

- Users cannot create, rename or delete factory areas, categories or
  subcategories.
- Every habit and goal sits in the tree; a habit sits in a subcategory, and
  its kind is the polarity of that subcategory.
- "Otro" subcategories and labels follow rules R22 to R24: unique by name
  key, renamable, an "Otro" subcategory deletable only without active
  habits, a deleted label removed from its habits.
- The tree is seeded once its English names and suggested values are
  approved.

## 3. Habits

- At most 100 live habits (archived included, `habit_limit_reached`). Positive (build) or negative (quit), set by the
  subcategory. Title (3 to 60 characters, no digits), optional description
  (up to 280), mandatory subcategory, optional label, optional goal. Link
  type `calendar` or `free`. One evaluated unit from the subcategory's
  allowed list, stored as integers in a base unit, and an optional
  informational extra unit. Minimum and target, both mandatory and prefilled
  with suggested values; negative habits call the minimum a limit. Repeatable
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
- A `calendar` habit requires a goal, a subcategory that allows Time and a
  calendar series held by no other active habit; it has a backlog for its
  session plans (rule R27); its due days are its series' events.
- A title with the same name key as another habit of the same subcategory
  is refused (rule R24). The evaluated unit and the subcategory cannot be
  edited (rule R26).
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
- Habits, goals, labels, "Otro" subcategories, backlogs, reminders and
  presets are edited online and pulled for offline reading; the UI says when
  an edit needs the connection. The stopwatch, ticking session plan items
  and outcome metric readings work offline (rule R30, flow 20).

Acceptance criteria:

- With the network off, the user can check in, run a session and see the Today
  and Week views update from local data.
- Reconnecting pushes the outbox in order; a replayed entry with a known UUID
  is accepted once and never duplicated (rule R13).
- Two devices editing the same log keep the version with the latest
  `updated_at`; the losing version is recorded in the sync report, not lost
  silently (`api/docs/architecture/offline-sync.md`).
- Report figures recompute after each successful sync.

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

- In-app congratulation and motivation messages for positive and negative
  habits, by frequency: daily habits at 7, 14, 30, 90, 180 and 365 days;
  weekly and biweekly habits at 4, 12, 26 and 52 weeks; monthly and
  quarterly habits at 3, 6 and 12 months.

Acceptance criteria: rule R9; each milestone is created once per habit,
threshold and streak, in both languages, and shown on the next app open.

## 8. Reports

- Weekly, monthly, quarterly and yearly reports, generated in-app when each
  period closes, for every habit and every branch of the tree whatever its horizon.
- Compliance per habit and per branch, heatmap, planned versus focused time,
  focus per habit and branch, each goal against its expected pace, plan items
  done and moved. The monthly report breaks down weeks and days, the
  quarterly report months, weeks and days, the yearly report (owner decision of
  30-12-2026) quarters, months and days, next to the progress of the vision of
  that year.
- Each closed report is compared with the one before it and shows the trend of
  the last ones.
- Group evaluation (rule R29): any filter set is a group, approved by pooled
  occurrences at 90%, with the average of its habits' percentages shown as
  information; it pays no coins. The extra unit's trend and pace.

Acceptance criteria: one report per user and period, generated by the
background job in the user's timezone, with a notification; filters by
polarity, result, area, category, subcategory, goal and label; never emailed in the MVP (PDF and email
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

Acceptance criteria: `api/docs/architecture/calendar-integration.md`; minimal scopes
(`calendar.calendarlist.readonly` and `calendar.events.readonly` plus `openid email` when used for sign-in); a `410 Gone`
from Google triggers a full resync; disconnecting revokes the token and deletes
the cached events; rule R14 for orphaned blocks.

## 11. Sessions module (pomodoro)

- Requires a connected calendar.
- Choosing a habit linked to a calendar series, measured in minutes,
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
- A session starts only from 5 minutes before a block of the habit's series
  until it ends; the server attaches it to that block.
- Local notification with sound and vibration at the end of work and of break,
  when the user keeps the focus alert on (synced account preference).
  iOS limitations documented: the PWA must be installed and background alerts
  are not guaranteed.
- Manual time does not exist: a session starts at most 5 minutes before an
  event of the habit's series and counts only while that event is current
  (ADR 0019). Each session has its own plan, picked by the user from the
  habit's backlog; unfinished items come first in the next session, marked
  moved (rule R27). Free habits use the stopwatch (item 18).

Acceptance criteria: `api/docs/architecture/sessions-module.md`, rules R15 to R17.

## 12. Views (functional description only, no visual design)

The sidebar, mobile bar and detail pages are in `navigation.md`, which
wins over the list below where they differ (Habits absorbs Categories and
Archive, Calendar absorbs Week, Reports replaces Dashboard).

- Today: active habits due today in priority order (linked blocks in
  progress first; archived habits never appear), logging by unit (yes or
  no, a quantity or a serving), the stopwatch on free Time habits, relapse
  button for negative habits,
  the days of the current week (`week_days` of `GET /today`).
- Week: the week header, each day's compliance per habit, a link to the
  week's report once generated.
- Monthly calendar: compliance of each day (met, partial, missed, relapse,
  protected, pending).
- Sessions: start a session for a linked habit, running timer, history of the
  day.
- Reports (flow 17, replaces the Dashboard): weekly, monthly and quarterly
  tabs with a period navigator and a live preview of the open period;
  filters by build or quit, result, area, category, subcategory, goal and
  label pooled with R29; sections for habits, branches, heatmap, focused
  against scheduled time, goals, session plans, the extra unit and coins.
- Archive: archived habits and goals, their history, unarchive action.
- Goals: the goals of each horizon with their sub-goals, metrics, plan and
  linked habits, and read-only progress bars against the horizon.
- Settings: profile, timezone, week start day, language, calendar connection
  and calendar selection (with the number of events this week per included
  calendar), reminders permission, device alerts (end of a focus phase,
  reports), focus presets, export and account deletion.

Acceptance criteria: each view reads from the local database first and never
blocks on the network; every figure matches the rules in `business-rules.md`
and the definitions in the glossary.

## 13. CSV import of habits (removed)

Removed from the MVP by the owner on 18-12-2026: habits are created in the
app, and importing them (CSV or `.xlsx`) is a Phase 2 item of
`ROADMAP.md`. The number stays so the references to items 14 to 16 hold.

## 14. Gamification

- Coins per closed period of a habit's frequency (daily: minimum 2, partial
  4, target 6; weekly three times that) and per approved goal (weekly 20,
  monthly 100, quarterly 300; a sub-goal 30% of its parent). A failure
  deducts twice the reward, and the balance never goes below zero.
- Leaving an open stopwatch run or focus session without saving, after its
  first minute, deducts 2 coins (`FOCUS_LEAVE_COINS`).
- An unpaid penalty of a monthly or quarterly goal locks goals of that
  horizon until repurchased at the penalty price.
- Streak freezes at 100 coins, at most three held, only for today on a
  daily habit due today: one day per week, never two due days in a row, one
  habit per day; they keep the streak but not the coins.

Acceptance criteria: ADR 0019 section 6; every coin movement is a
`CoinTransaction`; habit coin amounts and the freeze price live in server
configuration (`COINS_MINIMUM`, `COINS_PARTIAL`, `COINS_TARGET`,
`STREAK_FREEZE_PRICE`); the frequency multipliers are a setting not read from
the environment, and the goal amounts and sub-goal share are constants of
`goals/services/closing.py`.

## 15. Privacy

- Export and delete the account and its data; cancel a pending deletion by
  signing in during the grace period.
- Withdraw or give again the sensitive data consent in Settings.
- Privacy policy aligned with Colombian Law 1581 of 2012 (Habeas Data) and
  prepared for GDPR.

Acceptance criteria: `api/docs/privacy/privacy-requirements.md`; export is a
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
on 01-12-2026; design in `api/docs/adr/0015-internal-commercial-integration-with-lumina-os.md`.

- Internal read-only namespace `/internal/commercial/v1/` with the `accounts`,
  `events` and `activity` capabilities (`api/docs/reference/internal-commercial.md`).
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
(`api/docs/privacy/privacy-requirements.md`).

## 17. Goals and plans

- SMART goals on weekly, monthly and quarterly horizons (calendar periods),
  at most three parent goals per period of each horizon, optionally nested
  (weekly in monthly in quarterly, same area). A parent goal has a SMART
  title (no digits), an area, a mandatory "why it matters", metrics, how it
  is verified and notes; sub-goals sit in one category of the parent's area
  with their own metrics.
- Metrics with a minimum and a target: outcome metrics entered by the user,
  process metrics computed from habits and from the backlogs of its
  calendar habits.
- Plans per session (ADR 0020 section 8): each calendar habit keeps a
  backlog, optionally grouped into stages, and each session gets the items
  the user picks; unfinished items come first in the next session of the
  same habit.

Acceptance criteria: ADR 0019 section 8 and ADR 0020 sections 5, 7 and 8;
a goal is approved when every metric reaches its minimum; a metric's
minimum and target are fixed once the period starts (rule R26); a failed
goal can be rescheduled to the next free period with its metrics, habits
and pending items.

## 18. Stopwatch

- A module of its own for free habits that use Time, as the evaluated or
  the extra unit, also started from a habit card in Today. Sessions stay for
  calendar habits.
- One stopwatch at a time, with pause and resume, computed from timestamps.
- "Log time" on its page picks an existing habit, which is required, and
  either starts the stopwatch or logs minutes already done today.

Acceptance criteria: rule R28; it keeps counting offline and with the app
closed; on stop the user confirms or adjusts the minutes, rounded to the
nearest minute (at least 1) and logged on the day it started.

## 19. Vision

- One vision per calendar year with objectives in the eight areas, images and
  four types (material, physical, measurable, experience or achievement), at
  most five active per area.
- Half-year, quarter and month checkpoints for the whole year, with a planning
  window before each period and at least one in every quarter and month.
- The year at a glance (flow 28, added on 30-12-2026): a summary against the
  expected pace, what needs a decision, the next dates, the areas and a view of
  the four quarters; then a projection, the balance of the year and carrying an
  objective to the next one.

Acceptance criteria: ADR 0021 sections 1 to 4, rules R32 to R34; every
checkpoint of the year can be written on the first day; nothing can be created
under a checkpoint before its window, and nothing is due before its period;
images are private to their owner and are part of the export and the deletion.

## 20. Action plans

- Tasks, savings plans and weekly routines for any checkpoint or goal, next to
  the session backlog of item 17.
- A monthly frequency of X times on any day.

Acceptance criteria: ADR 0021 sections 5 and 6, rules R35 to R37; no plan
changes a habit's result, streak or coins; the savings plan recalculates after
each contribution and projects the date at the current pace.

## 21. Quarterly review

- After each quarter the user keeps, adjusts or drops each objective and moves
  what a checkpoint is missing.

Acceptance criteria: ADR 0021 section 7, rule R38; past checkpoints never
change.

## Out of the MVP

Phase 2, Phase 3+ and the backlog are only in `ROADMAP.md`. Nothing there
is designed, estimated or started before every item above is done.
