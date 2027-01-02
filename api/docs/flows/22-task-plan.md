# Flow 22. Task plan

Status: approved by the owner on 28-12-2026. Built on 28-12-2026:
the `plans` app of the API, `TaskRow` in `@mikairo/ui` and
`src/features/tasks/` of `web`.

The user lists what has to be done once to reach a checkpoint of the vision
or a goal: book, buy, call, publish. A task may have a section and a date; a
dated one shows in Today on its day. Rules: R35 of
`api/docs/product/business-rules.md`, item 20 of
`api/docs/product/mvp-scope.md` and ADR 0021 section 5. What repeats every
week is flow 23, savings are flow 24 and the work of a calendar block stays in
its backlog (flow 15).

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Validation and errors](#validation-and-errors)
  - [Tests](#tests)
- [Web](#web)
- [Owner decisions](#owner-decisions)
- [How it is built (28-12-2026)](#how-it-is-built-28-12-2026)
<!-- tocstop -->

## Journey

1. **Open.** A checkpoint of an objective and a goal each have a list
   "Tasks". Empty, it says what it is for. The page of a checkpoint starts
   with a card: the image of the objective, its area, its title (its link opens
   its summary), the days of the checkpoint, what it expects at its end, a ring
   with how many tasks are done, and how many are late or for today.
2. **Add.** "Add task", the primary button of the page, opens a dialog with the
   title (1 to 120 characters, digits allowed) and, optionally, a description,
   a date inside the period and a section. Each section has its own "Add task",
   which leaves the task in it. The title of a task opens its detail.
3. **Sections.** Optional groups (1 to 80 characters), added from "More
   actions" and shown in one column after the tasks without one. Each opens and
   closes, with how many of its tasks are done; one button does it for all.
   Deleting one keeps its tasks, which move to the top.
4. **Order.** Tasks and sections are dragged, or moved with the arrow keys on
   their handle or "Move up" and "Move down", and slide to their new place.
   "Filter and organize" filters by status and date, and sorts by date. While a
   filter or that order is on nothing can be moved, and the handle says why.
5. **Its day.** A dated task shows in Today, in its own section under
   the habits, by area and objective or goal, whose name opens its list. It is
   ticked there and keeps its place.
6. **Late.** A task not done after its date stays pending, marked "Late", and
   keeps showing in Today until it is done, moved to another day or left
   without a date.
7. **Done.** Ticking works offline. A done task is struck through and slides
   down to a "Done" group at the end, closed at first, with its day; it can be unticked.
8. **The checkpoint becomes the goal.** Its tasks move to the goal, as its
   habits do.
9. **The period ends.** Pending tasks leave Today and stay in the closed
   checkpoint or goal, read only. The user can move them to a later
   checkpoint of the same objective that is already open; rescheduling a failed goal takes them to
   the new goal. A moved task loses its date.

## What exists and what changes

| Today | After this flow |
|---|---|
| Only a calendar habit has a list of work (its backlog) | A checkpoint or a goal has tasks, with or without habits |
| Today shows only habits | Today also shows the tasks of the day and the late ones |
| An achievement stays at 0 % until it is marked as achieved | It moves with its tasks (decision 7) |
| A goal measures habits, the backlog or typed values | It can also measure its tasks (decision 8) |
| Turning a checkpoint into the goal moves its habits | It moves its habits and its tasks |

New `plans` app, which flows 23 and 24 will share, with two tables:

- **`TaskStage`:** user, checkpoint or goal (exactly one), title, position.
- **`Task`:** user, checkpoint or goal (exactly one), stage, title,
  optional `description` (280), `due_date`, position, `done_at`.

Nothing here touches a habit: no logs, compliance, streaks or coins (R35).

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

| Operation | Purpose |
|---|---|
| `GET /checkpoints/{id}/tasks`, `GET /goals/{id}/tasks` | Sections and tasks in order, done ones included |
| `POST /checkpoints/{id}/tasks`, `POST /goals/{id}/tasks` | Add a task `{title, description, stage, due_date}` at the end of its section |
| `POST /checkpoints/{id}/task-stages`, `POST /goals/{id}/task-stages` | Add a section `{title}` |
| `PATCH`, `DELETE /tasks/{id}` | Edit `{title, description, stage, due_date, done}` or delete |
| `PATCH`, `DELETE /task-stages/{id}` | Rename, or delete and keep its tasks |
| `PUT /checkpoints/{id}/tasks/order`, `PUT /goals/{id}/tasks/order` | The whole order in one call |
| `POST /checkpoints/{id}/tasks/move` | Take pending tasks `{tasks}` from another checkpoint of the objective |
| `GET /today` | Gains `tasks`: due that day and, for today, the late ones |

Every write answers the whole list, as the backlog does.
Tasks and sections join the sync pull, and `task` joins the push with one
change: `done`, resolved by the latest tick.

### Validation and errors

| Case | Answer |
|---|---|
| Another user's checkpoint, goal, task or section | `404 not_found` |
| Title empty or too long, a description too long, or a section of another list | `400 validation_error` on the field |
| A date outside the period, or after the deadline | `400 validation_error` (`outside_period`) on `due_date` |
| A sub-goal | `422 tasks_need_parent_goal` |
| More than 100 tasks or 10 sections in a list | `422 task_limit_reached` with `limit` |
| Any change once the checkpoint or goal is closed, or its objective is not active | `409 tasks_closed` |
| Any change, a tick too, before the planning window of the checkpoint | `422 checkpoint_not_open` with `opens_on` |
| A checkpoint that already became a goal | `422 checkpoint_not_plannable`; its tasks are in the goal |
| An order that misses or adds an id | `400 validation_error` on `tasks` or `stages` |

A tick made offline before the period closed and synced later is accepted. One
made before the planning window is refused (`checkpoint_not_open`).

### Tests

- Today in the user's timezone: the day before, the day, late, done late, and
  nothing from a period that has not started.
- Tasks move with the checkpoint to its goal, and back if that goal is deleted
  before its period starts; to the new goal when a failed one is rescheduled.
- Progress of an achievement: no tasks, some, all, unticked, deleted.
- A tick never changes a habit, its streak, the coins or a report.
- Offline tick: applied, repeated, older than the server's and after the
  close.
- Limits, sections, order, export, deletion of the account, and `404` for
  another user on every route.

## Web

- **Objective detail:** each checkpoint shows its count ("3 of 8 tasks") and
  opens its list.
- **Goal detail:** the Plan tab shows for every goal: tasks first, then the
  backlogs of its calendar habits.
- **Today:** the section "Tasks" under the habits, by area and objective or
  goal, late ones first. The day's habit counter does not include them. With 2
  tasks or more, "Filter and organize" (flow 08, "Sections") offers:
  - filters: area, date (late, of the day, no date) and status (to do, done);
  - group by: area and objective or goal (the default), objective or goal, date,
    none;
  - sort by: date (the default), name.

  The date is read from the day on screen: on another day its tasks are of that
  day, never late.
- **Goal form:** the source "Tasks done" in the metric editor.
- **States:** empty, all done, late, offline (only ticking), closed (read
  only, with "Move pending tasks").
- **Components:** the backlog's exist (item row with checkbox and drag handle,
  inline field, section heading, disclosure). One new `@mikairo/ui`
  component: a **task row** with checkbox, date, "Late" mark
  and where it belongs.

## Owner decisions

Approved on 28-12-2026, with the component:

1. **When they can be written.** From the planning window of the checkpoint on
   (R33), half-years included, as its habits and its routine (owner,
   01-01-2027; before, from the first day of the year). Tasks a locked one
   already has are only read until then. A quarterly objective is planned
   ahead (R34), so its tasks do not wait. A date only falls inside the period.
2. **Which goals.** Weekly, monthly and quarterly goals. A sub-goal has no
   list of its own: its tasks go in its goal.
3. **Late tasks stay in Today** until they are done, moved or left without a
   date, instead of showing only in their list.
4. **When the period ends** nothing moves by itself: the user chooses what
   goes to a later checkpoint.
5. **Achieving or dropping an objective** takes its tasks out of Today and
   leaves them read only; reopening it brings them back. Those already in an
   active goal stay with the goal.
6. **Limits:** 100 tasks and 10 sections per list.
7. **Progress of an achievement:** tasks done over all the tasks of its
   checkpoints and their goals. With no tasks it stays at 0 % until it is
   achieved, as today. Finishing them never marks it as achieved, but it cannot
   be marked with tasks pending (flow 27, decision 3). Tasks do not move the other three types, which have their own measure.
8. **Goal metric "Tasks done" (%)**, so a goal with no numbers can be
   evaluated. It reads the tasks of that goal and counts only what was done
   from its first counted day to its deadline, like plan progress.
9. **No repetition, reminders or subtasks.** What repeats is a habit or a
   routine, and Today already shows what is due.
   A task has an optional description instead (owner decision of 31-12-2026):
   it is written in its form and read in its detail and under the task in its
   own list, never in the row of Today.
10. **Not in Calendar or Reports** in the MVP; only in Today and in their own
    list.

## How it is built (28-12-2026)

- `plans/services/`: `owners.py` (what a list hangs from, its days and when it
  closes), `tasks.py` (changes, moves, ticks) and `export.py`.
  `plans/selectors/tasks.py` reads the tasks of Today. Flows 23 and 24 reuse
  `Owner` and the abstract `PlanRow`.
- `Task.ticked_at` keeps the instant of the last tick on its device, apart
  from `updated_at`: editing the title in between never discards a tick made
  offline.
- `tasks/move` also takes pending tasks of a goal of the same objective, and
  puts them in the goal when the target checkpoint already became one. A
  section of the same name is reused, or added while there is room.
- `task_progress` is refused on a sub-goal (`not_allowed`), which has no list.
- `web`: a checkpoint has its own page,
  `/vision/objectives/:id/checkpoints/:checkpointId`; a goal has the
  list first in its Plan tab, which every goal now shows. Every tick goes
  through the outbox, with or without a connection; a refused one goes back to
  what the task was and is reported in Settings, Sync.
- Order changes by dragging the handle with a mouse, a pen or a finger, with the
  arrow keys on it or with the menu, as in the backlog. The new order shows at
  once and is saved after, one at a time
  (`web/src/features/tasks/use-task-drag.ts`).
  Escape during a drag leaves the list as it was.
- The list is one `GroupedSection` with `softOrder`, the same on the page of a
  checkpoint and in the Plan tab of a goal (`task-board.tsx`).
- `tasks_count` and `tasks_done` of a checkpoint count only its own list; once
  it is the goal they are in the goal. The sync entity does not carry them:
  the client counts the tasks it has.
