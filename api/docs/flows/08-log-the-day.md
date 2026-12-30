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
  - [The habit card (owner, 30-12-2026)](#the-habit-card-owner-30-12-2026)
  - [The detail in Today (owner, 30-12-2026)](#the-detail-in-today-owner-30-12-2026)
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
   - Yes or no: two answers, "I did it" (1) and "I did not do it" (0); to quit,
     "Clean day" (0) and "I had a relapse" (1). The day keeps one log, so
     "Change" edits it or takes it back.
   - A quantity: type it, or tap a serving when the habit has one.
   - A repeatable habit takes several logs a day, summed, each with an
     optional moment; otherwise the day takes one log, edited afterwards.
   - An optional extra value in the extra unit, informational (R25).
   - An optional note.
   - A log of 0 says that nothing was done, or a clean day (R3), which is not
     the same as no log: `logs_count` is over 0 and the total is 0. The first
     amount logged after it takes its place.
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

### The habit card (owner, 30-12-2026)

Every habit has the same card, with the same parts in the same order:

1. Title, which opens the detail, how often, and streak.
2. Status in words. The circle beside the title only draws it: it never logs.
3. Bar of the day against its minimum and target, or its limit. A yes or no
   habit to build of several days counts the times done of its period.
4. The seven days of the week, from `GET /week`; they are left out without it.
5. Buttons, always with a text and never two of a variant.

| Habit | Buttons |
|---|---|
| Yes or no, to build | "I did it", "I did not do it" |
| Yes or no, to quit | "Clean day", "I had a relapse" |
| Yes or no, answered | "Change", which brings both answers back and "Remove answer" |
| Amount | "Log", and "I did not do it" ("Clean day" to quit) until something is logged |
| Amount with a serving | "+250 ml", "Log" |
| Time | "Stopwatch" (only today), "Log" |
| Calendar | "Start session", or "View active session" while one of the habit runs |

| Status | When |
|---|---|
| Not logged yet | The day has no log, also for a habit to quit |
| In progress, Minimum met, Target met | A habit to build with an amount |
| You did not do it | A habit to build with a log of 0 |
| Clean day, Within the limit, Over the limit, You had a relapse | A habit to quit |
| Protected | A past day that a freeze covered |
| Starts at, Now, The block ended, No block this day | A calendar habit with no minutes yet |
| Cannot be logged yet | A day after tomorrow, which has no buttons and says why |

- A calendar habit follows its block: the session starts from 5 minutes before
  it to its end (R15), and the disabled button says why. Only today starts
  sessions and the stopwatch.
- The log sheet has shortcuts for the day it opens on: the minimum, the target
  and "I did not do it", as the total of the day. A habit of several logs that
  already has some gets what is missing, as "Complete the minimum (+1000 ml)".
  A shortcut fills the amount; saving is still the person's.
- `habitView` in `web/src/features/today/today-habit-view.ts` decides the status
  and the buttons for the card, the row and the detail.

### The detail in Today (owner, 30-12-2026)

The title of a habit opens its detail over Today, with its area, category and
subcategory as text. Only "See full detail" leaves Today.

| Tab | Shows |
|---|---|
| Today, or the day on screen | Bar, status, streak, block and list of the day |
| Progress | Chart of the week, share of the days met, best streak |
| History | Results and logs of the seven days up to the day on screen; left out when empty |
| Rules | The rules of the habit |

- Its button is the main one of the card. The detail closes before the log
  sheet opens, so they never stack.
- Nothing scrolls: what does not fit goes in parts.
- Without a connection it shows the rules and the logs of the device.

### Sections (owner, 28-12-2026)

| Section | Always shows | Order |
|---|---|---|
| Blocks | 4 | In progress, the next ones by hour, then those already over |
| Habits to build, habits to quit | All, in open areas | By area and category, alphabetical; both names open `/habits` with every habit of that area or category and kind |
| Tasks | All, in open areas | By area, then objective or goal: the ones with a late task first, those with no dates last, then by name. Inside, latest first |
| Savings | All, in open areas | By area, then objective: nearest date, then name |
| Measurements of the objectives | All, in open areas | By area, then name |

- Areas open and close (owner, 30-12-2026); categories, objectives and goals
  do not. Closing an area hides only its cards or rows: its colour, its name,
  its progress, such as "3 of 5", and the names of its categories or
  objectives stay, with a check when it is complete. An only category,
  objective or goal goes on the same line, with its link. Any other grouping
  of the habits opens and closes the same way.
- Each section of habits has a selector, "Cards" (the default) or "List", which
  the device remembers. A line of the list has the status, the progress, the
  streak and the same buttons, without the bar and the week.
- An area with something pending starts open and a complete one closed. That is
  taken when the day loads: an area never closes while its items are ticked.
  What the person opens or closes is remembered on the device, per section and
  area. With a filter on, every area with results is open and what is
  remembered stays as it was.
- With two areas or more, "Collapse all" or "Expand all" changes them together.
- The number in the title and in each area:

  | Section | Counts |
  |---|---|
  | Blocks | The ones that ended, by the clock |
  | Habits | The ones that count as met, by the rule of the day's summary below |
  | Tasks | The done ones of the day and the late ones; those with no date only when there is nothing else |
  | Savings | Plans up to date: the period has its amount, or its day is still ahead |
  | Measurements | The ones with a value in the current week of the user |

- Every block shows its button to start a session. Outside its hour, from 5
  minutes before it starts to its end (R15), the button is disabled and its
  tooltip says why (owner, 29-12-2026).
- Blocks: with more than that, a button at the end opens the rest in place; the
  device remembers whether it was open.
- The day's summary goes above the week strip: a ring with the share of
  `summary.met` over `summary.due`, and a bar for the habits to build, those to
  quit and the tasks. The habits are the due ones (`is_due_today`), so they add
  up to the summary; the tasks stay out of the ring (owner, 30-12-2026).
- A habit to quit with no answer says "Not logged yet" and does not count as
  met while its day is open: it counts once "Clean day" is logged, or with an
  amount within its limit (owner, 30-12-2026). The API already takes it as
  clean, so the page takes it off the ring, the bar, the counter of the section
  and the ring of today in the week strip. Once the day closes with no answer it
  is a clean day (R4), so the streak stays.
- Two columns where the content has 768 px, one below it.
- Habits and tasks show their progress in the title, such as "2 of 7".
- "Filter and organize", one button per section with 2 items or more (owner,
  30-12-2026), opens a modal with the filters in one row, a dropdown each that
  takes several values, and how to group and sort in another:

  | Section | Filters | Group by (first is the default) | Sort by (first is the default) |
  |---|---|---|---|
  | Habits to build, habits to quit | Type, area, status | Area and category, type, status, frequency, none | Name, progress (highest first), streak (longest first) |

- The area filter lists every area of the tree, also those with no habit that
  day. Any of the values of a filter matches, and an item has to match every
  filter; with nothing found, the section says so.
- The filters that are on show as chips under the title, each with a button
  that removes it; the button counts the chosen values. With a filter on, every
  result shows.
- The filters last while Today is open; the grouping and the order are
  remembered on the device, per section, and clearing the filters keeps them.

### Components from `@mikairo/ui`

Habit card with progress against minimum and target, number field with
unit, serving button, moment chips, day state badge, streak badge, week
strip, banners. Requested once the owner approves.

## Owner decisions (approved on 18-12-2026)

- A day with no log of a quit habit counts as at the target once it closes.
- Quit days at the target pay the target coins (R18, flow 19).
- Only active habits are logged; the Archive takes no logs.
