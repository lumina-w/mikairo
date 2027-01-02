# Flow 23. Weekly routine and "X times a month"

Status: approved by the owner on 28-12-2026. Built on 28-12-2026:
the `plans` app of the API, `RoutineDayCard` in `@mikairo/ui` and
`src/features/routines/` of `web`.

Two things that repeat. A **routine** is a typical week with a list per day,
each list tied to a habit: what the Monday training is made of. **X times a
month, on any day** is a new form of the monthly frequency. Rules: R37 and R2
of `api/docs/product/business-rules.md`, item 20 of
`api/docs/product/mvp-scope.md` and ADR 0021 sections 5 and 6. What is done
once is flow 22, savings are flow 24.

## Contents

<!-- toc -->
- [Journey: the routine](#journey-the-routine)
- [Journey: X times a month](#journey-x-times-a-month)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey: the routine

1. **Open.** A goal, and a checkpoint whose planning window is open, each have
   a "Routine". Empty, it says what it is for and offers "Add a list".
2. **Add a list.** One of the habits linked to that goal or checkpoint, one or
   more weekdays, a name (1 to 40 characters, such as "Legs") and its items
   (1 to 120 characters, digits allowed: "Squats 3 x 12"). Several weekdays
   make one separate list for each day.
3. **See the week.** Seven days in the user's week order (R12), each with its
   lists. A day without lists says so.
4. **Change.** Rename, reorder, add or delete items, copy a list to another
   day, delete a list. The change starts on the next week and the screen says
   from which day; this week and the past ones keep their lists.
5. **The day.** In Today, the habit's card shows the list of the day and how
   many items are done ("Legs, 2 of 6"). It opens the list to tick them, also
   offline.
6. **The habit is logged apart.** Ticking every item logs nothing, and logging
   the habit ticks nothing.
7. **Look back.** The routine can show past weeks with what was ticked.
   A mark can be changed until its week ends.
8. **The checkpoint becomes the goal.** Its routine moves to the goal, with its
   habits and tasks.
9. **The period ends.** The routine leaves Today and stays read only. The next
   goal or checkpoint can start with a copy of it, and rescheduling a failed
   goal copies it to the new one. Only the lists whose habit is linked there
   are copied.

Example: a goal "Get stronger" with the habit "Gym" on Mondays, Wednesdays and
Fridays has three lists: Legs, Back and Chest. On a Wednesday the user removes
an item from Legs; next Monday shows the new list and last Monday keeps the
old one.

## Journey: X times a month

1. **Choose.** In the frequency step of a habit (flow 06), "Monthly" gains a
   fourth form, "X times, any day", with a number from 1 to 28.
2. **Today.** The habit shows every day with its count ("2 of 4 this month")
   and is pending until the month has its X days. After that it stays visible
   as done and can still be logged.
3. **Close.** The month is approved when X different days reached the minimum,
   and at target when X days reached the target. Two logs on the same day are
   one day.

Example: "Call my grandmother", 4 times a month, minimum 1. Calls on the 3, 3,
10 and 21 are three days: the month closes failed. With one more on the 30 it
is approved.

## What exists and what changes

| Today | After this flow |
|---|---|
| A habit has no content but its title and description | A habit can have a list for each weekday inside a goal or a checkpoint |
| Only a calendar habit has a list of work, and each item is done once | A free or calendar habit can have a list that repeats every week |
| Monthly: weekdays, an nth weekday or days of the month | Also X times on any day |
| "X times" exists only for a week | It exists for a week and a month |
| A checkpoint that becomes the goal gives it habits and tasks | It also gives it its routine |

New tables in the `plans` app of flow 22:

- **`Routine`:** a version of the typical week: user, checkpoint or goal
  (exactly one), `effective_from` and its lists. The same idea as
  `HabitConfigVersion` (R6).
- **`RoutineMark`:** user, item, `local_date`, done, `ticked_at`. One per item
  and day.

The monthly form adds the value `any_day` to `monthly_mode` and uses the
existing `times_per_period`. No new column.

Nothing in a routine writes a log or touches compliance, streaks, coins or a
report (R37).

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

| Operation | Purpose |
|---|---|
| `GET /checkpoints/{id}/routine?week=`, `GET /goals/{id}/routine?week=` | The lists in force that week with their marks, whether it can change, and the version that starts later, if any |
| `PUT /checkpoints/{id}/routine`, `PUT /goals/{id}/routine` | The whole typical week in one call; saves the next version |
| `POST /checkpoints/{id}/routine/copy`, `POST /goals/{id}/routine/copy` | Start from the routine of an earlier `{goal}` or `{checkpoint}` |
| `GET /today` | Each habit gains `routine`: its list of the day with its items and marks |
| `POST /habits`, `PATCH /habits/{id}` | `monthly_mode: any_day` with `times_per_period` |

The routine is saved whole, not item by item: every change belongs to the same
next version. Versions, lists and items join the sync pull; `routine_mark`
joins the push, and the latest tick wins, as in flow 22.

### Validation and errors

| Case | Answer |
|---|---|
| Another user's checkpoint, goal, habit or item | `404 not_found` |
| A habit not linked to that goal, its sub-goals or that checkpoint | `400 validation_error` (`not_linked`) on the list |
| A weekday the habit is never due on | `400 validation_error` (`not_due`) on the list |
| Two lists of one habit on the same weekday | `400 validation_error` (`duplicated`) |
| An empty name, item or list | `400 validation_error` on the field |
| More than 3 lists in a day or 20 items in a list | `422 routine_limit_reached` with `limit` |
| A sub-goal | `422 routine_needs_parent_goal` |
| A checkpoint before its planning window | `422 checkpoint_not_open` |
| A checkpoint that became a goal | `422 checkpoint_not_plannable` |
| A closed goal or checkpoint, or an objective that is not active | `409 routine_closed` |
| A mark for a future day, or for a week that ended | `rejected` with `routine_day_closed` |
| `any_day` without a number from 1 to 28 | `400 validation_error` on `times_per_period` |
| `any_day` for a habit to quit | `400 validation_error` on `monthly_mode` |

A mark made offline before its week ended and synced later is accepted.

### Tests

- Versions: the first one, a change in the middle of a week, two changes in the
  same week, a change of the first day of the week (flow 04).
- Today: a weekday with and without a list, a habit archived, unlinked or with
  a new frequency, the last and the first day of a goal.
- A mark never changes a log, the streak, the coins or a report, and a log
  never changes a mark.
- Offline marks: applied, repeated, older than the server's, after the week.
- The routine moves with its checkpoint and is copied on reschedule.
- `any_day`: X days, the same day twice, a first short month, February, an end
  after N occurrences, a change of X in the middle of the month, coins once.
- Limits, export, deletion of the account and `404` for another user.

## Web

- **Goal, Plan tab:** the routine between the tasks and the calendar plans.
- **Objective detail:** each checkpoint shows "Routine" with its number of
  lists and opens its page, next to its tasks.
- **Editor:** a dialog for one list (habit, weekdays, name, items), and the
  week behind it. A notice says from which day the change applies.
- **Today:** the habit card shows the list of the day; it opens in a sheet.
- **Habit form:** the fourth monthly form with its number. Its summary says
  "4 times a month, any day".
- **States:** empty, day without lists, change waiting for next week, offline
  (only ticking), closed (read only, with "Use it in the next period").
- **Components:** the inline field, checkbox row, day picker, stepper and
  sheet exist. One new `@mikairo/ui` component: a **routine
  day card** with the weekday, the habit, the name of the list and how many
  items are done.

## Owner decisions

Approved on 28-12-2026, with the component:

1. **Where it lives.** In a goal or a checkpoint, for the habits linked to it.
   A habit linked to nothing has no routine.
2. **When it is created.** A checkpoint's routine waits for its planning
   window (R33), because its habits do too. A sub-goal has none: its lists go
   in its goal.
3. **Several lists a day:** up to 3, each of a different habit, so training and
   meals fit on the same Monday. Up to 20 items per list.
4. **Only on days the habit is due.** With a habit "X times a month" or
   quarterly, any weekday. If its frequency changes later, a list left on
   another day is kept but does not show in Today, and the editor says so.
5. **Changes start next week.** The exception is the first version: it starts
   today, or on the first day of the period when that is later. Until that
   week ends it can still be corrected, and the change applies at once.
6. **Marks and logs stay apart.** Ticking every item does not log the habit.
7. **A mark can be changed until its week ends,** not only on its day. Never
   for a future day.
8. **Reuse by copy.** The next period starts empty and offers to copy the
   previous routine; nothing is copied by itself, except when a failed goal is
   rescheduled.
9. **Not in Calendar, Reports or notifications** in the MVP. No sets,
   repetitions, weights or nutrition values: an item is only text.
10. **X from 1 to 28,** so every month can reach it.
11. **All X days are needed,** as in the weekly form, instead of the 90 % the
    other monthly forms ask for: with 10 times a month, 9 are not enough. A
    quarter keeps the 90 % rule over the times of its months.
12. **The first month is prorated,** as the first week is: 4 times a month
    started on 16 June asks for 2 (4 x 15 / 30).
13. **Only for habits to build.** For a habit to quit, a day without a log is a
    clean day, so any X would be reached by itself. Coins and milestones are
    those of a monthly habit.

## How it is built (28-12-2026)

- `plans/services/routines.py` (versions, copy, moves and marks) and
  `plans/selectors/routines.py` (the list of each habit in Today).
- The lists live in one JSON column of the version, because they are always
  read and saved whole and a saved week never changes. The proposal had two
  more tables for them.
- Only a quarter or a month of the vision has a routine: half-years take no
  habits (R34).
- A list kept as it was is not checked again against its habit, so one that
  its habit left behind never blocks saving the others. `in_today` marks it.
- In the last week of a period there is no next week left: the routine cannot
  change and `saves_on` is null.
- `web`: a quarter has its own page,
  `/goals/vision/objectives/:id/checkpoints/:checkpointId/routine`; a goal has
  the routine in its Plan tab, after the tasks. "This week" and the week the
  changes apply from are two views once the first week ended.
- The form writes the items one per line. An unchanged line keeps its id and
  an edited one takes the id left at its place, so its marks stay. Choosing
  another day copies the list there.
- In Today the list opens from a button on the habit's card, in a sheet. Every
  monthly habit shows how far its month is ("2 of 4 this month").
- In the step by step form of a habit on a phone the monthly forms are a list
  to choose from, because four cards do not fit without scrolling.
- `habits/schedule.py` treats `any_day` as a counted form (`is_counted`), as
  the weekly "X times": one slot per month, no result by day.
