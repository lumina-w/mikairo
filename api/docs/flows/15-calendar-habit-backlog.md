# Flow 15. Calendar habit backlog

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended). API built on 19-12-2026; the web screens are
built on `@mikairo/ui` by 24-12-2026 (`web/src/features/habits/habit-plan/`, `goals/`).

Each calendar habit keeps a backlog: the list of things its calendar blocks
will work on, optionally grouped into stages. The user builds and orders it,
marks items done, and sees it from the habit and from its goal, where it
also feeds the goal's plan progress metric. Picking items for one focus
session and ticking them during it is flow 16. Rules: R27 and R30 of
`api/docs/product/business-rules.md`, ADR 0020 sections 8 and 12 (which replace
the goal-level plan of ADR 0019 section 9), the backlog entities of
`api/docs/data-model/redesign.md` and the Habit and Goal details of
`api/docs/product/navigation.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Operations](#operations)
  - [Validation and errors](#validation-and-errors)
  - [Plan progress metric (decision 5)](#plan-progress-metric-decision-5)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **Open.** Habit detail (`/habits/:id`), tab **Plan**, shown for calendar
   habits only. A new calendar habit has an empty backlog; the tab explains
   what it is for and offers "Add an item".
2. **Add.** A title (1 to 120 characters) and, optionally, the stage it
   belongs to. Items without a stage sit at the top, under no heading.
   Several items can be added in a row without closing the field.
3. **Stages.** "Add a stage" creates a heading (1 to 80 characters). Items
   are moved into or out of a stage. A stage is renamed or deleted; deleting
   it keeps its items, which move to the top without a stage (decision 3).
4. **Order.** Stages and items are dragged into the user's order, or moved
   with "Move up" and "Move down" from the keyboard and screen readers.
5. **Done.** An item is marked done (and undone) from the backlog; flow 16
   also marks it done from a session. Done items leave the pending list and
   show in a collapsed "Done" group with the day they were done.
6. **Edit and delete.** An item's title is edited in place. Deleting an
   item asks for confirmation when it was planned in a past session, whose
   history keeps its title (decision 4).
7. **Goal Plan tab.** Goal detail (`/goals/:id`), tab **Plan**: the
   backlogs of the calendar habits linked to the goal and its sub-goals,
   each with its done and pending counts, read-only with a link to edit it
   in the habit. When the goal has a plan progress metric, its value shows
   on top.
8. **Plan progress metric.** In the goal form (flow 13), a process metric
   "Plan progress" is offered once a calendar habit is linked to the goal or
   one of its sub-goals (decision 5).

Editing the backlog is online only (R30); the backlog is pulled by sync so
the habit, the goal and the session (flow 16) read it offline.

## What exists and what changes

| Today | After this flow |
|---|---|
| `BacklogStage` and `BacklogItem` are only in the data model design | New tables in the `focus` app (decision 1), pulled by sync as `backlog_stage` and `backlog_item` |
| `plan_progress` metrics are refused (flow 14, decision 3) | Accepted when the goal has a calendar habit; computed by `goals/services/progress.py` |
| The habit Plan tab and the goal Plan tab do not exist | Both exist; the goal tab is read-only |
| Archiving or deleting a habit does not touch backlogs | An archived habit's backlog is read-only; a deleted habit's backlog is deleted with it |
| The data export has no backlog | Sections `backlog_stages` and `backlog_items` |

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Purpose |
|---|---|
| `GET /habits/{id}/backlog` | Stages and items of a calendar habit, in order, done items included |
| `POST /habits/{id}/backlog/stages` | Add a stage `{title}` at the end |
| `PATCH /backlog-stages/{id}` | Rename `{title}` |
| `DELETE /backlog-stages/{id}` | Delete it; its items move to no stage |
| `POST /habits/{id}/backlog/items` | Add an item `{title, stage}` at the end of its stage |
| `PATCH /backlog-items/{id}` | Edit `{title, stage, done}`; `done` sets or clears `done_at` |
| `DELETE /backlog-items/{id}` | Delete it (soft delete, kept by past session plans) |
| `PUT /habits/{id}/backlog/order` | The whole order in one call: `{stages: [id, ...], items: [{id, stage}, ...]}` (decision 6) |
| `GET /goals`, `GET /goals/{id}` | A `plan_progress` metric reads the backlogs (decision 5) |

Every operation answers the habit's whole backlog, so the client never
reconciles partial orders.

### Validation and errors

| Case | Answer |
|---|---|
| A free habit, or another user's habit | `422 backlog_needs_calendar_habit`; `404 not_found` |
| An archived or deleted habit | `422 habit_archived`; `404 not_found` |
| Title empty or too long | `400 validation_error` on `title` |
| A stage of another habit | `400 validation_error` on `stage` |
| More than 30 stages or 300 live items per habit (decision 2) | `422 backlog_limit_reached` with `limit` |
| An order that misses or adds an id of the backlog | `400 validation_error` on `stages` or `items` |
| A `plan_progress` metric on a goal with no calendar habit | `400 validation_error` (`no_calendar_habit`) on `process_source` |

### Plan progress metric (decision 5)

- Habits read: the live calendar habits linked to the metric's goal, and for
  a parent goal also to its sub-goals.
- Value, in percent: items done from the goal's first counted day to its
  deadline, divided by the items pending on the first counted day plus the
  items added until the deadline, rounded down. Items deleted in between
  leave both counts.
- Recomputed on every backlog change of those habits, like habit logs refresh
  habit metrics (flow 14).

### Tests

- Backlog: add, rename, move between stages, delete a stage keeps its items,
  done and undone set and clear `done_at`, the order call rejects a partial
  list, limits, free and archived habits refused, scoping (another user's
  habit, stage or item is 404).
- Sync: stages and items pulled, deletions pulled as tombstones.
- Metric: refused without a calendar habit, value over the counted days only
  (items done before the first day and items added after the deadline do not
  count), deleted items leave both counts, sub-goal habits count for the
  parent.
- Export and account deletion include the backlog.

## Web

- **Habit detail, Plan tab** (calendar habits): pending items grouped by
  stage, add field, stage actions, drag handle with keyboard alternatives,
  done checkbox, collapsed Done group, empty state.
- **Goal detail, Plan tab**: one read-only section per calendar habit with
  its counts and a link to the habit; the plan progress metric on top.
- **Goal form** (flow 13): the "Plan progress" source in the metric editor
  once a calendar habit is linked.
- States: offline (editing disabled with the reason, R30), archived habit
  (read-only), empty backlog, long backlogs (stages collapse).
- Components from `@mikairo/ui`, proposed after this flow is approved: list
  row with checkbox and drag handle, inline text field, stage heading with a
  menu, empty state, confirm dialog and buttons.

## How it is built (19-12-2026)

- `focus/services/backlog.py` holds every change; each one takes the
  change_seq lock and then the habit's row, so two edits of one backlog never
  interleave their positions (ADR 0013).
- Positions are per stage for items and per habit for stages; the order call
  rewrites them from the list's order. Moving an item to another stage puts
  it at the end of that stage.
- Adding, deleting, marking done or undone an item refreshes the open goals
  of the habit's family that have a plan progress metric
  (`goals.services.progress.refresh_for_backlog`); moves and renames do not
  change the metric.
- The plan progress value counts items by their instants against the local
  midnights of `first_day` and the day after the deadline.
- Stages and deleted items are soft deleted, so sync pulls their deletions
  from `deleted_at`.

## Owner decisions (approved on 19-12-2026)

1. **Where it lives.** Backlog tables in the `focus` app, next to the
   sessions that consume them (flow 16), rather than a new app.
2. **Limits.** At most 30 stages and 300 live items per habit; done items
   count toward the 300 until deleted. No estimated minutes and no dates
   per item: ADR 0020 replaced the planned goal of ADR 0019 with a simple
   list.
3. **Deleting a stage** keeps its items, which move to the top without a
   stage, instead of deleting them.
4. **Deleting an item** is a soft delete: past session plans keep showing
   it, it leaves the backlog and the plan progress counts. No confirmation
   unless a past session planned it.
5. **Plan progress counts the goal's days**, like the other process metrics
   (flow 14, decision 3): only items done between the first counted day and
   the deadline, over the items pending on the first day plus those added
   until the deadline. R27 says "done items / all items"; this narrows it so
   a backlog finished before the goal cannot approve it. R27 is amended
   accordingly.
6. **Ordering** is one call that sends the whole order, so a drag never
   leaves two items with the same position, rather than one call per moved
   item.
7. **Rescheduling a failed goal** (flow 14) needs nothing more: backlogs
   belong to the habits, which move to the new goal with their pending
   items.
