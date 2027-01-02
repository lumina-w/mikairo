# Flow 18. Milestones and notifications

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended); API built on 19-12-2026. The bell, the Notifications page and
the unit-aware cards are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/notifications/`, `gamification/`).

How the app celebrates streaks and tells the user what happened while they
were away: milestones by frequency, the in-app notices and the device alerts.
Rules: R9, R11, R18 and R30 of `api/docs/product/business-rules.md`, ADR 0019
section 5 (horizons, limit proposals), ADR 0020 sections 11 (milestones by
frequency) and 12 (reminders stay local), section 7 of
`api/docs/product/mvp-scope.md` and the `Milestone` and `Notification` entities
of `api/docs/data-model/redesign.md`. Milestones come from the evaluation of
flow 10; goal and report notices from flows 14 and 17.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Milestones](#milestones)
- [Notices](#notices)
- [Device alerts](#device-alerts)
- [API](#api)
  - [Operations](#operations)
  - [Generation](#generation)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **A streak reaches a threshold.** After a log, a session or the hourly
   job, the habit's streak reaches 7 days, 4 weeks or 3 months (by its
   frequency, decision 1). The app stores one milestone and one `milestone`
   notice.
2. **Celebrate.** On the next app open (or right away when the app is open),
   a dialog celebrates each unseen milestone, one at a time, with its message
   ("30 days in a row", "4 weeks clean", decision 2). Closing it marks it
   seen.
3. **Notices.** A bell in the header shows the unread count and opens
   **Notifications**, a dialog over the current page (decision 9): every
   notice, newest first, in pages, filtered by kind. Opening one shows its
   detail in a second dialog, which says what it is about and leads to its
   habit, goal, report, vision or settings, and marks it read; "Mark all as
   read" clears the count.
4. **Act on a notice.** A closed horizon offers to archive an approved habit
   (R8); a limit proposal offers a lower limit for a quit habit (decision 5);
   a goal behind its pace leads to the goal (decision 6).
5. **Device alerts.** Outside the app, the device shows the reminders of each
   habit, the end of a focus phase, the running stopwatch and the report
   alert, all fired locally (no server push in the MVP).

Notices are information: reading or dismissing one changes no habit, goal,
coin or streak.

## What exists and what changes

| Today | After this flow |
|---|---|
| Milestones only in days (7 to 365) for every frequency | Days, weeks or months by the habit's frequency (decision 1) |
| `Milestone.threshold_days` | `threshold` and `threshold_unit` (`days`, `weeks`, `months`) |
| One message for every habit ("N days in a row") | By kind and unit (decision 2) |
| A revoked milestone keeps its notice | The notice goes too (decision 3) |
| Notice types `milestone`, `report_ready`, `goal_closed`, `calendar_sync_error`, `calendar_link_broken` | Plus `habit_horizon_closed`, `limit_proposal` and `goal_progress` (decisions 4 to 6) |
| Notices inside Settings › Notifications | A header bell and a Notifications page; Settings keeps the device alert switches (decision 7) |
| Nothing tells that a streak ended | `streak_lost` (decision 8, 28-12-2026) |
| Notices kept forever | Read notices older than 90 days are purged (decision 7) |

## Milestones

| Habit frequency | Unit | Thresholds |
|---|---|---|
| Daily | days | 7, 14, 30, 90, 180, 365 |
| Weekly, biweekly | weeks | 4, 12, 26, 52 |
| Monthly, quarterly | months | 3, 6, 12 |

- The run is the habit's own streak (R9): consecutive met or protected
  periods of its primary horizon. A biweekly period counts two weeks and a
  quarter three months, as the streaks already count them.
- One milestone per habit, unit, threshold and run (`streak_started_on`); a
  later edit that breaks the run revokes it (hidden, never deleted), and a new
  run can earn the same threshold again.
- After a change of frequency the unit follows the current frequency; runs
  of the previous frequency keep their milestones.
- Archived days neither grow nor break the run (R8).

## Notices

| Type | When | Payload | Leads to |
|---|---|---|---|
| `milestone` | A milestone is granted | `habit_id`, `milestone_id`, `threshold`, `threshold_unit` | The habit |
| `report_ready` | A report is generated (flow 17) | `horizon`, `period_start` | The report |
| `goal_closed` | The job closes a goal (flow 14) | `goal_id`, `status` | The goal |
| `goal_progress` | Decision 6 | `goal_id`, `progress_pct`, `expected_pct` | The goal |
| `habit_horizon_closed` | A habit's implementation horizon closes approved or failed | `habit_id`, `horizon_id`, `result` | The habit, with the archive offer when approved (R8) |
| `limit_proposal` | Decision 5 | `habit_id`, `period_start` (the approved week), `current_limit`, `proposed_limit` | The habit's limit, prefilled |
| `streak_lost` | Decision 8 | `habit_id`, `period_start` (the period that broke it), `length`, `length_unit` | The habit |
| `calendar_sync_error` | The calendar connection fails | `error_code` | Calendar settings |
| `calendar_link_broken` | A linked series disappears | `habit_id` | Calendar settings |

- Payloads hold ids and codes only; the client renders the text in the
  user's language.
- Notices are pulled by sync (read offline). A read or seen mark made
  offline is stored on the device and sent on reconnect (flow 20, decision
  5). A deleted notice reaches the device as a tombstone.

## Device alerts

All local, switched by synced account preferences or per reminder:

| Alert | Switch | Defined in |
|---|---|---|
| Habit reminders, at the reminder's time and days; for a calendar habit, only on the days with an event of its series (R14) | Each reminder's `enabled` | Flows 06 and 07 |
| End of a focus phase | `notify_focus_phase_end` | Flow 16 |
| Running stopwatch | Always while it runs | Flow 09 |
| Report ready, 09:00 on the first day of a period | `notify_reports` | Flow 17 |

Moments of the day get no alert of their own: when the user adds a reminder
to a habit with moments, the form offers the moment's usual hour (morning
08:00, afternoon 14:00, evening 20:00) as a preset, and it is stored as an
ordinary reminder. No contract change.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

No new operation. Changed:

| Operation | Change |
|---|---|
| `GET /milestones?unseen=&habit=` | `threshold` and `threshold_unit` replace `threshold_days`; `message` by kind and unit |
| `POST /milestones/{id}/seen` | Same change in the answer |
| `GET /notifications?unread=` | Three new types and the `milestone` payload change |
| `GET /meta/enums` | `milestone_thresholds` becomes a map by unit; `notification_types` lists the new types |
| `GET /sync/pull` | Milestones and notices with the new fields; revoked milestones' notices as tombstones |

A limit proposal is accepted with the existing `PATCH /habits/{id}` (a lower
`minimum` of a quit habit, applied from the next period, R6); dismissing it is
reading the notice.

### Generation

- Milestones and their notices, horizon closings and limit proposals are
  written by the evaluation of flow 10 (after a log, session or freeze
  change, and by the hourly job), each once: a re-evaluation never repeats a
  notice.
- `goal_progress` is written by the hourly job's goal refresh (flow 14).
- The daily cleanup purges read notices older than 90 days.

### Validation and errors

No new error code. Reading another user's notice or milestone answers
`404 not_found`, as today.

### Tests

- Thresholds by frequency: a daily habit at 7 days, a weekly habit at 4
  weeks, a biweekly habit counts two weeks per period, a quarterly habit at
  3 months; a frequency change switches the unit.
- Revocation hides the milestone and deletes its notice; a new run earns the
  threshold again.
- Messages by kind and unit in `es` and `en`.
- A horizon closing writes one `habit_horizon_closed`; re-evaluation writes
  no second one.
- Limit proposal: an approved week below the limit proposes its highest day;
  a week at the limit or a failed week proposes nothing; at most one open
  proposal per habit.
- `streak_lost` once per broken run of at least 3; a late log or a freeze that
  puts the run back removes it; an old break and a short run write nothing.
- `goal_progress` once per goal, only when behind the pace at half its days.
- The purge keeps unread notices and read ones younger than 90 days.
- The migration converts the stored milestones (decision 1).

## Web

- **Header bell** with the unread count (from the synced notices) that opens
  the **Notifications** dialog over the page the person is on; `/notifications`
  opens it over Today. The history has pages (never an endless scroll) and a
  filter by kind: reports, recommendations, streak milestones, lost streaks,
  goals, habit horizons, vision, calendar and data export. "Mark all as
  read" and the offline state stay (list readable; read marks stored on the
  device and sent on reconnect, flow 20).
- **Notice detail**, a dialog over the list: what happened and why, its data
  (habit, goal, period, streak, date) and one button to its section.
- The milestone dialog queue reads `threshold` and `threshold_unit`.
- The detail of an unread limit proposal accepts or dismisses it in place; the
  horizon notice leads to the habit with the archive offer.
- Settings › Notifications keeps the device alert switches and the reminder
  list; the notices leave it.
- States: loading, empty, offline, a notice whose habit or goal was deleted
  (its detail says so and has no button).
- Components from `@mikairo/ui`, proposed after this flow is approved: bell
  button with count badge, notice row (icon, title, period, time, unread dot),
  notices list with its empty state, milestone celebration dialog by unit,
  limit proposal card.

## How it is built (19-12-2026)

- `Milestone.threshold_days` became `threshold` plus `threshold_unit`
  (default `days`). The migration drops the milestones of habits that are not
  daily, and their notices; the remaining `milestone` notices carry
  `threshold` and `threshold_unit` instead of `threshold_days`.
- `tracking/services/evaluation.py` takes the unit from the current
  frequency's primary horizon and counts the runs of the primary results of
  that unit only (`MILESTONE_UNIT`, `MILESTONE_STEP`: a biweekly period
  counts 2, a quarter 3). Milestones of another unit are never revoked or
  restored. A restored milestone gets its notice back.
- `GET /meta/enums` serves `milestone_thresholds` as `{days, weeks, months}`.
- Notices go through signals: `milestone_revoked` deletes the milestone's
  notice; `horizon_closed` is sent once, when the evaluation first sets a
  horizon's `closed_at`; `limit_proposed` is sent for the latest closed week
  of a quit habit (only the week that just closed, so an edit of an older
  week proposes nothing). Every receiver checks the payload before writing,
  so a re-run never repeats a notice.
- The limit proposal reads the `week` results, so it covers daily and weekly
  quit habits; biweekly, monthly and quarterly ones have no week result and
  get no proposal. The limit compared is the latest configuration version's
  minimum, so an accepted lower limit pending for the next period stops
  further proposals at that level.
- `goal_progress` is written by `close_due_goals` after refreshing an open
  parent goal, when `expected_pct` is at least 50 and `progress_pct` is below
  it; `progress_pct` and `expected_pct` travel as decimal strings.
- A deleted notification records a `notification` sync tombstone
  (`post_delete`); `purge_read_notifications` is one of the daily cleaners.
- The web reads `threshold` and `threshold_unit` in the milestone queue and
  dialog, shows titles and links for the new notice types in Settings ›
  Notifications (the limit proposal opens the habit's edit form, the horizon
  notice the habit; goal notices have no link until the goal screens land),
  and keeps the bell and page for the `@mikairo/ui` proposal.

## Owner decisions (approved on 19-12-2026)

1. **Milestones by frequency** (ADR 0020 section 11): days for daily habits,
   weeks for weekly and biweekly ones, months for monthly and quarterly ones,
   measured on the habit's own streak. `threshold_days` becomes `threshold`
   plus `threshold_unit`. The stored day milestones of daily habits are
   kept as `days`; those of the other frequencies (test accounts) are
   deleted with their notices, and the next evaluation grants the new ones.
2. **Messages by kind and unit**, served translated in `message`: build
   habits "N days/weeks/months in a row. Keep going!", quit habits "N
   days/weeks/months clean. Keep it up!".
3. **A revoked milestone deletes its notice**, so the inbox never
   celebrates a broken streak; the milestone itself stays hidden, as R9 says.
4. **Two habit notices**: `habit_horizon_closed` when an implementation
   horizon closes (approved, with the archive offer of R8, or failed), and
   `limit_proposal` (decision 5). Changes of a build habit's minimum or
   target get no notice: the form already says when they apply.
5. **The limit proposal** (ADR 0019 section 5): after each approved week of
   a quit habit, the app proposes the highest due day of that week when it
   is below the limit and not below the target. At most one open proposal
   per habit: a new one replaces the unread previous one. Accepting lowers
   the limit from the next period through `PATCH /habits/{id}`.
6. **`goal_progress`, once per goal**: when half of the goal's counted days
   are gone and its progress is below the expected pace, one notice leads to
   the goal. No notice for goals on pace.
7. **Where notices live**: a bell in the header with the unread count opens
   a Notifications page; Settings keeps only the device alert switches and
   reminders. Read notices older than 90 days are purged by the daily
   cleanup; unread ones are kept.

Added by the owner on 28-12-2026:

8. **A lost streak gets a notice**: when the period that just closed ends a
   run of the habit's own streak of at least 3 (days, weeks or months), one
   `streak_lost` notice says how long it was. Shorter runs and edits of
   periods closed more than 7 days ago write nothing. A late log or a streak
   freeze that puts the run back deletes the notice, as decision 3 does with
   milestones.
9. **Notifications is a dialog, not a page** (replaces the page of decision
   7): it opens over any page, with pages, a filter by kind and the detail of
   each notice in a dialog that leads to its section.
