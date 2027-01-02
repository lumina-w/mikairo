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
     "I did not relapse" (0) and "I relapsed" (1). The day keeps one log, so
     "Change" edits it or takes it back.
   - A quantity: type it, or tap a serving when the habit has one.
   - Whatever is measured sums its logs of the day, by hand or with the
     stopwatch, each with an optional moment (R3; owner, 30-12-2026). Once the
     day has one, the sheet shows "Logged today" with their total, each log
     with its hour, the latest first and three to a page, to edit or delete, and
     says how the day ends with the value typed.
   - An optional extra value in the extra unit, informational (R25).
   - An optional note.
   - A log of 0 says that nothing was done, or a clean day (R3), which is not
     the same as no log: `logs_count` is over 0 and the total is 0. The first
     amount logged after it takes its place.
3. **Calendar habits** are not logged: their time comes from focus sessions
   (R16).
4. **Other days.** Only today takes logs, from midnight to midnight in the
   user's timezone (R1); the sheet asks for no day and starts on the moment it
   is now (owner, 30-12-2026). A day of the week strip shows Today as of that
   day, in the same page: its blocks, habits, tasks and lists. The buttons of
   its habits, blocks, routine, savings and measurements stay in place,
   disabled, and a tooltip says that the day is over or has not come. Its tasks
   can still be ticked: a late task is done on another day. A log written offline keeps its day and
   re-evaluates the periods it touches when it syncs (R5).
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
| `local_date` | Yes | From the habit's start to today; the server takes one day more for a clock ahead (R1) |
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
| Second log of a day on a yes or no habit | `409` `day_already_logged` |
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
  it (`not_found`, `habit_archived`) and explained in the sync report. So is a
  log created on the device for a day that already has one
  (`day_already_logged`): the log the server kept is the one that shows.

### The habit card (owner, 30-12-2026)

Every habit has the same card, with the same parts in the same order:

1. Title, which opens the detail, and streak.
2. Kind (owner, 30-12-2026), a chip and how often, such as "3 times a week":
   "Yes or no"; "Amount", one log a day; "Several times a day", logs that add
   up; "Time", in minutes; or "With calendar", in focus sessions. A habit to
   quit has the same ones. The button beside it explains what each amount of
   the day means and how the week or the month is met; the list has both too.
3. Status in words. The circle beside the title only draws it: it never logs.
4. Bar of the day against its minimum and target, or its limit. A yes or no
   habit to build of several days counts the times done of its period.
5. The seven days of the week, from `GET /week`; they are left out without it.
6. Buttons, always with a text and never two of a variant.

| Habit | Buttons |
|---|---|
| Yes or no, to build | "I did it", "I did not do it" |
| Yes or no, to quit | "I did not relapse", "I relapsed" |
| Yes or no, answered | "Change", which brings both answers back and "Remove answer" |
| Amount, to build | "Log", and "I did not do it" until something is logged |
| Amount, to quit | "Log use", and "None today" ("None that day" on another day) until something is logged |
| Amount with a serving | "+250 ml", "Log" |
| Time | "Stopwatch" (only today), "Log" |
| Calendar | "Start session", or "View active session" while one of the habit runs |

| Status | When |
|---|---|
| Not logged yet, or No log on a day that is over | The day of a habit to build has no log |
| No log: counts as 0, No log: counts as no relapse | The day of a habit to quit has no log |
| In progress, Minimum met, Target met | A habit to build with an amount |
| You did not do it | A habit to build with a log of 0 |
| None today, Within the maximum, Over the maximum | A habit to quit with an amount |
| You did not relapse, You relapsed | A yes or no habit to quit |
| Protected | A past day that a freeze covered |
| Starts at, Now, The block ended, No block this day | A calendar habit with no minutes yet |
| Cannot be logged yet | A day that has not come, which has no buttons and says why |

- A calendar habit follows its block: the session starts from 5 minutes before
  it to its end (R15), and the disabled button says why. Only today starts
  sessions and the stopwatch.
- The stopwatch and the session open in a dialog over Today and never leave the
  page (owner, 30-12-2026), also from the detail and from a block. Closing the
  dialog stops nothing: the time goes on and the same button opens it again.
  The dialog asks for no day or hour: what it records is of today, now. Flows 09
  and 16 describe each one.
- The log sheet has shortcuts for the day it opens on: the minimum, the target
  and "I did not do it", as the total of the day. A habit of several logs that
  already has some gets what is missing, as "Complete the minimum (+1000 ml)".
  A shortcut fills the amount; saving is still the person's.
- `habitView` in `web/src/features/today/today-habit-view.ts` decides the status
  and the buttons for the card, the row and the detail.

### The detail in Today (owner, 30-12-2026)

The title of a habit opens its detail over Today. A breadcrumb under its title,
always in sight, leads from Habits to its area, category and subcategory; every
step is a link, as is "See full detail". The info button right after the last word
of the title explains how the habit is measured.

| Tab | Shows |
|---|---|
| Today, or the day on screen | Bar, status, streak, block and list of the day |
| Plan | Calendar habits only: how much is done and the items to do by stage, five to a page, read-only (flow 15; owner, 30-12-2026); how to start one when it has none |
| Progress | Chart of the week, share of the days met, best streak |
| History | Results and logs of the seven days up to the day on screen; left out when empty |
| Rules | The rules of the habit |

- History keeps at most seven lines, results first, and is as tall as they are;
  the rest is in the full detail (owner, 30-12-2026).
- Its button is the main one of the card. The detail closes before the log
  sheet opens, so they never stack.
- Nothing scrolls: what does not fit goes in parts, and the tabs stay in every
  part.
- Without a connection it shows the rules and the logs of the device.

The titles of a block, a task, a measurement and a savings plan open theirs in the same dialog
(owner, 30-12-2026). Each one links to its place, and its button closes it first:

| Detail | Shows | Button | Link |
|---|---|---|---|
| Block | Its hour, the blocks it overlaps and how its habits go; in another tab, the plan of each habit | Start session, closed for the same reasons as on the card | The plan of the habit, or the calendar when it has several |
| Task | Its day and its status, under its goal, or its objective and checkpoint | Mark as done, or as not done | The goal or the checkpoint |
| Measurement | What it is, value, target and deadline; in another tab, every value entered | Enter value | The objective |
| Savings plan | What is saved of the total, what the period asks for, how it goes, how often and its deadline; in another tab, its last seven movements | Contribute | The page of the plan |

Without a connection a measurement shows the last values read or, if there are
none, only those entered on the device, and says so.

### Sections (owner, 28-12-2026)

| Section | Always shows | Order |
|---|---|---|
| Blocks | 4 | In progress, the next ones by hour, then those already over |
| Habits to build, habits to quit | All, in open areas | By area and category, alphabetical; both names open `/habits` with every habit of that area or category and kind |
| Tasks | All, in open areas | By area, then objective or goal: the ones with a late task first, those with no dates last, then by name. Inside, latest first |
| Savings | All, in open areas | By area, then objective: nearest date, then name |
| Measurements of the objectives | All, in open areas | By area, then name |

- A section menu to the left of the main button of the title line, at every
  width, goes to any section on the page (owner, 30-12-2026).
- Areas open and close (owner, 30-12-2026); categories, objectives and goals
  do not. Closing an area hides only its cards or rows: its name,
  its progress, such as "3 of 5", and the names of its categories or
  objectives stay, with a check when it is complete. An only category,
  objective or goal goes on the same line, with its link. Any other grouping
  of the habits opens and closes the same way.
- The name of an area or a category is text only, with no dot of colour: the
  dots belong to the habits inside it (owner, 01-01-2027).
- Each section of habits has a selector, "Cards" (the default) or "List", which
  the device remembers. A line of the list has the status, the progress, the
  streak and the same buttons, without the bar and the week.
- An area with something pending starts open and a complete one closed. That is
  taken when the day loads: an area never closes while its items are ticked.
  What the person opens or closes is remembered on the device, per section and
  area. With a filter on, every area with results is open and what is
  remembered stays as it was.
- "Completed today" (owner, 30-12-2026): a group at the end of each section of
  habits, only on the current day, that starts closed every day and says how
  many it holds. A habit to build goes there on its own when it reaches its
  target; one at its minimum, or one to quit whose day is logged and met, goes
  with "Hide for today", on its card and in its detail (only in its detail when
  its list of the day takes that button). "Show again" brings it back, and so does
  a correction that leaves it below its minimum. It still counts in the title,
  the summary and the streak. What is chosen by hand is kept on the device until
  the day changes.
- With two areas or more, one button changes them together: "Collapse all"
  while any is open, "Expand all" once every one is closed (owner, 30-12-2026).
- The title, the date and the main button stay under the header while the page
  scrolls, on every page (owner, 30-12-2026).
- At every width, a button to the left of the main one opens a menu over the page with
  the sections that show, their figures and, under the habits, their groups
  (owner, 30-12-2026). Choosing one opens it when closed, scrolls to it and
  moves the focus to it; the section being read is marked.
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
- A habit to quit with no answer says that no log counts as 0, and does not count as
  met while its day is open: it counts once "None today" is logged, or with an
  amount within its limit (owner, 30-12-2026). The API already takes it as
  clean, so the page takes it off the ring, the bar, the counter of the section
  and the ring of today in the week strip. Once the day closes with no answer it
  is a clean day (R4), so the streak stays.
- A habit to quit counted by period ("3 times a week") stays in Today every day
  it can be done, although its period is met from the start; a day over its
  limit does not count as met (owner, 31-12-2026).
- Two columns where the content has 768 px, one below it.
- Habits and tasks show their progress in the title, such as "2 of 7".
- "Filter and organize", one button in each section of habits, tasks and
  savings with 2 items or more (owner, 30-12-2026), opens a modal with the
  filters in one row, a dropdown each that takes several values, and how to
  group and sort in another. Blocks and measurements do not have it (owner,
  01-01-2027):

  | Section | Filters | Group by (first is the default) | Sort by (first is the default) |
  |---|---|---|---|
  | Habits to build, habits to quit | Type, area, status | Area and category, status, frequency, none | Name, progress (highest first), streak (longest first) |
  | Tasks | Area, date (late, of the day, no date), status | Area and objective or goal, objective or goal, date, none | Date, name |
  | Savings | Area, status | Area and objective, objective, status, none | Date, name, progress |

- The date of a task is read from the day on screen: on another day its tasks are
  of that day, never late. The detail of a task still compares it with today.

- The type of a habit, calendar or free, only filters: grouping by it hid the
  tree of areas and categories (owner, 01-01-2027).
- The area filter lists every area of the tree, also those with no habit that
  day. Any of the values of a filter matches, and an item has to match every
  filter; with nothing found, the section says so.
- The filters that are on show as chips under the title, each with a button
  that removes it; the button counts the chosen values. With a filter on, every
  result shows.
- An item that a filter takes away, such as a task once it is ticked, gives the
  focus to the next one, or to the button of the filters when none is left.
- The filters last while Today is open, also from one day to another; the
  grouping and the order are remembered on the device, per section, and clearing
  the filters keeps them.

### Components from `@mikairo/ui`

Habit card with progress against minimum and target, number field with
unit, serving button, moment chips, day state badge, streak badge, week
strip, banners. Requested once the owner approves.

## Owner decisions (approved on 18-12-2026)

- A day with no log of a quit habit counts as at the target once it closes.
- Quit days at the target pay the target coins (R18, flow 19).
- Only active habits are logged; the Archive takes no logs.
