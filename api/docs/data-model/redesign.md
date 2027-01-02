# Data model redesign (ADR 0019 and ADR 0020)

Status: approved by the owner on 18-12-2026 and built (last checked
20-12-2026). `erd.md` is the source of truth for the model as it is; this
file keeps the design record. Everything here is in the code except
`ScheduleMove` and `User.default_currency`, which are not built. Where the
code differs from this target, `erd.md` wins: `Habit.current_streak` and
`best_streak` stay as a cache of the own horizon's streak; `PeriodResult`
keeps `protected_by_freeze` and adds `is_primary`, `met_minimum`,
`met_target` and `coins`; `Milestone` uses `threshold` and `threshold_unit`;
`HabitPause` became `HabitArchivedRange` (the archive freezes a habit, ADR
0019 section 5); `GoalMetric` adds `start_value`, `sort_order` and
`deleted_at`; the horizon result adds `dropped`. The app is not in
production: no user data migrated and the development database was rebuilt
(ADR 0019).

The conventions of `erd.md` stay: UUID primary keys, `created_at` and
`updated_at`, `user_id` on every user-data row (SR-1), UTC instants,
`local_date` in the user's timezone, `change_seq` on pulled rows, soft
deletes. One convention changes: **quantities are integers in a base unit**
(bigint), never decimals (ADR 0019 section 2).

## Contents

<!-- toc -->
- [Summary of changes](#summary-of-changes)
- [Diagram](#diagram)
- [Tree](#tree)
  - [LifeArea, LifeCategory](#lifearea-lifecategory)
  - [Subcategory](#subcategory)
  - [UnitSuggestion](#unitsuggestion)
  - [Label](#label)
  - [Unit codes](#unit-codes)
- [Accounts](#accounts)
  - [User (changed)](#user-changed)
  - [OnboardingAnswers (new)](#onboardinganswers-new)
- [Habits](#habits)
  - [Habit (changed)](#habit-changed)
  - [HabitConfigVersion (changed)](#habitconfigversion-changed)
  - [HabitHorizon (new)](#habithorizon-new)
  - [HabitStreak (new)](#habitstreak-new)
  - [ScheduleMove (new)](#schedulemove-new)
  - [Reminder](#reminder)
- [Logs and evaluation](#logs-and-evaluation)
  - [HabitLog (changed)](#habitlog-changed)
  - [PeriodResult (changed)](#periodresult-changed)
  - [Milestone (changed)](#milestone-changed)
- [Goals](#goals)
  - [Goal (new)](#goal-new)
  - [GoalMetric (new)](#goalmetric-new)
  - [MetricReading (new)](#metricreading-new)
  - [GoalLock (new)](#goallock-new)
- [Backlog, sessions and stopwatch](#backlog-sessions-and-stopwatch)
  - [BacklogStage, BacklogItem (new)](#backlogstage-backlogitem-new)
  - [FocusSession (changed)](#focussession-changed)
  - [SessionPlanItem (new)](#sessionplanitem-new)
  - [StopwatchRun (new)](#stopwatchrun-new)
- [Gamification, notifications and reports](#gamification-notifications-and-reports)
  - [CoinTransaction (changed)](#cointransaction-changed)
  - [StreakFreeze (changed)](#streakfreeze-changed)
  - [Notification (changed)](#notification-changed)
  - [Report (new, replaces WeeklyReport)](#report-new-replaces-weeklyreport)
- [Apps](#apps)
- [Indexes](#indexes)
<!-- tocstop -->

## Summary of changes

| Change | Entities |
|---|---|
| New | `LifeArea`, `LifeCategory`, `Subcategory`, `UnitSuggestion`, `Label`, `OnboardingAnswers`, `HabitHorizon`, `HabitStreak`, `HabitArchivedRange` (replaces `HabitPause`), `ScheduleMove`, `Goal`, `GoalMetric`, `MetricReading`, `GoalLock`, `BacklogStage`, `BacklogItem`, `SessionPlanItem`, `StopwatchRun`, `Report` |
| Changed | `User`, `Habit`, `HabitConfigVersion`, `HabitLog`, `PeriodResult`, `Milestone`, `FocusSession`, `CoinTransaction`, `StreakFreeze`, `Notification` |
| Removed | `ImportJob` (the CSV import left the MVP on 18-12-2026), `Category`, `HabitPause` (replaced by `HabitArchivedRange`), `WeeklyReport` (replaced by `Report`) |
| Removed fields | `Habit.category_id`, `keep_logging`, `checkins_per_day`, `checkin_labels`, `quick_adds`, `archived_reason`, `consecutive_met_periods`, `consolidation_from`; `HabitLog.checkin_index`, `negative_status` |

Calendar entities (`CalendarConnection`, `CalendarSource`,
`CalendarEventSeries`, `CalendarEventInstance`), `FocusPreset`, `Reminder`,
`AuditLog`, `DataExport`, `IdempotencyRecord`, `SyncTombstone` and the
internal commercial entities do not change.

## Diagram

```mermaid
erDiagram
    LifeArea ||--o{ LifeCategory : contains
    LifeCategory ||--o{ Subcategory : contains
    Subcategory ||--o{ UnitSuggestion : suggests
    User ||--o{ Subcategory : "creates in Otro"
    User ||--o{ Label : owns
    User ||--o| OnboardingAnswers : answers
    User ||--o{ Habit : owns
    User ||--o{ Goal : owns
    Subcategory ||--o{ Habit : classifies
    Label |o--o{ Habit : tags
    Goal |o--o{ Habit : "fed by"
    Goal |o--o{ Goal : "parent of"
    Goal |o--o{ Goal : "sub-goals"
    Goal ||--o{ GoalMetric : measures
    GoalMetric ||--o{ MetricReading : records
    Habit ||--o{ HabitConfigVersion : "versions of"
    Habit ||--o{ HabitHorizon : "lives in"
    Habit ||--o{ HabitStreak : keeps
    Habit ||--o{ ScheduleMove : moves
    Habit ||--o{ HabitLog : records
    Habit ||--o{ PeriodResult : evaluates
    Habit ||--o{ Reminder : has
    Habit ||--o{ BacklogStage : groups
    Habit ||--o{ BacklogItem : plans
    Habit ||--o{ FocusSession : focuses
    Habit ||--o{ StopwatchRun : times
    Habit }o--o| CalendarEventSeries : "linked to"
    FocusSession ||--o{ SessionPlanItem : plans
    BacklogItem ||--o{ SessionPlanItem : "planned as"
    StopwatchRun |o--o| HabitLog : produces
    User ||--o{ CoinTransaction : has
    User ||--o{ StreakFreeze : owns
    User ||--o{ GoalLock : "locked by"
    User ||--o{ Report : receives
    User ||--o{ Milestone : receives
```

## Tree

### LifeArea, LifeCategory

Factory rows, loaded by a data migration (`categories/migrations/0004_seed_life_area_tree.py`) from `categories/data/life_area_tree.json`,
read-only for every user.

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `key` | string, unique | English key: `health`, `health.physical` |
| `area_id` | FK LifeArea | `LifeCategory` only |
| `name_es`, `name_en` | string, max 40 | |
| `description_es`, `description_en` | string, max 200 | `LifeArea` only |
| `sort_order` | integer | |

### Subcategory

Factory rows and the user's "Otro" subcategories in one table, so a habit
always points to one kind of row.

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `category_id` | FK LifeCategory | |
| `user_id` | FK User, nullable | Null for factory rows; set for "Otro" (R22) |
| `key` | string, nullable, unique | Factory only: `health.physical.hydration` |
| `polarity` | enum `build`, `quit` | Fixed |
| `name_es`, `name_en` | string, max 40, nullable | Factory: both. Custom: the creation language filled, the other optional |
| `created_locale` | enum `es`, `en`, nullable | Custom only: the language shown when a name is missing |
| `name_key` | string | R24. Custom: unique per `(user_id, category_id)` among live rows, and never equal to the key of a factory name of the category |
| `allowed_units` | array of unit codes | Factory: from the tree. Custom: every unit |
| `default_unit` | unit code | |
| `keywords_es`, `keywords_en` | arrays of text (30) | Search words of the habit form's picker. Factory: from the tree. Custom: empty |
| `sort_order` | integer | |
| `deleted_at` | datetime, nullable | Custom only; refused while an active habit uses it (`subcategory_in_use`) |
| `change_seq` | bigint | Custom rows sync to the device |

### UnitSuggestion

Factory content: the suggested minimum, target and serving per subcategory
and unit (R25).

| Field | Type | Notes |
|---|---|---|
| `subcategory_id` | FK Subcategory | |
| `unit` | unit code | One of the subcategory's `allowed_units` |
| `minimum`, `target` | bigint | Base unit; a quit row reads them as limit and target |
| `serving` | bigint, nullable | Repeatable habits: 250 for a 250 ml glass |

Unique on `(subcategory_id, unit)`. A pair without a row falls back to the
unit's default suggestion (`life-area-tree.md`).

### Label

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id` | | |
| `name` | string, 1 to 30 | Display name, trimmed, single spaces |
| `name_alt` | string, max 30, nullable | The name in the other language |
| `created_locale` | enum `es`, `en` | |
| `name_key` | string | Unique per user among live rows (R23, R24) |
| `deleted_at` | datetime, nullable | Deleting sets `Habit.label_id` to null |
| `change_seq` | bigint | |

### Unit codes

`yes_no`, `times`, `minutes`, `milliliters`, `grams`, `steps`, `meters`,
`pages`, `words`, `kilocalories`, `money`. Goal metrics add `centimeters`
and `percent`. `money` is stored in minor units with a `currency` (`cop`,
`usd`).

## Accounts

### User (changed)

| Field | Change |
|---|---|
| `birth_date` | New, date, nullable until onboarding step 1; at least 18 years (R31) |
| `default_currency` | New, enum `cop`, `usd`, default `cop` |
| `coin_balance` | Stays; never below zero (ADR 0019 section 6) |

### OnboardingAnswers (new)

One to one with `User`. Every field is nullable while the flow is in
progress (`/docs/product/onboarding.md`).

| Field | Type |
|---|---|
| `intent` | enum `build`, `quit`, `both` |
| `focus_area_keys` | array of 1 to 3 `LifeArea.key` |
| `experience_level` | integer `1..10` |
| `main_obstacle` | enum `time`, `motivation`, `forgetting`, `consistency` |
| `daily_minutes` | enum `5`, `15`, `30`, `60_plus` |
| `current_tracking` | enum `none`, `paper`, `other_app` |

## Habits

### Habit (changed)

The habit row holds the configuration of the current period; mid-period
changes are future `HabitConfigVersion` rows (R6).

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id` | | |
| `subcategory_id` | FK Subcategory | Required; immutable (R26) |
| `kind` | enum `positive`, `negative` | Copied from the subcategory's polarity; immutable |
| `label_id` | FK Label, nullable | At most one (R23) |
| `goal_id` | FK Goal, nullable | A goal or sub-goal of the same branch; required for calendar habits |
| `title` | string, 3 to 60 | No digits (R24) |
| `title_key` | string | Unique per `(user_id, subcategory_id)` among live rows (`habit_title_taken`) |
| `description` | string, max 280, nullable | |
| `link_type` | enum `free`, `calendar` | |
| `calendar_series_id` | FK CalendarEventSeries, nullable | Calendar only; unique among active habits |
| `calendar_link_broken` | boolean | R14 |
| `unit` | unit code | Immutable (R26); `minutes` for calendar habits |
| `currency` | enum `cop`, `usd`, nullable | `money` only |
| `extra_unit` | unit code, nullable | Another allowed unit; editable (R25) |
| `minimum` | bigint | Positive: > 0. Negative: the limit, >= 0 |
| `target` | bigint | Positive: >= minimum. Negative: `0..limit`, default 0 |
| `repeatable` | boolean | Several logs a day, summed |
| `serving` | bigint, nullable | Repeatable only; minimum and target are whole servings |
| `moments` | array of `morning`, `afternoon`, `evening`, nullable | Labels and reminders only |
| `frequency` | enum `daily`, `weekly`, `biweekly`, `monthly`, `quarterly` | ADR 0019 section 3 |
| `schedule_days` | array of integer `1..7`, nullable | Daily, weekly, biweekly and monthly by weekday |
| `times_per_period` | integer, nullable | Weekly "X times" |
| `monthly_mode` | enum `weekdays`, `nth_weekday`, `month_days`, nullable | Monthly only |
| `nth_week` | integer `1..5`, nullable | `nth_weekday` only |
| `month_days` | array of integer `1..31`, nullable | `month_days` only; a missing day moves to the last day after confirmation |
| `recurrence_end` | enum `never`, `on_date`, `after_count`, `once` | |
| `end_date` | date, nullable | `on_date` |
| `end_count` | integer, nullable | `after_count` |
| `start_date` | date | Today or the first day of next month |
| `horizon_days` | enum `7`, `30`, `90`, nullable | Habits without a goal; default 30 |
| `status` | enum `active`, `archived` | |
| `archived_at` | datetime, nullable | |
| `config_effective_from` | date | |
| `sort_order` | integer | |
| `deleted_at` | datetime, nullable | |
| `change_seq` | bigint | |

Calendar habits: `goal_id`, `calendar_series_id` and `unit = minutes`
required, and the subcategory must allow `minutes`. Their due days are the
series events; `schedule_days` and the monthly fields stay null.

### HabitConfigVersion (changed)

Snapshot of the rule fields: `minimum`, `target`, `serving`, `frequency`,
`schedule_days`, `times_per_period`, `monthly_mode`, `nth_week`,
`month_days`. `unit` leaves the snapshot because it never changes.

### HabitHorizon (new)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id`, `habit_id` | | |
| `goal_id` | FK Goal, nullable | The goal's period when set |
| `start_date`, `end_date` | date | |
| `result` | enum `open`, `approved`, `failed` | |
| `compliance_pct` | numeric(5,2), nullable | Stored when closed |
| `closed_at` | datetime, nullable | |
| `archive_offered_at` | datetime, nullable | The app offers to archive; never archives (ADR 0019 section 5) |

### HabitStreak (new)

Streaks per horizon (ADR 0019 section 4).

| Field | Type | Notes |
|---|---|---|
| `habit_id`, `user_id` | | |
| `horizon` | enum `day`, `week`, `month`, `quarter` | |
| `current`, `best` | integer | In units of the horizon |
| `started_on` | date, nullable | First day of the current streak |

Unique on `(habit_id, horizon)`. `Habit.current_streak` and `best_streak`
stay as a cache of the own horizon's streak.

### ScheduleMove (new)

A log on an unplanned day that the user moves for this week only (ADR 0019
section 3). Moving every future week writes a new `HabitConfigVersion`
instead.

| Field | Type | Notes |
|---|---|---|
| `habit_id`, `user_id` | | |
| `week_start` | date | |
| `from_date`, `to_date` | date | |

### Reminder

Unchanged; `moments` reminders are rows with the moment's local time.

## Logs and evaluation

### HabitLog (changed)

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Client generated (R13) |
| `user_id`, `habit_id` | | |
| `local_date` | date | |
| `value` | bigint | Base unit; `1` for `yes_no`; a serving tap adds `serving` |
| `extra_value` | bigint, nullable | In `Habit.extra_unit`; never evaluated (R25) |
| `moment` | enum `morning`, `afternoon`, `evening`, nullable | |
| `source` | enum `manual`, `serving`, `stopwatch` | The link to a run is `StopwatchRun.log` |
| `note` | string, max 280, nullable | |
| `client_created_at`, `updated_at` | datetime | R13 |
| `is_deleted` | boolean | |
| `change_seq` | bigint | |

Non-repeatable habits: one live log per `(habit_id, local_date)`. Calendar
habits take no logs: their time is their sessions.

### PeriodResult (changed)

One row per habit, horizon and period, stored failed or not.

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id`, `habit_id` | | |
| `config_version_id` | FK HabitConfigVersion | |
| `horizon` | enum `day`, `week`, `biweekly`, `month`, `quarter` | |
| `period_start`, `period_end` | date | |
| `state` | enum `failed`, `minimum`, `partial`, `target`, `approved`, `approved_target` | Day: the first four. Above the day: `failed`, `approved`, `approved_target` |
| `total_value` | bigint | |
| `due_occurrences`, `met_occurrences`, `target_occurrences` | integer | Above the day |
| `compliance_pct` | numeric(5,2) | |
| `protected_by_freeze` | boolean | A streak freeze covered the day |
| `is_primary` | boolean | The horizon of the habit's own frequency |
| `met_minimum`, `met_target` | boolean | |
| `coins` | integer, nullable | Coins the period deserved when last settled (flow 19) |
| `streak_after` | integer | |
| `evaluated_at` | datetime | |
| `change_seq` | bigint | |

Unique on `(habit_id, horizon, period_start)`.

### Milestone (changed)

`threshold` integer and `threshold_unit` enum `days`, `weeks`, `months`
replace `threshold_days` (ADR 0020 section 11). Unique on
`(habit_id, threshold_unit, threshold, streak_started_on)`.

## Goals

### Goal (new)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id` | | |
| `horizon` | enum `weekly`, `monthly`, `quarterly` | |
| `period_start`, `period_end` | date | Calendar week (by `week_start_day`), month or quarter |
| `deadline` | date | Inside the period, default its last day |
| `parent_id` | FK Goal, nullable | Weekly under monthly, monthly under quarterly; same area |
| `subgoal_of_id` | FK Goal, nullable | A sub-goal lives inside a parent of the same horizon |
| `area_id` | FK LifeArea | Parent goals |
| `category_id` | FK LifeCategory, nullable | Required for sub-goals, inside the parent's area |
| `title` | string, 3 to 80 | No digits (R24) |
| `why` | string, 1 to 500 | Mandatory (ADR 0020 section 5) |
| `verification` | string, max 500 | How it is verified |
| `notes` | string, max 2000, nullable | |
| `status` | enum `active`, `approved`, `failed`, `archived`, `rescheduled` | |
| `progress_pct` | numeric(5,2) | Cache: average of the metrics, each capped at 100% |
| `closed_at` | datetime, nullable | |
| `rescheduled_to_id` | FK Goal, nullable | |
| `deleted_at` | datetime, nullable | |
| `change_seq` | bigint | |

At most one live parent goal (`subgoal_of_id` null) per
`(user_id, horizon, period_start)`.

### GoalMetric (new)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id`, `goal_id` | | |
| `title` | string, max 80 | |
| `kind` | enum `outcome`, `process` | |
| `process_source` | enum `habit_compliance`, `habit_total`, `plan_progress`, nullable | Process only |
| `habit_id` | FK Habit, nullable | `habit_compliance` and `habit_total` |
| `unit` | unit code, plus `centimeters`, `percent` | |
| `currency` | enum, nullable | |
| `direction` | enum `up`, `down` | A weight to lose goes down |
| `minimum`, `target` | bigint | Fixed from the period's first day (R26) |
| `current_value` | bigint, nullable | Cache |
| `progress_pct` | numeric(5,2) | Cache |

### MetricReading (new)

Outcome metrics only: `metric_id`, `user_id`, `local_date`, `value` bigint,
`note`. The latest reading is the current value.

### GoalLock (new)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id` | | |
| `horizon` | enum `monthly`, `quarterly` | |
| `goal_id` | FK Goal | The failed goal whose penalty was not covered |
| `uncovered_amount` | integer | Repurchase price |
| `repurchased_at` | datetime, nullable | |

## Backlog, sessions and stopwatch

### BacklogStage, BacklogItem (new)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id`, `habit_id` | | Calendar habits only |
| `stage_id` | FK BacklogStage, nullable | `BacklogItem` only |
| `title` | string, max 80 (stage) or 120 (item) | |
| `position` | integer | |
| `done_at` | datetime, nullable | `BacklogItem` only |
| `deleted_at` | datetime, nullable | |
| `change_seq` | bigint | |

### FocusSession (changed)

`source` stays, always `timer` (manual sessions were removed by flow 16).
`status` gains `abandoned`: left without saving, with no time (R16).
New caches:
`planned_items`, `done_items` (integer) and `plan_progress_pct`
(numeric(5,2), null with no items) (R27).

### SessionPlanItem (new)

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Client generated, so ticking works offline |
| `user_id`, `session_id`, `item_id` | | |
| `sort_order` | integer | |
| `moved` | boolean | Came first from the previous session |
| `done` | boolean | Ticking it sets `BacklogItem.done_at` too |
| `updated_at`, `change_seq` | | |

Unique on `(session_id, item_id)`.

### StopwatchRun (new)

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Client generated |
| `user_id`, `habit_id` | | Free habit with `minutes` as unit or extra unit |
| `started_at` | datetime | |
| `local_date` | date | The start day; the log goes there |
| `paused_at` | datetime, nullable | |
| `paused_seconds` | integer | Accumulated pauses |
| `status` | enum `running`, `paused`, `stopped`, `discarded` | |
| `measured_minutes` | integer, nullable | Rounded, at least 1 |
| `confirmed_minutes` | integer, nullable | After the user's adjustment |
| `updated_at`, `change_seq` | | |

At most one `running` or `paused` run per user (partial unique index,
`stopwatch_already_running`).

## Gamification, notifications and reports

### CoinTransaction (changed)

`reason` becomes `habit_minimum`, `habit_partial`, `habit_target`,
`habit_failed`, `horizon_bonus`, `goal_approved`, `goal_failed`,
`freeze_purchase`, `goal_lock_repurchase`, `adjustment` or `focus_left` (a run or
session left without saving, R18). New `goal_id`
(nullable) and `horizon` of the paid period. The idempotency key keeps one
movement per habit or goal, period and reason.

### StreakFreeze (changed)

`used_on_date` (date) replaces `used_for_period_start`: a freeze covers one
day of a habit due every day, never two consecutive days, one per day across
habits (ADR 0019 section 6).

### Notification (changed)

New types: `report_ready` (with the horizon), `goal_progress`,
`habit_horizon_closed`, `goal_closed`, `limit_proposal`. `habit_consolidated`
and `weekly_report` go away.

### Report (new, replaces WeeklyReport)

| Field | Type | Notes |
|---|---|---|
| `id`, `user_id` | | |
| `horizon` | enum `week`, `month`, `quarter` | |
| `period_start`, `period_end` | date | |
| `week_number` | integer, nullable | Weekly only (R12) |
| `payload` | json | Schema per horizon in `api/openapi.yaml`, with groups (R29), the extra unit trends and plan items |
| `generated_at`, `read_at` | datetime | |

Unique on `(user_id, horizon, period_start)`.

## Apps

| App | Owns |
|---|---|
| `categories` | `LifeArea`, `LifeCategory`, `Subcategory`, `UnitSuggestion`, `Label` (the tree replaces `Category`) |
| `accounts` | `User` fields, `OnboardingAnswers` |
| `habits` | `Habit`, `HabitConfigVersion`, `HabitHorizon`, `HabitStreak`, `HabitArchivedRange`, `Reminder` (`ScheduleMove` not built) |
| `tracking` | `HabitLog`, `PeriodResult`, `Milestone`, `StopwatchRun` |
| `goals` (new) | `Goal`, `GoalMetric`, `MetricReading` |
| `focus` | `FocusPreset`, `FocusSession`, `BacklogStage`, `BacklogItem`, `SessionPlanItem` |
| `gamification` | `CoinTransaction`, `StreakFreeze`, `GoalLock` |
| `notifications` | `Notification` |
| `reports` | `Report` |

## Indexes

- `Subcategory (user_id, category_id, name_key)` unique where `user_id` is
  set and `deleted_at` is null.
- `Label (user_id, name_key)` unique where `deleted_at` is null.
- `Habit (user_id, subcategory_id, title_key)` unique where `deleted_at` is
  null; `Habit (calendar_series_id)` unique where `status = 'active'` (built on
  18-12-2026, flow 12).
- `PeriodResult (habit_id, horizon, period_start)` unique;
  `(user_id, period_end)`.
- `Goal (user_id, horizon, period_start)` unique where `subgoal_of_id` and
  `deleted_at` are null.
- `StopwatchRun (user_id)` unique where `status in ('running', 'paused')`.
- `SessionPlanItem (session_id, item_id)` unique.
- `Report (user_id, horizon, period_start)` unique.
- The `HabitLog`, `FocusSession`, calendar and coin indexes of `erd.md`
  stay.
