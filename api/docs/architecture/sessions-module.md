# Sessions module

Last updated: 20-12-2026

The pomodoro-style focus session module (`focus` app). Implements MVP item 11
and rules R15, R16 and R17 of `api/docs/product/business-rules.md`. Endpoints:
`/focus/*` in `api/openapi.yaml`.

## Contents

<!-- toc -->
- [Preconditions (R15)](#preconditions-r15)
- [Presets](#presets)
- [Lifecycle](#lifecycle)
- [Focus time (R16)](#focus-time-r16)
- [Notifications](#notifications)
- [Report contributions (R17, R29)](#report-contributions-r17-r29)
<!-- tocstop -->

## Preconditions (R15)

- An active `CalendarConnection` for the user.
- A habit with `link_type = calendar`, `calendar_link_broken = false`, unit
  `minutes`, not deleted and not archived.
- No other `in_progress` session of the user.
- Validated twice: the client disables the start action and explains why; the
  server answers `422` (`focus_calendar_not_connected`,
  `focus_habit_not_linked`, `focus_calendar_link_broken`,
  `focus_unit_not_time`, `habit_archived`) or `409 focus_session_running`.
- The start falls from 5 minutes before an included block of the habit's
  series until that block ends (flow 16); otherwise `422 focus_no_block`
  with `next_block_start`.

## Presets

`FocusPreset`: `name`, `work_minutes`, `break_minutes`, `cycles`,
`long_break_minutes` (optional, taken after the last cycle). Two global
read-only defaults (`user = null`) exist from a data migration: "25/5" (25, 5,
4 cycles) and "50/10" (50, 10, 2 cycles). Editing or deleting them answers
`403 preset_not_editable`. Custom presets are unlimited. One of them, built in
or the user's own, is the user's default (`User.default_focus_preset`, chosen
in Settings through `PATCH /me`): every session starts configured with it, and
null means the built-in 50/10. A session stores a
copy of the configuration it used (`config`), so changing a preset never
changes history.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> in_progress: POST /focus/sessions (source timer)
    in_progress --> completed: PATCH status completed
    in_progress --> interrupted: PATCH status interrupted
    in_progress --> abandoned: PATCH status abandoned
    completed --> completed: PATCH edit
    interrupted --> interrupted: PATCH edit
```

- **Start** (`source = timer`): the client sends its UUID, the habit, the
  preset or config and `started_at`. The server attaches the session to the
  block it starts in (the one the client names in `event_instance`, or the
  startable block it finds); `suggested_event_instance` is always null.
  `GET /focus/current-block?habit=` answers the same question before
  starting.
- **Pause, resume, skip break** happen on the client only: it keeps the pause
  history in Dexie and derives the timer from timestamps, never from an
  interval counter, so a backgrounded tab, a locked phone or an offline device
  show the right time when they resume.
- **Close**: `PATCH` with `status` `completed` (planned cycles done) or
  `interrupted` (stopped early), `ended_at`, `focused_seconds` and
  `cycles_completed`. Both statuses keep their focused seconds.
- **Leave without saving**: `PATCH` with `status` `abandoned` and `ended_at`.
  The session keeps no time and no longer changes, totals, reports and the
  session list skip it, and after its first minute it costs
  `FOCUS_LEAVE_COINS` (R16, R18).
- **Manual sessions no longer exist** (flow 16): `source = manual` is
  refused with `validation_error` (field code `manual_removed`). Older manual
  rows keep counting.
- Offline, every step is an outbox operation of `/sync/push` with the full
  session state.

## Focus time (R16)

- The client computes `focused_seconds` = work intervals actually elapsed,
  minus pauses; breaks never count and skipping a break adds nothing.
- The server accepts it when `0 <= focused_seconds <= ended_at - started_at`
  and the session lasts at most 24 hours; otherwise
  `focus_seconds_exceed_duration` or `validation_error`. Time after the block's
  end is refused on `PATCH` and dropped on `/sync/push`.
- The time of a calendar habit (always measured in minutes) is the sum of
  its sessions (timed, plus older manual rows); `HabitLog`s are refused on such a habit
  (`habit_tracked_by_sessions`).
- A session crossing local midnight counts on each local date in proportion
  to the wall-clock overlap of `[started_at, ended_at]` with that date, the
  rounding remainder going to the last date.

Example: habit "Deep work", minimum 2 h, target 4 h. Two sessions of 75
focused minutes give 2.5 h: `met_minimum`, not `met_target`.

## Notifications

- End of work and end of break: local notification with sound and vibration
  (Notifications API and Vibration API when available), scheduled by the
  client from the computed instants, when the user keeps
  `User.notify_focus_phase_end` on (default; a synced preference, `PATCH /me`).
- iOS limitations, stated in the app and the landing FAQ: notifications need
  the PWA installed (iOS 16.4+) and background timers are not guaranteed;
  reopening the app catches up from the timestamps, so no focus time is lost.
- Server push is Phase 2 and is only listed in `ROADMAP.md`.

## Report contributions (R17, R29)

- Per calendar habit and per group: scheduled minutes (non-cancelled,
  non-all-day instances of the habit's series) against focused minutes, the
  past manual sessions included (`/reports*`, flow 17).
- Session plans: sessions, items planned, done and moved, and backlog items
  done in the period (R27).
