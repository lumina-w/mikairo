# Flow 08. Log the day (Today)

Status: approved by the owner on 18-12-2026. The API
was built with flows 06, 07 and 10 in the habit core block; since
23-12-2026 each Today habit carries the log sheet fields (`currency`,
`extra_unit`, `repeatable`, `serving`, `moments`, `start_date`). The web
screens are built on `@mikairo/ui` since 23-12-2026
(`web/src/features/today/`).

The user sees the habits due or loggable today and logs them, online or
offline. Rules: R1, R3, R10, R12, R13, R16, R25 of
`api/docs/product/business-rules.md`, ADR 0019 sections 2 to 4 and the
protocol in `api/docs/architecture/offline-sync.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [API](#api)
  - [Operations](#operations)
  - [Data of `POST /logs`](#data-of-post-logs)
  - [Answers and errors](#answers-and-errors)
  - [Tests](#tests)
- [Web](#web)
  - [Route](#route)
  - [States](#states)
  - [Sections (owner, 28-12-2026)](#sections-owner-28-12-2026)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Journey

1. **Open Today.** The habits due that day and those already logged on it, by
   area and category in alphabetical order; a habit that is not due
   does not show (owner, 28-12-2026). Each shows the period's progress against
   the minimum and the target (times done of the times due for a yes or no
   habit), today's state, its streak, also at zero, and, when at risk, a
   warning (owner, 29-12-2026). Archived habits never appear.
2. **Log.** By unit:
   - Yes or no: one tap logs 1.
   - A quantity: type it, or tap a serving when the habit has one.
   - A repeatable habit takes several logs a day, summed, each with an
     optional moment; otherwise the day takes one log, edited afterwards.
   - An optional extra value in the extra unit, informational (R25).
   - An optional note.
3. **Calendar habits** are not logged: their time comes from focus sessions
   (R16).
4. **Other days.** A log can go on any day from the habit's start to
   tomorrow (R1). Editing or deleting a log re-evaluates the closed periods
   it touches (R5). A day of the week strip shows Today as of that day, in
   the same page: its blocks, habits, tasks and lists. Days after tomorrow
   are only shown; nothing is logged on them.
5. **Offline.** Logs are written on the device and pushed later (R13).

## API

All paths are under `/api/v1/`, session authentication, scope `user`
(`sync` for the sync endpoints).

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 1 | `GET /today?date=` | One call: habits with `period` (`minimum`, `target`, totals, `met_minimum`, `met_target`, `at_risk`), `today` (`total_value`, `logs_count`, `day_state`, `focused_minutes`), streak and calendar block; the week, its seven days, the summary and the wallet |
| 2 | `POST /logs` | Idempotent by the client `id` (replay answers `200`) |
| 4 | `PATCH /logs/{id}`, `DELETE /logs/{id}` | `If-Unmodified-Since`; delete is a tombstone |
| 4 | `GET /logs?from=&to=&habit=` | Cursor, at most 366 days |
| 5 | `POST /sync/push`, `GET /sync/pull` | Logs, sessions, stopwatch runs, session plan items and metric readings; per item answers |

### Data of `POST /logs`

| Field | Required | Rule |
|---|---|---|
| `id` | Yes | Client UUID |
| `habit` | Yes | An active habit of the user |
| `local_date` | Yes | From the habit's start to tomorrow |
| `value` | Yes | Base unit, >= 0; 0 or 1 for yes or no |
| `source` | Yes | `manual`, `serving` (exactly one serving), `stopwatch` |
| `extra_value` | No | Only when the habit has an extra unit |
| `moment` | No | One of the habit's moments |
| `note` | No | Up to 280 characters |
| `client_created_at`, `updated_at` | Yes | Device instants (R13) |

### Answers and errors

| Case | Answer |
|---|---|
| Created | `201`; a replay `200` |
| A field rule above | `400` `validation_error` on the field |
| Second log of a day on a habit that is not repeatable | `409` `day_already_logged` |
| Calendar habit | `422` `habit_tracked_by_sessions` |
| Archived habit (new or edited log) | `422` `habit_archived` |
| Another user's habit or log | `404` |
| Sync push item with any of these | `rejected` with the same code |

### Tests

`api/tracking/tests/test_logs_api.py`, `test_views.py` and `test_sync.py`:
each field rule, the one-log-a-day rule, idempotent replays, the archived
habit, the Today lines per frequency, the at-risk warning and the push and
pull of logs.

## Web

### Route

`/today`; `/today?date=YYYY-MM-DD` shows another day of the week.

### States

- A log is written to Dexie with its outbox entry and patches the cached
  Today view at once ("Sin sincronizar" until pushed).
- A rejected push item is dropped locally when the server will never take
  it (`not_found`, `habit_archived`) and explained in the sync report.

### Sections (owner, 28-12-2026)

| Section | Always shows | Order |
|---|---|---|
| Blocks | 4 | In progress, the next ones by hour, then those already over |
| Habits to build, habits to quit | 4 | By area and category, alphabetical, under a breadcrumb whose steps open `/habits` with every habit of that area or category and kind |
| Tasks | 3 | Latest first, then by name; late ones apart |
| Savings, and any new section | 3 | Nearest date, then name; by objective when there are several |

- Every block shows its button to start a session. Outside its hour, from 5
  minutes before it starts to its end (R15), the button is disabled and its
  tooltip says why (owner, 29-12-2026).
- With more than that, a button at the end opens the rest in place; each
  section remembers on the device whether it was open.
- Two columns where the content has 768 px, one below it.
- Habits and tasks show their progress in the title, such as "2 of 7".
- Each habit section filters by type (calendar or free), area and status
  (to do or met). With a filter on, every result shows.

### Components from `@mikairo/ui`

Habit card with progress against minimum and target, number field with
unit, serving button, moment chips, day state badge, streak badge, week
strip, banners. Requested once the owner approves.

## Owner decisions (approved on 18-12-2026)

- A day with no log of a quit habit counts as at the target once it closes.
- Quit days at the target pay the target coins (R18, flow 19).
- Only active habits are logged; the Archive takes no logs.
