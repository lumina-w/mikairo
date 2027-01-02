# Business rules

Last updated: 28-12-2026

> **Being rewritten (ADR 0019, 17-12-2026, and ADR 0020, 18-12-2026).** The
> owner moved goals, the fixed life-area tree, evaluation horizons and
> calendar plans into the MVP, then fixed the tree content, labels, units,
> session plans and the stopwatch. Where R2, R5, R13 and R15 to R17 below
> differ from
> `api/docs/adr/0019-goals-life-areas-and-horizons-in-the-mvp.md` or
> `api/docs/adr/0020-tree-content-labels-units-and-session-plans.md`, the ADRs
> win until these rules are rewritten. R3, R4, R6, R8, R9, R11, R18, R19, R20
> and R21 to R31 already follow them (R9, R11, R18 and R19 were rewritten
> with flows 17, 18 and 19 on 19-12-2026).

Every rule has an identifier (`R1`, `R2`, ...) that other documents and tests
reference: a test that covers a rule carries its id in its name
(`test_r3_...`). Rules are implemented in the `services/` packages of
`api` (`api/docs/architecture/backend-modules.md`), never in views or
serializers. Field names are the ones of `api/docs/data-model/erd.md`. All
computations happen in the user's timezone unless a rule says otherwise.

## Contents

<!-- toc -->
- [Time and periods](#time-and-periods)
  - [R1. The user's timezone defines "today"](#r1-the-users-timezone-defines-today)
  - [R2. Period boundaries](#r2-period-boundaries)
- [Compliance](#compliance)
  - [R3. Positive habit: minimum and target](#r3-positive-habit-minimum-and-target)
  - [R4. Negative habit: limit and target](#r4-negative-habit-limit-and-target)
  - [R5. Streaks](#r5-streaks)
  - [R6. Habit edited mid-period](#r6-habit-edited-mid-period)
  - [R7. Habit deletion versus archive](#r7-habit-deletion-versus-archive)
- [Archive and milestones](#archive-and-milestones)
  - [R8. Archive freezes a habit](#r8-archive-freezes-a-habit)
  - [R9. Milestones by frequency](#r9-milestones-by-frequency)
- [Reports and week](#reports-and-week)
  - [R10. Habits at risk](#r10-habits-at-risk)
  - [R11. Reports](#r11-reports)
  - [R12. Week header and week start day](#r12-week-header-and-week-start-day)
- [Offline and sync](#offline-and-sync)
  - [R13. Idempotent logs and sessions](#r13-idempotent-logs-and-sessions)
  - [R14. Calendar series removed](#r14-calendar-series-removed)
- [Sessions](#sessions)
  - [R15. Session preconditions](#r15-session-preconditions)
  - [R16. Only real focus time counts](#r16-only-real-focus-time-counts)
  - [R17. Planned versus focused time](#r17-planned-versus-focused-time)
- [Gamification](#gamification)
  - [R18. Coins](#r18-coins)
  - [R19. Streak freeze](#r19-streak-freeze)
- [Import](#import)
  - [R20. CSV import (removed)](#r20-csv-import-removed)
- [Life-area tree, labels and units](#life-area-tree-labels-and-units)
  - [R21. The tree](#r21-the-tree)
  - [R22. "Otro" subcategories](#r22-otro-subcategories)
  - [R23. Labels](#r23-labels)
  - [R24. Names, keys and titles](#r24-names-keys-and-titles)
  - [R25. Units and the extra unit](#r25-units-and-the-extra-unit)
  - [R26. Editing habits and goals](#r26-editing-habits-and-goals)
- [Session plans and the stopwatch](#session-plans-and-the-stopwatch)
  - [R27. Backlog and session plans](#r27-backlog-and-session-plans)
  - [R28. Stopwatch](#r28-stopwatch)
- [Groups and offline scope](#groups-and-offline-scope)
  - [R29. Group evaluation](#r29-group-evaluation)
  - [R30. What works offline](#r30-what-works-offline)
- [Accounts](#accounts)
  - [R31. Minimum age](#r31-minimum-age)
- [Vision and action plans](#vision-and-action-plans)
  - [R32. Vision and objectives](#r32-vision-and-objectives)
  - [R33. Checkpoints and the planning window](#r33-checkpoints-and-the-planning-window)
  - [R34. A checkpoint as the main goal](#r34-a-checkpoint-as-the-main-goal)
  - [R35. Tasks](#r35-tasks)
  - [R36. Savings plan](#r36-savings-plan)
  - [R37. Routine](#r37-routine)
  - [R38. Quarterly review](#r38-quarterly-review)
<!-- tocstop -->

## Time and periods

### R1. The user's timezone defines "today"

- Every date boundary is computed in the user's IANA timezone
  (`User.timezone`), never in the server's or the browser's timezone.
- A `HabitLog` stores the `local_date` (`YYYY-MM-DD`) it belongs to, chosen on
  the device with the account timezone. The app logs only today,
  from midnight to midnight (owner, 30-12-2026): another day shows everything
  disabled with its reason. The server accepts any date from the habit's start
  date (`start_date`) to one day after the user's current local date, so that a
  log made offline still syncs after its day and a device clock ahead of
  midnight loses none.

Edge cases:

- **The user changes timezone.** Past logs keep their `local_date`; closed
  `PeriodResult`s are not recomputed. Open periods and future evaluations use
  the new timezone from the change onward. The evaluation job uses the
  timezone in force when it runs.
- **Travel without changing the setting.** The device logs with the account
  timezone. The Settings view shows a notice when the device timezone differs.
- **Daylight saving transitions.** A 23 or 25 hour day is still one
  `local_date`. Session durations come from UTC instants, so a session across
  a transition counts its real seconds.

### R2. Period boundaries

- Daily: one `local_date`. A daily habit with `schedule_days` is due only on
  those ISO weekdays; other days are `not_due` and never break a streak. A
  calendar habit is daily and due on the days its series has an event (R14).
- The first period of a habit is the one that contains its start date; its
  logs start on that date. A weekly habit that starts after the first day of
  the week requires `ceil(times × days left / 7)`, at least 1 and at most
  the chosen weekdays left (flow 06): "3 times" started on a Wednesday of a
  Monday week asks for 3 × 5 / 7, rounded up to 3; started on a Saturday,
  1. The same rule prorates a transition week (R12, flow 04).
- Weekly: seven days starting on the user's `week_start_day`.
- Monthly: the calendar month in the user's timezone. A monthly habit may
  also be due X times on any day of the month, 1 to 28 (`any_day`, flow 23,
  only habits to build): it is approved when X days reach the minimum. Its
  first month asks for `ceil(times × days left / days of the month)`.
- A period closes at the user's local midnight after its last day. The
  hourly evaluation job (`api/docs/architecture/background-jobs.md`) evaluates every
  closed, not yet evaluated period.

## Compliance

### R3. Positive habit: minimum and target

Rewritten on 18-12-2026 with the habit core (ADR 0019 sections 3 and 4).

- **Quantities** are integers in the unit's base unit (minutes, milliliters,
  grams, steps, times; `yes_no` is 1 or 0). A free habit that is measured always
  sums the logs of its day (`repeatable`, worked out by the server; owner,
  30-12-2026): 10 minutes in the morning and 10 at night are 20. It may have a
  `serving`: each tap adds one, and `minimum` and
  `target` are whole servings. A calendar habit's day value is its focused
  minutes (R16).
- **Day state**: below the minimum `failed`, at the minimum `minimum`,
  between the two `partial`, at or above the target `target`.
- **Above the day** every due occurrence counts. A day, week or biweekly
  period needs all of them at the minimum; a month or quarter needs 90%,
  rounded up (31 due days need 28), except a month asked for X times on any
  day, which needs them all. The period is `approved_target` when the
  rule holds at the target, `approved` when it holds at the minimum, else
  `failed`. A weekly or monthly "X times" or quarterly habit counts the days that
  reached each level, capped at the times it requires.
- Every frequency is judged on several horizons (flow 10); the first, its
  own, pays coins, takes freezes and drives milestones.
- Day status shown by the views (`DayStatus`): `failed`, `minimum`,
  `partial` or `target` for the due days of day-specific forms; `pending`
  for today until it reaches a state, and for later days (a habit to quit is
  `pending` today until its first log, and `failed` as soon as it goes over
  its limit); `not_due`;
  `protected` (R19); `logged` or `empty` for the days of counted forms
  (weekly or monthly X times, quarterly), and `not_due` for a weekday they do
  not count.
- **Share of a week or a month in Calendar** (owner, 31-12-2026): what was met
  over what applied and has closed. A `not_due` day is in neither. The days of
  a counted form are not due days; its times count in the total of the
  week and of the month where its own period closes: 2 of 3 times adds 2 met
  and 1 missed.
- **Weeks of a month in Calendar** (owner, 01-01-2027): in the list of the
  month, a week split between two months counts in each one only the days of
  that month, and its times where their period closes. So its total may differ
  from the one of the Week view, and the weeks add up to the total of the month.
- **Share of a day with habits asked by times** (owner, 31-12-2026): the share
  of one day in Calendar also counts the days of the counted forms
  (`times_result`), and no total changes. A logged day is `met` when it reaches
  the minimum or keeps the limit; else `missed` once it is over and `open`
  today. A log on a weekday the habit does not count is in no share. A day
  without a log counts only when the period asks for every day it
  may be done on (5 times on Monday to Friday): `missed` once over, or `met` for
  a habit to quit (R4), and `open` today and later. Any other day without a log
  is free, and so is one of a period with archived days, which is never judged.
  A day has a final share only once it is over, every habit due that day has its
  result and there was one; only such a day is in the days met. The month leaves
  every other day blank. The week always shows a figure (owner, 01-01-2027):
  today, and a past day with a result missing, what was met so far over
  everything due, the open habits included; a day to come and one with nothing
  due, 0%. Each says why it is not final or does not count. The total of the
  period is its figure so far: the results already settled, never an open one.
- **Habits shown in a week or a month of Calendar** (owner, 31-12-2026): only
  those with an occurrence in it (`occurs`): a due day, a log, or times asked
  for. A weekly "X times" habit asks for them in every week with a day it may be
  done on; a monthly one, in its month and in the week where the month ends with
  times missing; a quarterly one, where its quarter ends with its time missing.
- **Heat levels of a share** (owner, 31-12-2026), the same in the week, the month
  and the reports, from the rounded percentage: 0 at 0%, 1 under 50%, 2 under
  75%, 3 under 90%, 4 from 90%.
- **Minimum of a weekday or an area in the month of Calendar** (owner,
  31-12-2026): a flat 90%, the group rule of R29: several habits together are
  approved at 90%, in a week and in a month. Nobody types it, and the rule of
  each habit on its own does not change.

Example: water, minimum 2000 ml, target 3000 ml, daily. Logs of 500, 700 and
900 ml sum 2100 ml: `partial`, approved at the minimum.

Example: run, weekly, 3 times, minimum 20 minutes. Runs of 25, 15, 30 and 40
minutes on four days: three days at the minimum, the week is `approved`.

Edge cases:

- **A log with value 0** is allowed (an explicit "nothing today") and never
  meets.
- **Negative values** are rejected (`validation_error`).
- **A yes or no habit** takes one log a day (`day_already_logged`); its answer
  is edited.

### R4. Negative habit: limit and target

Rewritten on 18-12-2026 with the habit core (ADR 0019 section 3).

- A habit to quit has a limit (`minimum`) and a target at or under it, in the
  same units as a positive habit; quitting outright is a limit and target of
  0. A yes or no habit to quit always has both at 0, so one relapse fails its
  day (owner, 30-12-2026).
- It is never a calendar habit: a focus session is time to reach, not to
  avoid (owner, 30-12-2026).
- **Day state**: above the limit `failed`, at the limit `minimum`, between
  the two `partial`, at or under the target `target`. A due day with no log
  counts as 0, so it closes at the target (owner decision, 18-12-2026).
- Periods above the day follow R3: all occurrences, or 90% for months and
  quarters, within the limit.
- The limit and the target never go up once set
  (`limit_cannot_increase`).

Edge cases:

- **A relapse logged for a past day** re-evaluates that period and every
  later one, recomputes the streaks and revokes milestones that no longer
  hold (R9).

### R5. Streaks

- A streak is the number of **consecutive due periods** that are
  `met_minimum` or `protected_by_freeze`, counted in the habit's frequency
  unit (days, weeks or months). `not_due` days are skipped, not counted.
- The current period never breaks the streak while it is open; views show it
  as in progress and, for a build habit, add it to the streak once it is
  met; a quit habit's open period never adds.
- Periods that touch a day the habit was archived are not evaluated (R8):
  they are skipped, like `not_due` days, so the streak is paused, not
  broken.
- `current_streak` and `best_streak` are caches recomputed when a period
  closes and when a log, a session or a freeze changes a closed period.
- A closed period that ends a run of at least 3 writes one `streak_lost`
  notice, deleted if the run is put back (flow 18, decision 8).

### R6. Habit edited mid-period

- A change to `minimum`, `target`, `frequency`, `schedule_days`,
  `times_per_period`, `monthly_mode`, `nth_week` or `month_days` applies
  **from the next period**: the service writes a `HabitConfigVersion` with
  `effective_from` = the start of the next period, and the habit keeps its
  current rules until then. The API returns the pending version as
  `scheduled_config`; a second change replaces it.
- When the frequency changes, `effective_from` is the first boundary of the
  **new** frequency on or after the end of the current period (daily to weekly
  on a Wednesday: the next week start).
- Lowering a positive habit's minimum or target waits for the next
  implementation horizon (owner decision, 18-12-2026). A habit to quit never
  raises them (R4).
- A calendar habit has no frequency to change: the schedule fields sent for it
  are ignored (R14). Its minimum and target follow this rule like any other.
- Exception: before the habit starts or on its creation day the change
  applies at once and replaces the first version, since the habit is still
  being set up (owner decision, 09-11-2026).
- Every `PeriodResult` points at the `HabitConfigVersion` that governed it, so
  history keeps the rules in force at the time.
- Title, description, label, extra unit, moments, end, implementation
  horizon, reminders and calendar series apply at once. The subcategory,
  kind, unit, repeatable, serving and link type never change after
  creation.

### R7. Habit deletion versus archive

- Deleting is a soft delete (`deleted_at`): logs, sessions and results stay
  for the export until the account is purged; the habit disappears from every
  view, its streak stops and new logs for it are refused (`not_found`).
- Archive (R8) is reversible and keeps the habit visible in the Archive view,
  never in the Today view.

## Archive and milestones

### R8. Archive freezes a habit

Replaced on 17-12-2026 (ADR 0019 section 5); built with flows 06 to 10 on
18-12-2026. The automatic archive after 30 met periods, `archived_reason`
and the "keep logging" switch are gone.

- Only the user archives a habit. When a horizon closes approved, the app
  offers to archive it (`HabitHorizon.archive_offered_at`); it never
  archives by itself.
- An archived habit never appears in the Today view, refuses new logs and
  focus sessions (`422 habit_archived`, also per item in `POST /sync/push`),
  frees its calendar series and is not evaluated: a period that touches an
  archived day has no `PeriodResult` and earns no coins, and the streak
  neither grows nor breaks. Its logs can be deleted but not edited.
- Unarchiving resumes the habit from that local day; the archived days are
  never evaluated, its streaks resume where they stopped, and a new horizon
  opens when the last one has closed.

### R9. Milestones by frequency

- Thresholds by the habit's frequency (ADR 0020 section 11, flow 18): daily
  habits 7, 14, 30, 90, 180 and 365 days; weekly and biweekly habits 4, 12,
  26 and 52 weeks; monthly and quarterly habits 3, 6 and 12 months.
- The run is the habit's own streak: consecutive met or protected periods of
  its primary horizon. A biweekly period counts two weeks, a quarter three
  months; archived days are not counted.
- When the run reaches a threshold, one `Milestone` is created per habit,
  unit, threshold and run (`streak_started_on`), plus one `milestone`
  notification. Its message depends on the kind and the unit ("N days in a
  row" for build habits, "N weeks clean" for quit habits).
- After a change of frequency the unit follows the current frequency; runs of
  the previous frequency keep their milestones.
- A retroactive change that breaks the run sets `revoked_at` on its
  milestones (hidden, never deleted) and deletes their notifications. A new
  run can earn the same threshold again.

## Reports and week

### R10. Habits at risk

- A positive habit is at risk when more than `AT_RISK_ELAPSED_RATIO` (0.7) of
  the current period has elapsed and it is not yet `met_minimum`. A negative
  habit is at risk when it has a relapse in the last 7 days.

### R11. Reports

- One report per closed week of the user (R12), calendar month, calendar
  quarter and calendar year (flow 17). The job builds it right after the period closes (local
  midnight after its last day), once its period results exist, and a
  `report_ready` notification (`horizon`, `period_start`) announces it.
  A later change of a period result, a session or a goal closing inside the
  period rebuilds it (same row, new `generated_at`, no new notification). A
  period where nothing was evaluated has no report.
- Each habit counts with its result of the report's horizon; without one (a
  monthly habit in a week) with its day results inside the period, pooled
  with the R29 rule; a habit with neither (a quarterly habit in a week or a
  month) is listed as `not_evaluated` and stays out of every group. No habit is
  evaluated on a year: a yearly line adds the habit's four quarters, each one as
  its quarterly report counts it, and takes its result with the R29 rule.
- `payload` keeps one line per habit (result, due, met and at-target
  occurrences, compliance, total and average per due occurrence, day states,
  best streak up to the period's end, coins and freezes, focused against
  scheduled minutes and session plans of calendar habits, the extra unit
  with its trend and the pace of Time and Distance), the R29 summary of all
  habits, the groups of build, quit and every branch, goal and label, the
  heatmap of the period's days (levels 0 to 4), the goals of the period and
  of shorter horizons ending in it (a year leaves out the weekly ones), the
  coins (net, freeze purchases excluded) and the weeks, months and quarters it
  breaks into (a week belongs to the month of its fourth day; a year lists its
  quarters and months).
- The open period is served as a live preview built on request and never
  stored. Filters are pooled on the device from the habit lines.
- When `User.notify_reports` is on, the PWA also fires a local device alert
  at 09:00 local time on the first day of the new week, month, quarter or year
  (the report exists by then). Never emailed or exported as PDF in the MVP.

### R12. Week header and week start day

- The week is the seven days starting on `week_start_day` (`0 = Monday`). The
  week number is the ISO week number of the week's Thursday-equivalent day:
  the fourth day of the user's week. `GET /today` returns `week.number`,
  `week.start` and `week.end`, plus `week_days` (the seven days of the week
  with the counts of `GET /calendar/month`); the client formats "Week 46 · Nov 9 to 15" (en)
  and "Semana 46 · 9 al 15 de nov" (es).
- **Changing `week_start_day`** (flow 04): the new weeks start on the first
  new start day on or after today, and the week in progress ends the day
  before it, a **transition week** of one to seven days. Earlier weeks keep
  their boundaries, results, coins and reports; every week boundary reads the
  history (`WeekStartChange`). A change still pending is replaced by the next
  one.
- **The transition week** is evaluated on the days it has: weekday habits
  need their due days inside it, "X times" habits `ceil(X × days / 7)` (at
  least 1). The biweekly period that holds it ends with it and the next
  starts on the new start day. It has its own weekly report, numbered and
  counted in the month of its last day.

## Offline and sync

### R13. Idempotent logs and sessions

- `HabitLog` and `FocusSession` are created with an `id` generated on the
  device (UUID v4) and carry the device's `updated_at`.
- The server upserts by `(user, id)`: a replay with the same id and the same
  `updated_at` is `duplicate` (no change); a newer `updated_at` is `applied`
  (last-write-wins); an older one is `conflict` and the response carries the
  server version. An id that belongs to another user is `rejected` as
  `not_found` (never reveals ownership).
- An `updated_at` more than 24 hours in the future is replaced by the server
  time and the item is flagged `clock_skew`.
- Protocol detail in `api/docs/architecture/offline-sync.md`.

Edge cases:

- **Duplicate offline logs.** The same check-in sent twice: same id, one row.
- **The same habit logged on two devices.** Two ids: both rows kept and
  summed (R3), except for a habit that takes one log a day
  (`repeatable = false`): the later one is `rejected` with
  `day_already_logged`.
- **Soft-deleted habit.** Logs pushed for it are `rejected` with `not_found`.
- **Archived habit.** New logs and sessions pushed for it are `rejected` with
  `habit_archived` (R8).

### R14. Calendar series removed

- When a sync no longer finds a linked series (deleted, or its source
  excluded, or the connection removed), the series gets `is_active = false`,
  each linked habit gets `calendar_link_broken = true`, and a
  `calendar_link_broken` notification is created. Nothing is deleted.
- The habit keeps `link_type = calendar` and its history. The user relinks it
  to another series with `PATCH /habits/{id}`, or archives it. It never
  becomes `free`: the link type does not change after creation (R6).
- **Due days** (owner, 30-12-2026). A calendar habit is due on the local days
  on which an event of its series starts; several events the same day are one
  day. A day without an event, or whose events are cancelled or last all day, is
  `not_due`: it adds nothing, takes nothing and keeps the streak. The API says so
  with `follows_calendar`, always with the frequency `daily`.
- **Open and closed days.** Until today closes, its due day follows the calendar:
  moving the event of today to another day stops making today due, unless it
  already pays (next bullet). When a day
  closes, `HabitCalendarDay` stores whether it was due, with the events the app
  knew then, and it is never written again: deleting the event later, or the
  30-day cache dropping it, changes neither the result nor the coins. The days
  already over close before a sync, an exclusion, a disconnection or a change of
  series touches the events, so a late or failed sync changes no closed day.
- **A day that already pays keeps its result** (owner, 01-01-2027). Once the
  minutes of today reach the minimum while its series has an event that day,
  deleting or moving the event, or losing the series, changes neither the result
  nor the coins: `HabitCalendarDay` holds the day (`closed = false`). It applies to
  the minimum and to the target. While the day is open, a correction that still
  reaches the minimum keeps it; below the minimum and without its event the day is
  `not_due`, like any unmet day, and it counts again if the minutes reach the
  minimum again. Once closed, a correction is judged as on any closed day. An
  event moved to tomorrow makes tomorrow due too: each met day pays once, by its
  own date (R18).
- **A session already started keeps its day** (owner, 01-01-2027). If its event was
  deleted or moved before the session ended or reached the server, online or
  offline, it counts as if the event were still there: it is accepted, and its day
  keeps the result and the coins once its minutes reach the minimum.
  - The server remembers each block that had started and goes (`HabitLostBlock`)
    and decides from the times of the session: it started in that block, or up to
    5 minutes before it, and before the block was known to be gone. When it ends
    does not matter, and no flag of the client counts.
  - The day is the one the block starts on, also when the session ends after
    midnight; the minutes of each date are split as always (R16).
  - That moment is when the server learned of it, on the sync, the disconnection
    or the change of series: Google gives no reliable time of removal.
  - It is the only case that changes a closed day, and only from not due to due.
    The result is created then and pays once, by its date (R18).
  - A session started later holds nothing, and a day below the minimum stays
    `not_due`.
  - Blocks are remembered for the window of the calendar cache (30 days).
- **Without a live series** (broken link) there are no due days, except one held
  today, until the habit is relinked or the series comes back. Events already over at that moment do
  not count (`calendar_linked_at`).
- **Habits made before this rule** keep their history. The evaluation moves each
  one to it from its next period (R6), at once when it was created today.
- A series that comes back clears the flag on the next sync. Excluding a
  calendar keeps its linked series (inactive, without events), and
  reconnecting the same Google account keeps every series, so both come back
  without relinking (flow 12).
- The calendar blocks of two active habits never share time. Linking a habit to
  a series with a block, from now on, at the time of a block of another active
  habit answers `409 calendar_series_overlaps` with `existing_id`, and the
  picker does not offer it. Blocks that only touch and all-day events do not
  count. A habit unarchived into a clash comes back unlinked and flagged.
- One series holds one active calendar habit at most
  (`409 calendar_series_taken`); unarchiving a habit whose series another
  active habit took comes back unlinked and flagged.

## Sessions

### R15. Session preconditions

- A session needs: an active `CalendarConnection`, a habit with
  `link_type = calendar`, `calendar_link_broken = false`, unit `minutes`, not
  deleted and not archived (R8).
  Each failure answers `422` with a stable code:
  `focus_calendar_not_connected`, `focus_habit_not_linked`,
  `focus_calendar_link_broken`, `focus_unit_not_time`, `habit_archived`.
- A block of the habit's series in progress at the start, or starting
  within 5 minutes; the session is attached to it. Otherwise `422
  focus_no_block` with the next block's start (flow 16, decision 2). A session
  that started before its block was known to be gone is accepted, even with the
  link broken or the calendar disconnected (R14).
- Of two blocks of different active habits that share time, only the one that
  starts first takes a session; the other answers `422 focus_block_overlaps`
  with `overlaps_with` until one is moved. R14 refuses the clash when linking,
  so it only happens when an event moves in the calendar afterwards. Both stay
  visible, each with a notice (owner, 30-12-2026).
- At most one `in_progress` session per user (`409 focus_session_running`).
- Validated on the client too (start disabled with the reason).

### R16. Only real focus time counts

- The client keeps the timer from `started_at` and its own pause history
  (timestamps, never an interval counter) and reports `focused_seconds` when
  it closes the session. The server stores what it receives after checking
  `0 <= focused_seconds <= ended_at - started_at`, and no further than the
  end of the session's block: the minutes before the block count, the time
  after its end does not (`focus_seconds_exceed_duration` otherwise; flow 16,
  decision 3). A session pushed by sync is kept, with the time until the
  block's end. A session longer than 24 hours is rejected
  (`validation_error`).
- `status = completed` when the planned cycles finished, `interrupted` when
  the user stopped early: both keep their focused seconds.
- `status = abandoned` when the user leaves an open session without saving: no
  focused seconds, and out of every total, report, streak and history. Its
  plan stays, so the backlog items already ticked stay done. It never changes
  again and costs coins (R18). A closed session cannot become `abandoned`.
- Sessions are timed only: manual sessions no longer exist (flow 16,
  decision 1). Those recorded before keep `source = manual` and keep
  counting.
- The time of a calendar-linked habit measured in minutes is the sum
  of its sessions; `HabitLog`s are refused on it
  (`422 habit_tracked_by_sessions`).
- **Session across midnight**: its focused seconds are attributed to each
  local date in proportion to the wall-clock overlap of
  `[started_at, ended_at]` with that date (remainder to the last date).
- **Block**: the server attaches the startable block of R15 as
  `event_instance`; `suggested_event_instance` is always null.

Example: habit "Deep work", minimum 2 h, target 4 h. Two sessions of 75
focused minutes give 2.5 h: `met_minimum`, not `met_target`.

### R17. Planned versus focused time

- Planned hours of a linked habit in a range are the durations of the
  non-cancelled, non-all-day instances of its series in that range.
- Reports show focused minutes against these scheduled minutes (R29); the
  past manual sessions count as focused.

## Gamification

### R18. Coins

- Settings (server configuration, `api/docs/VARIABLES.md`): `COINS_MINIMUM` (2),
  `COINS_PARTIAL` (4) and `COINS_TARGET` (6) are the daily amounts; weekly,
  biweekly, monthly and quarterly periods multiply them by 3, 6, 12 and 36
  (flow 19). A failed period deducts twice the minimum of its frequency.
- A period of the habit's own frequency pays by its level: a day by its
  state (`minimum`, `partial`, `target`, R3); a longer period `target` when
  `approved_target`, `partial` when approved with at least half of the
  needed occurrences at the target, else `minimum`. Reasons
  `habit_minimum`, `habit_partial`, `habit_target`, `habit_failed`.
- Coins are settled by the evaluation job when a period closes, never at
  check-in. The first movement has key `habit:<habit>:<period_start>`;
  `PeriodResult.coins` keeps the amount settled, and a re-evaluation that
  changes it writes one `adjustment` for the difference (key
  `adjust:<habit>:<period_start>:<n>`). The balance never goes below zero (a
  deduction is capped, and the capped part is not taken later).
- A frozen day keeps its `habit_failed` deduction; periods that touch a day
  the habit was archived are not evaluated and earn nothing (R8).
- An approved implementation horizon gives a bonus once (`HabitHorizon.bonus`):
  a `bonus` streak freeze while the user holds fewer than
  `STREAK_FREEZE_MAX_AVAILABLE`, else `horizon_bonus` coins equal to
  `STREAK_FREEZE_PRICE`. It is never taken back.
- Leaving an open stopwatch run or focus session without saving (owner,
  01-01-2027) keeps no time, creates no log and deducts `FOCUS_LEAVE_COINS`
  (2), capped at the balance like every deduction. Reason `focus_left`, with
  the habit, once per run or session (key `focus_left:<run or session id>`),
  when the server receives it, directly or by sync push.
  - It is free less than 60 seconds after `started_at`, by wall clock, pauses
    included, at the device's instant of leaving and not at its arrival.
  - It is free when the server closes it (habit archived or deleted, account
    deletion) and when its habit is archived by the time it arrives.
  - Deleting an open session, or a pushed delete of an open run, is leaving
    it. Deleting a closed session costs nothing, and neither does saving,
    early or not.
- A locked goal horizon (`GoalLock`) is lifted by
  `POST /store/goal-locks/{horizon}/repurchase` (`Idempotency-Key` required),
  which pays the sum of its open locks in one `goal_lock_repurchase`
  transaction, all or nothing (`422 insufficient_coins`, 404 when nothing is
  locked).
- `User.coin_balance` is the cached sum of the transactions.
- Closing a goal (flow 14) pays `goal_approved` (20 weekly, 100 monthly, 300
  quarterly; a sub-goal 30% of that) or deducts `goal_failed` (twice that),
  once per goal (`idempotency_key = goal:<goal>:<reason>`), payments before
  penalties when a goal and its sub-goals close together. The uncovered part
  of a failed monthly or quarterly parent goal's penalty writes a `GoalLock`.

### R19. Streak freeze

- Bought with `STREAK_FREEZE_PRICE` coins (`POST /store/streak-freezes/purchase`,
  `Idempotency-Key` required): one `StreakFreeze` `available` plus a
  `freeze_purchase` transaction. `422 insufficient_coins` otherwise.
- A user holds at most `STREAK_FREEZE_MAX_AVAILABLE` (3) freezes with status
  `available` (owner decision, 10-11-2026). A purchase while the user already
  holds that many is refused with `422 freeze_limit_reached` and charges
  nothing (no transaction, no freeze). A replay of an earlier successful
  purchase with the same `Idempotency-Key` still returns the original
  response.
- Applied by the user (`POST /habits/{id}/streak-freeze` with
  `period_start`) to **today**, until local midnight, on a daily habit that is
  due today and not met yet (owner decision, 30-12-2026, flow 19 decision 8).
  Never a past day, a future day or a day the habit is not due. At most one
  frozen day per habit and week (the user's week start), never two due days in
  a row of a habit, and one habit per day. `GET /store/streak-freezes/today`
  lists every active habit with the reason when it cannot be protected, and
  `GET /store/streak-freezes/events` what happened to each freeze (bought,
  earned, used).
- The freeze becomes `used` with `used_on_date` at once and is not returned
  when the habit is met later. If the day closes unmet, its period gets
  `protected_by_freeze = true`.
- Errors: `freeze_not_available`, `freeze_not_today`, `freeze_day_not_due`,
  `period_not_failed` (already met), `period_already_protected`,
  `freeze_habit_not_eligible`, `freeze_week_used`, `freeze_consecutive_day`,
  `freeze_day_taken`; on purchase, `insufficient_coins` and
  `freeze_limit_reached`.
- A frozen day counts as met for its week and month, keeps the day streak
  alive without adding to it (no streak or milestone day), still deducts its
  coins and counts as failed for the implementation horizon.

## Import

### R20. CSV import (removed)

Removed from the MVP by the owner on 18-12-2026, with its endpoints and its
`ImportJob` model. The number stays so the later rules keep theirs; a habit
import is a Phase 2 item of `ROADMAP.md`.

## Life-area tree, labels and units

### R21. The tree

- Every habit and goal sits in the fixed tree of
  `api/docs/product/life-area-tree.md`: 8 areas, 27 categories and 138 factory
  subcategories, each with one polarity and its allowed units. That file is
  part of these rules.
- A habit sits in a subcategory (factory or "Otro"), never higher. Its kind
  is the polarity of that subcategory.
- A goal sits in an area and, optionally, in a category of it; a sub-goal in
  a category of its parent's area (ADR 0019 section 8). The app always asks for
  the category of a monthly or weekly goal.

### R22. "Otro" subcategories

- Created by the user inside one category: one word, letters only, with a
  polarity chosen at creation and never changed.
- Unique by name key (R24) inside the category, also against the `es` and
  `en` names of the factory subcategories of that category:
  `subcategory_name_taken`.
- Private to the user and reusable by their habits. Every unit is allowed.
- Renamable, with the key checked again. Deleting one with an active habit
  is refused with `subcategory_in_use`; an archived habit keeps its
  subcategory.

### R23. Labels

- Free text of 1 to 30 characters, letters and spaces only, unique per user
  by name key (R24): `label_name_taken`. Creating a name that matches an
  existing key offers the existing label.
- At most one label per habit, under any subcategory. No units, nothing
  below.
- A label's page shows the habits carrying it, the goals those habits feed,
  their sessions and compliance; reports filter by label.
- Renamable, with the key checked again. Deleting a label removes it from
  its habits and changes nothing else.

### R24. Names, keys and titles

- **Name key** of labels, "Otro" subcategories and habit titles: lowercase,
  accents and diaeresis stripped (ñ stays distinct from n), trimmed, inner
  spaces collapsed to one. For labels and "Otro" subcategories, digits and
  special characters are refused with `name_invalid_characters`, never
  dropped silently. A habit title's key ignores punctuation; digits in a
  title are refused with `title_has_digits`.
- The display name keeps the user's casing, trimmed and with single spaces.
- A custom name is stored in the language it was created in, with an
  optional name in the other language; without it the original is shown in
  both. Nothing is machine translated.
- **Habit title:** 3 to 60 characters, no digits (`title_has_digits`). An
  infinitive verb is suggested, never enforced. Description optional, up to
  280 characters.
- A habit title whose key equals the key of another habit (active or
  archived) in the same subcategory is refused with `habit_title_taken`. The
  same title in another subcategory is allowed.
- **Goal title:** no digits. "Why it matters" is mandatory.

### R25. Units and the extra unit

- The units are those of ADR 0020 section 6, stored as integers in their
  base unit.
- A habit has exactly one evaluated unit, from its subcategory's allowed
  list; frequency is not a unit. Minimum and target are prefilled with the
  suggested values of the subcategory and unit, and editable.
- Optionally, one **extra unit**, another unit of the same allowed list.
  Each log may carry an extra value. The extra value never changes a state,
  a percentage, coins or streaks. Reports show its trend, and the pace
  (minutes per kilometer) when the pair is Time and Distance.
- A calendar habit has unit Time; its subcategory must allow Time.

### R26. Editing habits and goals

- A habit's title, description, label, extra unit and frequency are
  editable; a new frequency applies from the next period. Its evaluated unit
  and its subcategory never change: the user archives it and creates
  another. Minimum and target follow ADR 0019 section 5.
- A goal's title, why, verification and notes are editable until its period
  ends, and so is a metric's title. After that only its final values are
  recorded, its tasks ticked and the goal closed (flow 14). A metric's starting value, minimum, target, unit and
  direction are fixed from the first day of the goal's period, and the
  deadline can only move later. Habits, new metrics and sub-goals can be
  added during the period.
- While a goal is open its category can change or be left empty, and a month
  or a week can be linked to an objective, moved to another or left without
  one (R34, owner, 30-12-2026).
- A goal, a sub-goal or a metric can be deleted only before its period
  starts (flow 13); after that a goal is only closed (flow 14). A goal keeps
  at least one metric, and a goal with a calendar habit linked cannot be
  deleted.

## Session plans and the stopwatch

### R27. Backlog and session plans

- Each calendar habit has a backlog: items with a title, optionally grouped
  into stages, in the user's order. It may be empty.
- Each focus session has its own plan: the backlog items the user picks for
  it. Items not done in a session are placed first in the plan of the next
  session of the same habit, marked `moved`. Items added during a session go
  to the backlog and to that session's plan.
- Session plan progress = items done / items planned for that session,
  stored with the session. A session with no items has no plan progress and
  is valid.
- Plan progress never changes a habit's state, percentage, coins or streaks
  (R16 and R17: time is the only condition).
- A goal's plan progress metric = items done from the goal's first counted
  day to its deadline / (items pending on the first counted day + items
  added until the deadline), over the backlogs of the calendar habits linked
  to the goal and, for a parent goal, to its sub-goals; deleted items leave
  both counts (flow 15, decision 5). A backlog finished before the goal
  cannot approve it.

### R28. Stopwatch

- Only for free habits whose evaluated or extra unit is Time. One running
  stopwatch per user; starting another is refused with
  `stopwatch_already_running`.
- Start, pause and resume are timestamps on the device; the elapsed time is
  computed from them, never counted with intervals.
- On stop, the user confirms or adjusts the minutes. The value is rounded to
  the nearest minute, at least 1, and logged on the `local_date` the
  stopwatch started. With Time as the extra unit it fills the extra value
  and the user enters the main value on the same screen.
- The resulting log is a normal `HabitLog`, idempotent under R13.
- Discarding an open run logs nothing and costs coins after its first minute
  (R18). Archiving or deleting the habit discards it for free.

## Groups and offline scope

### R29. Group evaluation

- A group is all habits, build, quit, an area, a category, a subcategory, a
  goal or a label, for a week, a month or a quarter.
- Group compliance = due occurrences of the group's habits that reached
  their minimum / all due occurrences of those habits in the period.
- The group is approved when that ratio is at least 90%, rounded up in
  occurrences. Approved at target counts occurrences that reached the
  target.
- The average of each habit's compliance percentage is shown next to it,
  informational only.
- Time per group: focused minutes / scheduled event minutes of its calendar
  habits.
- Group results pay no coins and change no habit, goal or streak.

### R30. What works offline

- Goals, labels, "Otro" subcategories and backlogs are created and edited
  online, like habits; the interface says so when offline.
- Logs, focus sessions, stopwatch runs, ticked session plan items,
  outcome metric readings, ticked tasks, ticked routine items, savings movements and the values of an objective recorded in Today work offline through the outbox (R13).
- Reminders, moments of the day and the stopwatch use local notifications.

## Accounts

### R31. Minimum age

- The birth date is mandatory during onboarding and the user must be 18 or
  older, computed in the user's timezone. A younger date is refused with
  `age_below_minimum` and is not stored. Detail in
  `api/docs/product/onboarding.md`.

## Vision and action plans

Added on 28-12-2026 (ADR 0021). R32 to R38 are built (flows 21
to 25). Each rule gets its edge cases in its flow
(`api/docs/flows/README.md`, flows 21 to 25).

### R32. Vision and objectives

- One vision per user and calendar year, created for the current year or the
  next one. Each objective sits in one area
  (R21) and has one type: material, physical, measurable, or experience or
  achievement.
- An objective starts as planned (To start) and the user moves it to active
  (In progress). Its first habit, goal or savings plan makes it active. A planned one takes the same plans and values,
  is never late, and enters the quarterly review (flow 27).
- Only a met objective is achieved, from the board, its page or the review
  (owner, 01-01-2027). A measured one is met at its target, its minimum is not
  enough, and it is achieved by itself on the day of the value, the contribution
  or the habit record that reaches it. An achievement is met when all its tasks
  are done and the user marks it; without tasks only the user can tell. Once
  achieved it stays, even if its value changes. The user can take it back, and
  then only a new record moves it again; editing its target never does.
- At most five planned or active objectives per area; achieved and dropped ones
  do not count.
- Progress is computed from habits, readings, contributions and tasks. The
  vision never pays or deducts coins.
- The progress of the year averages the objectives in progress and achieved;
  pace counts from the day an objective was started; behind is more than 10
  points under it; an achievement without tasks has no pace (flow 28).
- A year that ended is only read: nothing of it is created, edited, moved or
  deleted (owner, 31-12-2026). Two things still happen after it, because they
  look back: the review of its last quarter and its balance (R38). A value or a
  contribution a device recorded before the year ended is kept when it arrives
  later (R30).

### R33. Checkpoints and the planning window

- An objective is split into half-year, quarter and month checkpoints, all
  writable from the first day of the year: each one can be created, edited and
  deleted until its period ends.
- The year needs at least one checkpoint in every quarter and every month, of
  any objective (owner, 01-01-2027). Periods that ended are not asked for, and
  those of a dropped objective do not count. Nothing is refused for it: Vision
  says which ones are missing. Only the last one of a quarter or a month cannot
  be deleted until another objective has one there; deleting or dropping a whole
  objective is always allowed.
- The missing periods can be completed at once for an objective with a measure
  (owner, 01-01-2027): each one proposes its even split, every value can be
  changed or left out, and all are saved or none. An achievement is written one
  period at a time.
- Habits, routines and tasks of a checkpoint, and the months and weeks for an
  objective, can be created only from their planning window on: 3 days before a
  quarter or a month, 2 days before a week, in the user's timezone (R1). A
  quarterly objective has its own dates (R34).
- A checkpoint can be added while its period has not ended, so an objective
  created in the middle of a quarter can have one for it.
- Before the first day of the period nothing is due: no logs, evaluation,
  streaks or coins, and nothing shows in Today. From that day everything is
  active and metric values are fixed (R26).
- Goals that do not come from the vision keep the current or next period. A
  failed goal of the vision can be rescheduled like any other (flow 14).

Example: a checkpoint of the third quarter opens on 28 June; a habit created
that day is due from 1 July.

### R34. A checkpoint as the main goal

- A year and a quarter are objectives, of Vision; a month and a week are
  goals, of Goals (owner, 30-12-2026). A quarterly objective is stored as a
  quarterly `Goal`, with or without a checkpoint of a yearly objective.
- A quarterly objective is planned ahead (owner, 31-12-2026): it is created
  during the quarter before, at least 48 hours before its own starts, and never
  once it started. The same holds for a checkpoint that becomes one and for
  rescheduling a failed one. For the quarter of 1 April the last day is 29
  March.
- Each period of a horizon takes up to 3 goals, and each one pays or deducts
  its full coins: 3 quarterly objectives, 3 goals per month and 3 per week. The
  other checkpoints of the quarter are only followed. Sub-goals do not count.
- A quarter and a month have their own plans and habits. A quarter gives its
  own to the quarterly goal it becomes; a month never becomes a goal. Its habits always follow R18. A calendar habit
  needs a goal or an open checkpoint.
- A goal of a month or a week may be for one open objective of its year. It takes the
  objective's area, its checkpoint of that quarter if there is one and, a
  month, the quarterly goal that checkpoint became as the goal above. It never
  takes the tasks or habits of the checkpoint. Goals under it have the same
  objective.
- A month or a week says what it is for in the quarter it starts in (owner,
  01-01-2027): the quarterly objective above it, or its objective's checkpoint
  of that quarter and the quarterly objective it became. It is found by the
  date and never asked. With nothing expected of that quarter, only the
  objective of the year shows.
- A month may also hang from a quarterly objective that comes from no
  objective of the year. It takes its area. A week gets there through its
  month.
- Changing the objective of a goal moves its sub-goals and the open weeks under
  it. It is refused when the area would change while other goals hang from it,
  when leaving it would keep habits of other areas, and when a metric reads a
  savings plan the new objective does not have.
- A habit linked to a checkpoint, or to a goal for an objective, may
  belong to any area and is reported in its own.

### R35. Tasks

- A checkpoint or a goal may have up to 100 tasks, in up to 10 optional
  sections, each with an optional date inside the period. A sub-goal has none.
- A task has a title and an optional description of up to 280 characters. It
  has no subtasks.
- The tasks of a checkpoint are written, changed and ticked only from its
  planning window on (R33; owner, 01-01-2027). Before it they are only read. A
  quarterly objective is planned ahead (R34), so its tasks do not wait.
- A dated task shows in Today on its day; a late one stays pending, is marked
  late and shows in Today until it is done, moved or left without a date.
- A checkpoint that becomes the goal gives it its tasks, and a failed goal its
  pending ones to the goal that reschedules it. Otherwise nothing moves by
  itself when a period ends: the list is read only and the user moves what is
  pending to a later checkpoint, without its date.
- An achieved or dropped objective makes the tasks of its checkpoints read
  only and takes them out of Today, until it is reopened.
- An achievement's progress is its done tasks over all of them, 0 % with none;
  finishing them lets the user mark it as achieved and never does it alone
  (R32). A goal may measure "Tasks done".
- Tasks have no streaks or coins and never change a habit's result.

### R36. Savings plan

- An objective measured in money that goes up may hold up to 5 savings plans,
  in its currency. Its value is then the sum of what they have: no value is
  typed and no habit counts it. When its last plan is deleted it goes back to
  its last recorded value.
- A period is a week, two weeks counted from the first one, or a month. Its
  contribution day is a weekday or a day of the month; a month without that
  day uses its last one.
- Contribution = (total - saved at the start of the period) / periods left,
  the current one included, rounded up to 1,000 COP or 1 USD. The last one is
  only what is missing. It does not move during its period: what is recorded
  changes the next ones. A missed one is shared among the ones left.
- Ahead or behind compares what is saved with the even pace from the first
  day: behind only once a period has closed.
- Withdrawals are allowed and never leave less than zero on any day.
- Open checkpoints take the amounts of the plans only when the user asks.
- The projected date uses the average of the closed periods, once there are
  two of them. With nothing put aside there is none.
- The objective is achieved when what is saved reaches its target (R32), not
  when one plan reaches its total. A goal that comes from a checkpoint of the objective, and its sub-goals, may measure "Saved":
  what was put aside in its days, withdrawals taken off.
- No coins, streaks, reports or notifications. Amounts are integers in minor
  units (R25). The app records amounts, never moves money and never advises
  where to keep it.

Example: a total of 2,400,000 COP with nothing saved and 12 months left asks
for 200,000 a month. If the first month has nothing, the next ones ask for
219,000.

### R37. Routine

- A goal, or an open quarter or month of the vision, may have a typical week: lists of
  a weekday, each tied to a habit linked there and due that day, at most one
  per habit and day, 3 lists a day and 20 items a list. A sub-goal has none.
- An item has a text and a done mark. Ticking never logs the habit and a log
  never ticks an item.
- The first version starts today, or on the first day of the period, and is
  corrected in place until its first week ends. Any later change applies from
  the next week; past weeks keep their lists.
- A mark can be changed until the week of its day ends, never for a future
  day.
- The routine goes with a checkpoint that becomes the goal. Another period
  starts empty and offers a copy; a goal that reschedules a failed one takes
  the copy by itself, only of the lists whose habit is linked there.

### R38. Quarterly review

- The review of a quarter opens the day after it ends, once its checkpoints
  have closed, and lasts until the end of the next quarter. Later it can only
  be read. The one of the fourth quarter is done the next year.
- It covers the objectives that existed in the quarter and are still active.
  Each one is kept, adjusted, achieved (only if it is met, R32) or dropped, on its own; the
  decision can change while the review is open, and what the last one changed stays.
- The value a checkpoint expects adds up from the start of the year, so later
  ones already contain what is missing: it is never added again. To adjust,
  the user catches up (later checkpoints stay as they are), spreads it (they
  are split evenly by quarter from the value of today to the target, or take
  the amounts of the savings plans) or changes the objective.
- The text of an achievement can be copied to a later quarter. Pending tasks
  can move to a later checkpoint (R35).
- Closed checkpoints keep their values and result. The review is optional and
  changes no coins, streaks or reports. One notice when it opens.
- The balance of the year (flow 28) is written from 1 December to 31 March. An open objective can be carried once to
  the next year: its definition and images, never its plans.

Example: the first quarter expected 600,000 of 2,400,000 COP and got 400,000.
Spreading it leaves 1,067,000, 1,733,000 and 2,400,000.
