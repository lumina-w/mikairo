# Flow 09. Stopwatch

Status: approved by the owner on 18-12-2026. API built on 18-12-2026
(`tracking/services/stopwatch.py`); the web screens are
built on `@mikairo/ui` by 24-12-2026 (`web/src/features/stopwatch/`).

The user times a free habit that uses Time, pauses and resumes it, and on
stop confirms the minutes, which become a normal log. Rules: R13, R25, R28
and R30 of `api/docs/product/business-rules.md`, item 18 of
`api/docs/product/mvp-scope.md`, ADR 0020 and `StopwatchRun` in
`api/docs/data-model/redesign.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Model](#model)
  - [Operations](#operations)
  - [Data of `POST /stopwatch-runs`](#data-of-post-stopwatch-runs)
  - [Data of `POST /stopwatch-runs/{id}/stop`](#data-of-post-stopwatch-runsidstop)
  - [Answers and errors](#answers-and-errors)
  - [Tests](#tests)
- [Web](#web)
  - [Route](#route)
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Journey

1. **Pick the habit.** From the Stopwatch tab, which shows the active free
   habits whose unit or extra unit is `minutes` by area and category, as Today
   does, or from the habit's card in Today: its button opens the window of the
   stopwatch over the page. "Log time" picks the habit in a dialog. Calendar
   habits use focus sessions instead (R16).
2. **Start.** The run starts at once. The window shows the elapsed time, the
   habit with its category and its progress today, with the words of its card.
   Only one run per user. From then on the window covers the whole app on the
   device that started it, until the run is saved or left (decision 6).
3. **Pause and resume**, as many times as needed. The elapsed time leaves
   out the pauses.
4. **Finish and save.** The screen proposes the measured minutes (rounded to the
   nearest minute, half up, at least 1) and the user confirms or adjusts them.
   - When the habit already has something logged today, the screen also says how
     much ("20 of 30 min"), so the person knows what the run adds to. A run
     started on another day does not say it.
   - Unit `minutes`: the minutes are the log's value.
   - Extra unit `minutes`: the minutes are the extra value and the user
     enters the main value on the same screen.
   - A yes or no habit with minutes as its extra unit is logged as a yes,
     without asking for an amount.
   - An optional moment (repeatable habits) and an optional note, as in
     Today.
   The log goes on the day the run started, even when it is stopped after
   midnight.
5. **Leave without saving.** Nothing is logged, and after the first minute it
   costs 2 coins (decision 5). The button, the X, Escape, Back and log out ask
   the same first: "Keep going" or "Leave and lose the time".
6. **Log minutes already done.** "Log time" also takes minutes without a
   run: the habit and "Already done" first, then the minutes (1 to 1440), the
   main value when the minutes are the extra unit, and an optional moment and
   note. "Time it now" starts the run from the first step instead. It is a normal
   manual log of today (flow 08).
7. **Away from the app.** The run keeps counting with the app closed or
   offline, because the time comes from timestamps. A local notification
   shows that it is running. Closing or reloading the app is not leaving: the
   window is there on return.

## API

All paths are under `/api/v1/`, session authentication, scope `user`
(`sync` for the sync endpoints).

### Model

`tracking.StopwatchRun`: client `id`, `user`, `habit`, `local_date` (the
start day), `started_at`, `paused_at` (null while running),
`paused_seconds`, `status` (`running`, `paused`, `stopped`, `discarded`),
`stopped_at`, `measured_minutes`, `confirmed_minutes`, `log` (the log it
produced), `updated_at`, `change_seq`. At most one `running` or `paused`
run per user (partial unique index). The log keeps `source = stopwatch` and
a link back to the run.

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 1 | `GET /habits?link_type=free&timed=true&status=active` | `timed` is new: unit or extra unit `minutes` |
| 2 | `POST /stopwatch-runs` | Start; idempotent by the client `id` (replay answers `200`) |
| 2 | `GET /stopwatch-runs/current` | The open run, or `204` |
| 3 | `PATCH /stopwatch-runs/{id}` | Pause and resume: the device sends `status`, `paused_at` and `paused_seconds`; `If-Unmodified-Since` |
| 4 | `POST /stopwatch-runs/{id}/stop` | Closes the run and creates the log in one transaction |
| 5 | `POST /stopwatch-runs/{id}/discard` | No body; costs `FOCUS_LEAVE_COINS` from 60 seconds after `started_at` (R18) |
| 6 | `POST /sync/push`, `GET /sync/pull` | New entity `stopwatch_run`: full state, last write wins (R13) |

### Data of `POST /stopwatch-runs`

| Field | Required | Rule |
|---|---|---|
| `id` | Yes | Client UUID |
| `habit` | Yes | An active free habit of the user with unit or extra unit `minutes` |
| `started_at` | Yes | Device instant, not in the future beyond the skew R13 allows |
| `local_date` | Yes | The start day in the user's timezone; from the habit's start to today |

### Data of `POST /stopwatch-runs/{id}/stop`

| Field | Required | Rule |
|---|---|---|
| `stopped_at` | Yes | Device instant, after `started_at` |
| `paused_seconds` | Yes | Total of the pauses, >= 0 |
| `confirmed_minutes` | Yes | Integer, 1 to 1440 |
| `log_id` | Yes | Client UUID of the log it creates, so the device can show it before the answer |
| `value` | When the extra unit is `minutes` | The main value, by the rules of `POST /logs` |
| `moment`, `note` | No | As in `POST /logs` |

The server computes `measured_minutes` from the instants, stores both
values and creates the `HabitLog` with the log rules of flow 08 (value or
extra value = `confirmed_minutes`).

### Answers and errors

| Case | Answer |
|---|---|
| Started | `201`; a replay `200` |
| A field rule above | `400` `validation_error` on the field |
| Another run open | `409` `stopwatch_already_running` with the open run's `id` |
| Calendar habit, or no `minutes` unit | `422` `stopwatch_not_allowed` |
| Archived habit (start or stop) | `422` `habit_archived` |
| Yes or no habit already logged that day (start or stop) | `409` `day_already_logged` |
| Stop or pause of a closed run | `409` `stopwatch_closed` |
| Another user's habit or run | `404` |
| Sync push item with any of these | `rejected` with the same code |

Archiving or deleting a habit discards its open run, for free.

The instant of a discard is the pushed `updated_at` (`status = discarded`, or a
delete), and the arrival on the direct request, which is only made online. A
discard of a closed run charges nothing.

### Tests

`api/tracking/tests/test_stopwatch.py`: each field rule, one open run per
user (also through sync push from two devices), pause and resume
arithmetic, the rounding (half a minute rounds up; 29 s is 1 minute, 150 s
is 3), the log on the
start day across midnight, both unit cases, the archived habit, discard and
its coins (the free minute, the cap, replays),
idempotent replays, the export section and user scoping.

## Web

### Route

`/stopwatch`, and a start button on free Time habits in Today. Both open
`StopwatchDialog`, the window of the stopwatch, which the shell draws over any
page (`app/layout/shell-stopwatch.tsx`, owner, 01-01-2027). It has two tabs: the
time with its buttons, and "Today and rules", the day of the habit and its rules as
the detail of Today says them. Before the run starts it closes freely.

The page has two tabs, kept in the address: Stopwatch and History
(`?view=past`). Neither shows the time. With a run started on another device, both
show a notice with a button that opens its window.

**Stopwatch.** `/stopwatch?habit=<id>` opens the window of that habit. From the top:

- The sum of the day: how many of the habits due are met and the minutes logged
  today. Only minutes count, as the unit of the habit or as its extra unit.
- The habits with the cards, the list, the filters and the groups of Today
  (`TodayHabits`, section `timed`). The card of a monthly habit says how its
  month goes.
- "Today's times", the minutes logged today with their total. A row opens the log
  sheet of its habit, to edit or delete its logs; the row of a yes or no habit,
  with one log a day, opens nothing.

**History.** The times of the days before today, from Dexie, also those of
archived habits. A row opens the detail of its log (`TimeDetailDialog`), to edit
or delete it, with a link to its habit. The log of an archived habit (R8), or of
one that now takes its time from sessions (R16), can be deleted but not edited. A
past day takes no new log (R1).

Both lists (`useTimeList`) have the format of every history
(`web/docs/frontend-architecture.md`, "History"): rows, the latest first, ten on a
page, with a filter by source. Each says so when it has no times.

### States

- "Log time" (`RegisterTimeDialog`) asks first for the habit and how to log it.
  "Time it now" starts the run from there, with no second step (the progress
  says 1 of 1); "Already done" goes on to a second step with the minutes, the
  amount and the moment in two columns, then the note. An amount in dollars is
  typed with decimals and stored in cents (R25), here, in the stop sheet and in
  the edit of a past time. The habit is a
  dropdown with a search box, which also looks in the area, category and
  subcategory, and a list that scrolls. The button stays disabled until a habit
  is picked; a habit that takes no time today shows disabled with the reason.
  With a run open it only logs minutes already done.
- The run lives in Dexie with its outbox entries; the elapsed time is
  `now - started_at - paused_seconds` (minus the current pause), redrawn
  each second while visible, never counted with intervals.
- **Started on this device:** the window covers every route, also after a reload
  or a direct address, through the focus lock of the shell
  (`web/docs/frontend-architecture.md`, "Focus lock"). There is no mini timer, and
  the notices of the shell wait until it ends. An expired login is not leaving.
- **Started on another device** (after a pull): nothing is locked. The window
  opens from the notice or the card of its habit and closes freely; no other
  habit can start, with its reason. Leaving it without saving asks the same.
- **The warning** says that the time does not count and what it costs: the coins
  of the wallet (`focus_leave_coins`), nothing in the first minute, and no number
  when the amount is unknown. Offline it says the coins go when it syncs.
- Cancelling the stop sheet goes back to the window.
- On stop, the log is written to Dexie at once with the run's `log_id`
  ("Sin sincronizar" until pushed).
- A habit whose `start_date` is still ahead can be picked, but Start stays
  disabled and says the day it begins.
- A run the server refuses in a sync push says so at once in a toast, with
  its reason (another run open, the day already logged); the sync report
  keeps it.
- A local notification while running, removed on stop or discard.

### Components from `@mikairo/ui`

Large time display, start, pause, resume and stop buttons, a minutes
stepper for the confirmation, number field with unit for the main value,
moment chips, select field with search, step dialog, habit cards and rows,
banner. Requested once the owner approves.

## Owner decisions (approved on 18-12-2026)

1. **Where the run lives.** On the server, synced like focus sessions, so
   another device sees it and the one-run rule holds across devices.
2. **A second run on the same day adds to the first** (changed on
   30-12-2026: whatever is measured sums its logs). Only a yes or no habit,
   with one answer a day, cannot start a run once logged.
3. **A run left open for days** still logs on its start day, with the
   confirmation capped at 1440 minutes (one day).
4. **Archiving or deleting a habit** discards its open run without a log.
5. **Leaving without saving costs coins** (01-01-2027): a discard keeps no time
   and deducts 2 coins (`FOCUS_LEAVE_COINS`), never below zero, once per run.
   Free in the first 60 seconds by wall clock, and when the server closes the
   run. Saving, also early, costs nothing. The same holds for focus sessions
   (flow 16).
6. **A run takes the whole app** (01-01-2027) on the device that started it, so
   nobody leaves it by accident. Another device stays free, and can finish or
   leave it.
