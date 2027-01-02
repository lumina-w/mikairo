# Flow 14. Follow and close a goal

Status: approved by the owner on 18-12-2026. API built on 19-12-2026; the web
screens are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/goals/`).

During its period the user records the values of a goal's outcome
metrics, the app computes its process metrics from the linked habits, and
the goal shows its progress against the expected pace. After the deadline
the goal closes approved or failed, pays or deducts coins, and offers to
archive it (approved) or to reschedule it (failed). Creating a goal is
flow 13; repurchasing a locked horizon is flow 19. Rules: R18, R26 and R30
of `api/docs/product/business-rules.md`, item 17 of `api/docs/product/mvp-scope.md`,
ADR 0019 sections 6 and 8, ADR 0020 sections 7 and 8, and the Goal detail
of `api/docs/product/navigation.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Operations](#operations)
  - [Validation and errors](#validation-and-errors)
  - [Closing (evaluation job)](#closing-evaluation-job)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Journey

1. **Follow.** The goal detail (`/goals/:id`) shows, per metric, the
   current value, the minimum and the target, and for the goal its progress
   next to the **expected pace**: the share of the goal's days already
   gone (from its first counted day to the deadline). Sub-goals show their
   own progress in the Plan tab. The info button next to the title of a goal, on its card
   and on its line of a list, explains what approves it, how its progress is
   worked out, where each value comes from and what closing it pays or takes;
   once closed, how each metric ended and its coins (owner, 31-12-2026).
2. **Record a value.** On an outcome metric, "Add value": a number in the
   metric's unit, the day (today by default, never before the goal's first
   counted day nor after the deadline) and an optional note. One value per
   metric and day: a second one that day replaces it (decision 4). The
   latest day's value is the current value.
3. **Process metrics** update by themselves when the linked habits are
   logged (decision 3). They are never typed. Each one has a chart of its value
   day by day (owner, 01-01-2027).
4. **Deadline passes.** From the next day the goal enters its **closing
   window** (decision 1): its Closing tab shows "Record your final values"
   and how each metric would end today, and its title line "Close goal".
   Only values dated up to the deadline are accepted.
5. **Close.** By the user ("Close goal", then "Close now" in the
   confirmation) or by the evaluation job when the window ends. The parent goal and its sub-goals close together, each with
   its own result (decision 2). The Closing tab shows each metric's final
   value against its minimum and target, the result and the coins.
6. **Approved.** Coins are paid (decision 5) and the app offers "Archive
   the goal and its habits", listing the linked habits with a checkbox
   each in the Closing tab; the button is in the title line. Nothing is
   archived by itself.
7. **Failed.** Coins are deducted (decision 5); when a monthly or quarterly
   goal's penalty cannot be covered, its horizon locks (flow 19 repurchases
   it). The app offers "Reschedule": the goal form (flow 13) opens on the
   next free period of the same horizon, prefilled with the title, texts,
   metrics, sub-goals and habits, all editable before saving (decision 7).
8. **Linked habits** leave a closed goal as decision 6 says.
9. **Archived goals.** The History tab of Goals lists them, of every period,
   the newest first. "Restore" on the goal in its week or month, in its
   summary or in the title line of its page brings the goal and its archived sub-goals back as approved: the result and the coins
   stay, and the habits archived with it stay archived (owner, 30-12-2026).

## What exists and what changes

| Today | After this flow |
|---|---|
| `GoalMetric.current_value` and `progress_pct` are written once, at creation | Recomputed on every reading, on every log of a linked habit and by the evaluation job |
| `MetricReading` holds only the starting value | The user records readings; they are pulled by sync (`metric_reading`) |
| A goal stays `active` forever | The evaluation job closes it after its window: `approved` or `failed` |
| `CoinReason` has no goal reasons | `goal_approved`, `goal_failed`; `CoinTransaction` gains `goal_id` |
| `GoalLock` is only read | Written when a failed goal's penalty is not covered |
| Notifications have no goal type | `goal_closed` (in-app) when the job closes a goal |

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Purpose |
|---|---|
| `GET /goal-metrics/{id}/readings` | Readings of an outcome metric, newest day first |
| `GET /goal-metrics/{id}/history` | Value of a computed metric on each counted day, oldest first |
| `POST /goal-metrics/{id}/readings` | Record `{local_date, value, note}`; the same day replaces the earlier value |
| `DELETE /metric-readings/{id}` | Remove a reading, never the starting value |
| `POST /goals/{id}/close` | Close during the closing window (decision 1) |
| `POST /goals/{id}/archive` | Archive an approved goal and the habits listed in `habits` |
| `GET /goals?status=archived` | The archived goals of every period |
| `POST /goals/{id}/unarchive` | Restore an archived goal; idempotent |
| `POST /goals` | Gains `rescheduled_from`: the failed goal this one replaces, and `subgoals`: the ones it brings, saved with it (decision 7). Takes an optional `Idempotency-Key` |
| `GET /goals`, `GET /goals/{id}` | Gain `first_day`, `expected_pct`, `closing_ends_on` and, per metric, `reached_minimum` and `reached_target` |

Readings, closing, archiving and rescheduling are online only (R30);
readings join the sync pull so the device can read them offline.

### Validation and errors

| Case | Answer |
|---|---|
| Reading on a process metric | `422 metric_not_outcome` |
| Reading dated before the first counted day or after the deadline, or a value out of range | `400 validation_error` on the field |
| Reading, edit or close on a closed goal | `422 goal_not_open` |
| Deleting the starting value | `409 reading_is_start` |
| Closing before the deadline has passed | `409 goal_not_due` |
| Archiving a goal that is not approved, or a listed habit not linked to it | `422 goal_not_approved`, `422 goal_branch_mismatch` |
| Rescheduling a goal that is not failed, or already rescheduled | `422 goal_not_reschedulable` |
| Sub-goals without `rescheduled_from`; a habit named twice | `400 validation_error` on `subgoals` or `habits` |
| No free period for the reschedule, or its horizon locked | `422 goal_limit_reached`, `409 goal_creation_locked` (as flow 13) |
| Unlinking or moving a habit that feeds a process metric once the period started | `409 habit_feeds_metric` (decision 3) |

### Closing (evaluation job)

The hourly job that already evaluates habit periods per user (R1, R2) also,
for each user:

1. recomputes the process metrics and the progress of every active goal;
2. closes every goal whose closing window ended, parent and sub-goals in
   one transaction, idempotently (coins keyed by goal and reason, as R18);
3. writes the `GoalLock` when the penalty was not covered;
4. moves the linked habits (decision 6) and writes a `goal_closed`
   notification.

### Tests

- Progress: outcome up and down from the starting value, capped at 100%;
  process compliance and total over the counted days only; the expected
  pace on the first and the last day.
- History of a computed metric: each source, the last value equal to
  `current_value`, nothing past the deadline, none once a closed goal no longer
  adds up, a fixed number of queries; scoping.
- Readings: one per day, the range rules, the starting value protected,
  readings refused once closed; scoping (another user's metric is 404).
- Closing: not before the deadline, by the user inside the window, by the
  job after it; approved only when every own metric reaches its minimum;
  sub-goals close with the parent; running the job twice pays once.
- Coins: the amounts per horizon, the sub-goal share, the balance never
  negative, the lock only for monthly and quarterly parents, never for a
  weekly goal or a sub-goal.
- Habits after closing: free habits start a 30-day horizon, calendar habits
  stay linked and flagged, the archive offer archives only the chosen ones.
- Reschedule: the next free period, the old goal marked `rescheduled` with
  `rescheduled_to`, habits moved, refused while the horizon is locked.

## Web

- **Goal detail** (`/goals/:id`, approved by the owner on 31-12-2026). The
  title line has one main action per state, with the rest in a menu:

  | State | Main action | Menu |
  |---|---|---|
  | In progress, with a metric to record | Record progress | Edit, Add a part, Add a weekly goal |
  | Only computed metrics, or not started | Edit | Add a part, Add a weekly goal |
  | To close | Close goal | Record progress |
  | Approved | Archive the goal | |
  | Failed | Reschedule | |
  | Archived | Restore | |

  Its tabs are Summary (why, state, figures, what it leads to, facts), Metrics
  (each metric with its chart and its values, ten a page; a computed one with its
  chart and where it comes from), Habits, Plan (parts,
  steps, tasks, routine, habit plans) and Closing (how it would end today; once
  closed, the result, the coins and what comes next). Goals, habits and
  objectives open in their summary. What it leads to is the whole path, here and
  in the summary dialog: the objective of the year, what its quarter expects or
  the quarterly objective, and the month of a week.
- **Metrics in the summary dialog** (owner, 01-01-2027): one metric at a time,
  with a selector when the goal and its parts have several. A sentence says its
  value, its target and whether it reached its minimum; under it, its chart as
  wide as the dialog, with the minimum and the target on the axis, and a line
  with where the value comes from. With a single value there is no chart: a line
  says when it appears or, on a closed goal, the sentence is enough. The list of
  values and deleting one are only on the page.
- **Goals** (`/goals`): each goal shows its progress bar and a
  "To close" badge during its window.
- States: offline (readings and closing disabled, R30), window open,
  approved, failed with the horizon locked (link to the Shop), rescheduled
  (link to the new goal).
- Components from `@mikairo/ui`: progress bar with a pace marker, metric
  row with value, minimum and target, number field with unit, date field,
  reading list, result banner, checkbox list for the archive offer, dialog
  and buttons. To be requested from the UI Mikairo session once this flow
  is approved.

## How it is built (19-12-2026)

- `goals/services/progress.py` computes values and progress; the
  `habit_evaluated` signal (every log change and the job) refreshes the open
  goals whose process metrics read that habit, and `user_evaluated` runs
  `close_due_goals`. `expected_pct` and `closing_ends_on` are computed on read.
- Compliance counts every due occurrence of the counted days in its
  denominator, so it grows as the days go by and equals the final value on
  the deadline.
- The history of a computed metric is derived on read
  (`goals/selectors/history.py`), never stored: each day applies the same rules to
  what was known by its end. The due occurrences are always those of every counted
  day; the plan items and tasks, the ones already added. It reads today's data, so
  a deleted log, item or task leaves every day. When the last day is not
  `current_value`, as after a change to the habits of a closed goal, it answers
  an empty list and the screen shows no chart.
- The closing window follows the latest deadline of the goal and its
  sub-goals, so a sub-goal never closes before its own deadline.
- Readings are never dated after today. The starting value is a reading with
  `is_start`, dated the day the metric was created.
- When a goal and its sub-goals close together, payments are recorded before
  penalties; `Goal.coins` keeps what each one paid or took.
- Archiving a parent goal also archives its approved sub-goals; the habits
  that may be listed are those linked to them during their period (free
  habits leave at closing, so their horizons tell).
- Rescheduling is one atomic operation (owner decision, 30-12-2026): the new
  goal, its sub-goals and the moves of their habits are saved together or not
  at all, and a retry with the same `Idempotency-Key` answers the goal already
  created. The form lists the sub-goals of the failed goal, the approved ones
  unchecked, and preselects the habits it had, free ones included
  (`period_habits`), although closing unlinked them. All of it is editable
  before saving.
- A calendar habit left out of the new goal stays on the failed one. "Choose
  a new goal" is shown for a calendar habit whose goal is no longer `active`.
- `period_habits` also feeds the archive offer of an approved goal.

## Owner decisions (approved on 18-12-2026)

1. **When a goal closes.** Metrics count up to the deadline. From the next
   day a **closing window of 3 days** lets the user record final values
   (dated up to the deadline) and "Close now"; when the window ends the job
   closes the goal. There is no early close before the deadline, so a goal
   cannot be approved halfway and then dropped.
2. **What approves a goal.** A goal or a sub-goal is approved when every
   one of **its own** metrics reaches its minimum. A parent goal's result
   and progress use only its own metrics; its sub-goals close at the same
   time with their own results and coins. Reaching the target shows a
   "target reached" mark but pays nothing extra (ADR 0019 pays per goal).
3. **Process metrics.**
   - They count from the goal's first counted day (the later of the
     period's start and the day the goal was created, flow 13 decision 1)
     to the deadline. Compliance is the share of the habit's due
     occurrences in those days that reached its minimum; total is the sum
     of its logged values.
   - Once the period started, a habit that feeds a process metric cannot
     unlink or change goal (`habit_feeds_metric`), so a metric never loses
     its source halfway. Before that, unlinking still clears the metric's
     habit, as flow 13 does.
   - A plan progress metric reads the backlogs of the goal's calendar
     habits (flow 15): items done in the counted days over the items
     counted; it needs a calendar habit linked to the goal.
4. **Readings.** One value per metric and day, the same day replaces it,
   any day from the first counted day to the deadline, so a forgotten
   value can be entered late. The current value is the value of the latest
   day. The starting value cannot be deleted; it is edited only before the
   period starts (R26).
5. **Coins** (ADR 0019 section 6). Approved: 20 weekly, 100 monthly, 300
   quarterly; a sub-goal 30% of its parent's (6, 30, 90). Failed: twice
   that is deducted (40, 200, 600; a sub-goal 12, 60, 180). The balance
   never goes below zero. The uncovered part of a failed **monthly or
   quarterly parent goal** locks that horizon at that price; weekly goals
   and sub-goals never lock.
6. **Habits of a closed goal.** Free habits are unlinked when the goal
   closes and start a new 30-day horizon. Calendar habits cannot be left
   without a goal, so they stay linked to the closed goal, keep a 30-day
   horizon and show "Choose a new goal" until the user links them or the
   goal is rescheduled. The current horizon of each habit closes on its own
   rule as always; the goal's result does not change habit results.
7. **Reschedule.** Only a failed goal, once, into the **next free period**
   of its horizon (the current or the next one, as flow 13 allows), and
   only while that horizon is not locked: the lock is the penalty, so it
   is repurchased first (flow 19). The form is prefilled from the failed
   goal: outcome metrics start from their last value, sub-goals and habits
   are carried over, and everything is editable before saving. Saving marks
   the failed goal `rescheduled` and moves its habits to the new goal.
