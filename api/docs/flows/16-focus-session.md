# Flow 16. Focus session

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended). API built on 19-12-2026; the web screens are
built on `@mikairo/ui` by 24-12-2026 (`web/src/features/sessions/`; no manual log sheet).

A focus session is the only way a calendar habit gets time. The user starts
it during a block of the habit's calendar series, picks the backlog items
the session will work on (its plan), ticks them while the timer runs and
closes it; the time counts toward the habit and the plan is kept as a
reference. Rules: R15, R16, R17, R27 and R30 of
`api/docs/product/business-rules.md`, ADR 0019 section 7 and ADR 0020 sections
8 and 12, the `FocusSession` and `SessionPlanItem` entities of
`api/docs/data-model/redesign.md` and the Sessions item of
`api/docs/product/navigation.md`. The backlog itself is flow 15.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Operations](#operations)
  - [Validation and errors](#validation-and-errors)
  - [Moved items (decision 4)](#moved-items-decision-4)
  - [Session caches](#session-caches)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
<!-- tocstop -->

## Journey

1. **Open.** Sidebar **Sessions** (`/sessions`), or "Start" on a calendar
   block or a calendar habit in Today, which opens the same steps in a dialog
   over Today (owner, 30-12-2026). The screen has two tabs, kept in the
   address (owner, 01-01-2027). **Sessions** shows **This week**, the sessions
   done of the scheduled ones, the focused time of the planned one and the
   blocks that ended without a session, with the same time by habit and by day;
   **Today**, every block of the day, the live one first, as done, in progress,
   pending or without a session, with its focused minutes against the planned
   ones; and **Upcoming**, the next block of each habit. Every block always has
   its "Start session" button: outside its time, or when it overlaps an earlier
   block, it is disabled and says why. **History** holds the sessions of the
   days before, ten a page with a filter by status, from the copy of the
   device. A block, a chart and a session open in a dialog with a link to its
   page. A habit that fails a
   precondition of R15 shows the reason and how to fix it.
2. **Prepare.** Starting from a block opens the session setup: the timer preset
   (25/5, 50/10 or the user's own) and the plan. The preset is already the
   user's default one, chosen in Settings › Focus (50/10 until then), and can be
   changed for this session. The plan starts with the
   items left pending by the previous session of that habit, first and
   marked **moved** (decision 4). The user adds items from the habit's
   pending backlog, removes them or reorders them. An empty plan is valid.
3. **Start.** The session starts at most 5 minutes before the block and
   only while the block is current (decision 2); it is attached to that
   block. Starting works offline (decision 6).
4. **Run.** The timer counts from the start, with the preset's work and
   break cycles and pauses, computed from timestamps (R16). The plan shows
   under the timer: ticking an item marks it done in the session and in the
   backlog; unticking undoes both. Items can still be added from the
   backlog, and online a new item can be written: it goes to the backlog and
   to this plan (R27). A progress line shows items done over items planned.
5. **Block end.** Counting stops when the block ends (decision 3). The user
   is told 5 minutes before, also by a notice of the device when the app is hidden
   and the focus alerts are on, once per end of the block; to work longer they extend the event in
   Google Calendar and sync, also from that notice. The running session
   follows the new end of its block. At the end the session closes as
   `completed`. With the app hidden, the device shows a notice when the
   session ends, if the account keeps the focus alerts on.
6. **Close early.** While it runs, the session takes the whole app, on any
   screen and after a reload (owner, 01-01-2027); X, Escape, back and log out ask
   first. "Finish and save" closes it as `interrupted` (or `completed` when
   the cycles ended); both keep their focused time (R16). Leaving without
   saving closes it as `abandoned`: no time, and 2 coins after the first
   minute (decision 8).
7. **Summary.** Focused time, cycles, plan progress (done over planned, or
   "no plan"), the items left pending (they move to the next session) and an
   optional note. The habit's period updates with the new time.
8. **History.** The sessions of today in their block and those of the days
   before in the History tab of Sessions; the habit's past session
   plans in its Plan tab (flow 15); the goal's Plan tab counts done and moved
   items.

Plan progress never changes the habit's state, percentage, coins or streaks:
time is the only condition (R16, R27).

## What exists and what changes

| Today | After this flow |
|---|---|
| A session starts at any time for a calendar habit | Only from 5 minutes before a block of its series until the block ends; attached to that block (`focus_no_block` otherwise) |
| Focused time is checked against the session's own duration | Also capped at the block's end |
| Manual sessions (`source = manual`) record time by hand | Removed, as ADR 0019 section 7 and the redesign decided; past manual sessions keep counting (decision 1) |
| `GET /focus/current-block` answers the block in progress | Answers the startable block: in progress, or starting within 5 minutes |
| Sessions have no plan | `SessionPlanItem` rows per session, pushed and pulled by sync; the session caches `planned_items`, `done_items` and `plan_progress_pct` |
| The web Sessions screen has a manual log sheet and no plan | Rebuilt with the plan, once its `@mikairo/ui` components exist |

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Purpose |
|---|---|
| `GET /focus/current-block?habit=` | The startable block of a calendar habit: in progress or starting within 5 minutes, else `null` |
| `POST /focus/sessions` | Start a session (timer only); the server attaches the startable block |
| `PATCH /focus/sessions/{id}` | Close (`completed` or `interrupted`, `ended_at`, `focused_seconds`, `cycles_completed`), leave without saving (`abandoned`, `ended_at`) or edit the note |
| `DELETE /focus/sessions/{id}` | Tombstone; its plan rows go with it, the backlog keeps its done items. Deleting an open session is leaving it (R18); a closed one is free |
| `GET /focus/sessions/{id}/plan` | The session's plan rows, in order |
| `POST /sync/push` | Sessions as today, plus `session_plan_item` upserts and deletes (pick, reorder, tick, remove), offline (decision 6) |
| `GET /sync/pull` | `session_plan_item` rows and their tombstones |
| `POST /habits/{id}/backlog/items` | Flow 15, plus an optional `session`: the new item also joins that running session's plan (online only) |

A plan row: `id` (from the client), `session`, `item`, `sort_order`,
`moved`, `done`, `updated_at`. Ticking (`done` true) sets the backlog item's
`done_at` when it was empty; unticking clears it when this session set it.
Each change refreshes the session's caches and, through flow 15, the goals'
plan progress metrics.

### Validation and errors

| Case | Answer |
|---|---|
| No block in progress or starting within 5 minutes at `started_at` | `422 focus_no_block` (new), with the next block's start when there is one |
| The block shares time with an earlier block of another active habit | `422 focus_block_overlaps`, with the title of the other block; the client disables the start and says why |
| The other preconditions of R15 | `422` `focus_calendar_not_connected`, `focus_habit_not_linked`, `focus_calendar_link_broken`, `focus_unit_not_time`, `habit_archived` (unchanged) |
| Another running session | `409 focus_session_running` (unchanged) |
| `focused_seconds` beyond `ended_at - started_at` or beyond the block's end | `422 focus_seconds_exceed_duration`; a pushed session beyond the block's end is kept, with the time until that end |
| `abandoned` on a closed session, or any change of an abandoned one | `400 validation_error` on `status` (`closed`); `abandoned` again changes and charges nothing |
| `source` sent | Ignored while web clients update, then removed from the contract (decision 1) |
| A plan item of another habit, a deleted or done backlog item, or a repeated item in one plan | Push item `rejected` with `validation_error` on `item` |
| More than 20 items in one plan (decision 5) | Push item `rejected` with `plan_limit_reached` (new) |
| A plan change on a deleted session, or on a closed session other than `done` | Push item `rejected` (`not_found`; `validation_error` on the field) |
| Another user's session or plan row | `404 not_found` |

### Moved items (decision 4)

- When a session closes, its plan rows not done are the **pending** items of
  that habit's next session, as long as the backlog item is still live and
  not done.
- The client builds the next plan from the previous session it has locally
  (pulled), creating the moved rows with its own ids and `moved = true`;
  the server checks only that they are valid rows. A row the user removes
  goes back to the backlog, nothing else.

### Session caches

`planned_items` and `done_items` count the live rows of the session;
`plan_progress_pct = done_items / planned_items`, two decimals, `null` with no
rows. Pulled with the session and read by reports (flow 17).

### Tests

- Start: refused before the 5-minute window and after the block ends
  (`focus_no_block`), accepted in the window and attached to the block;
  focused time beyond the block's end refused; a manual body is refused; past
  manual sessions still count in the habit's time.
- Leaving: direct and pushed, one charge on a replay, the cap at zero, the free
  minute, the archived habit, ticked items kept, no time in any total or list.
- Plan: pick, reorder, tick and untick through push (backlog `done_at` set
  and cleared only by its own session), duplicates and foreign items
  rejected, limit, caches and their `null`, deleting a session drops its
  rows and keeps the backlog.
- Moved: rows built from the previous session accepted; an item done or
  deleted since is rejected.
- Offline replay: a session and its plan pushed together in one batch, in
  order, idempotent by id.
- Sync pull of plan rows and tombstones; export includes plan rows; another
  user's session and rows are 404.

## Web

- **Sessions** (`/sessions`, History at `?view=past`): the blocks from
  `GET /calendar/events` (today every minute, the week and the next 60 days
  every 15); the last answer stays on the device, so the blocks show offline.
  The week (`session-week.ts`) follows the week start of the account and is
  left out, with the reason, offline or when the calendar cannot be read.
- **Block of a running session** (`useFollowBlock`): takes the block's new end
  when the event changes, and the block itself when it started offline without
  one; the calendar is read once more before closing at the end.
- **Session setup:** preset picker and the plan editor (moved items first,
  backlog picker, reorder, remove).
- **Running session:** the timer with cycles and pause, the plan with
  checkboxes, add from the backlog, "new item" (online only), plan progress,
  the block-end warning, "Finish and save" and "Leave without saving".
- **Summary:** time, cycles, plan progress, pending items, note.
- **Dialog of the shell** (`app/layout/shell-session.tsx`, `SessionDialog`): prepare, focus and summary as steps
  of one StepDialog, with a first step that asks for the habit when a block has
  several. It draws the same parts as the setup and summary screens
  (`useSessionSetup`, `useSessionSummary`) and links to them. While the session
  runs it locks the app (`web/docs/frontend-architecture.md`, "Focus lock"):
  there is no mini timer, and `/sessions/active` leads to `/sessions`. The
  summary stays, unlocked, until the person closes it; a session left without
  saving has none.
- The time of a session that ends reaches the cached Today at once, also
  offline (`session-in-today.ts`); the server's answer replaces it.
- **Habit Plan tab** (flow 15): past session plans; **goal Plan tab**: done
  and moved counts.
- States: offline (new items disabled with the reason, R30), no startable
  block, precondition failed, empty plan, block ended while the app was
  closed (the session is closed at the block's end on the next open).
- The manual log sheet and its route `/sessions/manual` are removed.
- Components from `@mikairo/ui`, proposed after this flow is approved: timer
  ring with cycle steps, preset picker, plan list row with checkbox, moved
  badge and drag handle, backlog picker sheet, progress line, block banner,
  summary card.

## How it is built (19-12-2026)

- `focus/services/sessions.py` attaches the startable block
  (`integrations.selectors.calendar.startable_block`) to a new session, from
  `POST /focus/sessions` or a pushed one, and caps `focused_seconds` at that
  block's end on every close: `PATCH` refuses more, a push keeps the session
  with the time until the end, since the device may not know it. `source` is optional and ignored; `manual` is
  refused, and the column stays for past manual sessions.
- `focus/services/plans.py` applies pushed `session_plan_item` rows. "After
  the session ended" means a row whose `updated_at` is later than the
  session's `ended_at`, so rows written while the session ran are accepted
  even when the client pushes the closed session first.
- `BacklogItem.done_session` records which session ticked an item: only that
  session unticks it, and marking it from the backlog clears it. Removing a
  done row unticks it too.
- Session caches are saved without touching the session's `updated_at`, so
  they never win a sync conflict against the device.
- A deleted session tombstones its rows (`is_deleted`), pulled as deletes.
- The web keeps a pending outbox entry's position when it collapses edits,
  so a session always reaches the server before its plan rows.

## Owner decisions (approved on 19-12-2026)

1. **Manual sessions go away**, as ADR 0019 section 7 and the redesign
   already say: no new manual sessions and `source` leaves the contract
   once the web stops sending it. Past manual sessions (test accounts) keep
   counting; the reports' `manual_minutes` keeps reading them until flow 17
   redesigns the reports. R16 and R17 are amended.
2. **The block window.** A session starts from 5 minutes before a block of
   its series until the block ends, and is attached to it. Without a
   startable block the start is refused (`focus_no_block`).
3. **Counting stops at the block's end.** The minutes before the block
   (up to 5) count; the time after the end does not. If the app was closed
   when the block ended, the next open closes the session at the block's
   end with the time counted until then.
4. **Moved items are built by the client** from the previous session it
   holds, so starting works offline; the server only validates them.
   Pending items follow the habit's next session, not the next block of the
   day.
5. **At most 20 items per session plan.** A plan is what one block can hold;
   a longer list belongs in the backlog.
6. **Offline:** starting, closing, picking, reordering and ticking plan
   items work offline through the outbox; writing a new backlog item needs
   the network (R30). A session pushed later is checked against the block
   at its `started_at`. If the block was moved or deleted meanwhile, the
   session is kept when it started before the server learned of it (R14);
   otherwise the push is rejected with `focus_no_block` and the client shows
   it in the sync problems list with its time, so the user can see what was
   lost.
7. **Unticking** clears the backlog item's `done_at` only when this session
   set it; an item marked done from the backlog stays done.
8. **Leaving without saving costs coins** (01-01-2027): the session closes as
   `abandoned` at the device's `ended_at`, with no focused time, and deducts 2
   coins (`FOCUS_LEAVE_COINS`), never below zero, once per session. Free in the
   first 60 seconds by wall clock, pauses included, and when the habit is
   archived. It counts in no total, report, streak or history; its plan rows
   stay, so ticked items stay done and pending ones move on as from any other
   session. Saving, also early, costs nothing.
