# Offline sync protocol

Last updated: 29-12-2026

How the PWA and the API keep the user's data consistent across devices with
intermittent connectivity. Implements rule R13 of
`api/docs/product/business-rules.md`. Endpoint shapes: `api/openapi.yaml`
(`pushSync`, `pullSync`).

## Contents

<!-- toc -->
- [Principles](#principles)
- [What syncs how](#what-syncs-how)
- [Endpoints](#endpoints)
- [Push algorithm (server)](#push-algorithm-server)
- [Pull and reconciliation (client)](#pull-and-reconciliation-client)
- [Triggers](#triggers)
- [Edge cases](#edge-cases)
- [Security](#security)
<!-- tocstop -->

## Principles

1. **Logs and sessions are always writable on the device.** Check-ins and
   focus sessions go to IndexedDB first, render immediately and are queued in
   the outbox.
2. **Idempotent by construction.** A log or session is created with an `id`
   generated on the device (UUID v4). The server upserts by `(user, id)`.
3. **Last-write-wins by `updated_at`.** The newest `updated_at` is kept; on
   equal values the server copy stays. Nothing is lost silently: the losing
   version comes back as `conflict` with the server version.
4. **Ordered replay.** The outbox is replayed in insertion order.
5. **Cursor-based pull.** The client asks for every change since its cursor;
   rows come ordered by `change_seq`, a monotonic sequence the server sets on
   every insert, update and soft delete. Writers of pulled rows are
   serialized so sequence values commit in order, and a pull never returns
   or passes a value above the committed watermark
   (`api/docs/adr/0013-serialized-change-seq-for-sync-pull.md`).

## What syncs how

| Entity | Written offline (push) | Pulled | Notes |
|---|---|---|---|
| `HabitLog` | yes | yes | Client id, `local_date`, `value`, `extra_value`, `moment`, `source` |
| `FocusSession` | yes | yes | Client id; full state (start, close, leave with `abandoned` and `ended_at`, edit, delete); leaving costs coins by `ended_at` (R18) |
| `MetricReading` (outcome metrics) | yes | yes | Client id; one per metric and day: a new id for a day that already has a reading replaces its value when newer and answers that row, whose id the device takes; `metric` and `local_date` never change; the starting reading is read-only (`reading_is_start`); a deleted reading stays deleted (flow 20) |
| `Task`, `RoutineMark` | only the tick | yes | A task or a routine item done or undone; the rest is edited online (flows 22 and 23) |
| `SavingsMovement` | yes | yes | Client id; a contribution or a withdrawal of a savings plan (flow 24) |
| `ObjectiveReading` | yes | no | Client id; the value of an objective recorded in Today, one per day. Today and the objective bring the value back (flow 27) |
| `StopwatchRun` | yes | yes | Client id; full state (start, pause, resume, stop with `confirmed_minutes` and `log_id`, discard); a pushed delete discards; a discard costs coins by its `updated_at` (R18); one open run per user (`stopwatch_already_running`) |
| Own `Subcategory`, `Label`, `Habit`, `HabitHorizon`, `Reminder`, `FocusPreset` | no, edited online through REST | yes | The UI says when an edit needs the connection; the factory tree is read through `GET /life-areas/tree` |
| `Goal`, `GoalMetric`, `BacklogStage`, `BacklogItem` | no, edited online through REST | yes | Flows 13 to 15 |
| `SessionPlanItem` | yes | yes | Client id; the plan of a session (flow 16) |
| `Vision`, `Objective`, `Checkpoint`, `ObjectiveReview`, `TaskStage`, `Routine`, `SavingsPlan` | no, edited online through REST | yes | R30; the images are read through their own endpoint, never pulled (flows 21 to 25) |
| `PeriodResult`, `Milestone`, `Notification` | no | yes | Server-generated |
| `CalendarEventInstance`, `Report`, wallet | no | no | Read through their REST endpoints and cached by the client |
| Streak freeze purchase and application | no | no | Online only |

## Endpoints

- `POST /api/v1/sync/push` with `Idempotency-Key`: body
  `{ "device_id", "operations": [ { "entity": "habit_log" | "focus_session" | "stopwatch_run" | "session_plan_item" | "metric_reading" | "task" | "routine_mark" | "savings_movement" | "objective_reading", "op": "upsert" | "delete", "data": {...} } ] }`,
  at most `SYNC_MAX_OPERATIONS` (500). For `upsert`, `data` is the full
  resource with `id` and `updated_at`; for `delete`, `{ "id", "updated_at" }`.
  Response `{ "results": [ { "index", "entity", "id", "status", "code", "errors", "clock_skew", "server_version" } ], "cursor" }`.
- `GET /api/v1/sync/pull?cursor=<opaque>&limit=<n>`: response
  `{ "changes": [ { "entity", "id", "op": "upsert" | "delete", "change_seq", "data" } ], "next_cursor", "has_more" }`.
  Without a cursor it returns a full snapshot (live rows only). Deletions are
  tombstones kept `TOMBSTONE_RETENTION_DAYS` (90): soft deletes on the row
  itself, hard deletes as `SyncTombstone` rows (`api/docs/data-model/erd.md`). The
  cursor is opaque and carries the last `change_seq` and its issue time; a
  cursor stops at the committed watermark (ADR 0013), so a slow transaction
  that commits later is never skipped. A cursor issued more than
  `TOMBSTONE_RETENTION_DAYS` ago answers
  `410 sync_cursor_expired` and the client starts over without a cursor. A
  cursor that cannot be read answers `400 invalid_cursor`.

## Push algorithm (server)

Each operation runs in its own transaction; the batch never fails as a whole
for item errors.

```mermaid
flowchart TD
    A[operation] --> B{updated_at > now + 24h?}
    B -- yes --> C[use server time, clock_skew = true]
    B -- no --> D{row with this id?}
    C --> D
    D -- belongs to another user --> R1[rejected: not_found]
    D -- no --> E[validate with the same service as REST] --> F{valid?}
    F -- yes --> G[insert, change_seq, re-evaluate closed periods] --> H[applied]
    F -- no --> I[rejected: code + errors]
    D -- yes --> J{compare updated_at}
    J -- equal --> K[duplicate]
    J -- older --> N[conflict + server_version]
    J -- newer --> L[validate] --> M{valid?}
    M -- yes --> O[update, change_seq, re-evaluate] --> H
    M -- no --> I
```

- Deletes set the tombstone (`is_deleted`) and follow the same comparison: a
  delete older than a later edit is a `conflict`.
- Validation is the same service the REST endpoints use, so the same codes
  come back (`day_already_logged`, `habit_tracked_by_sessions`,
  `focus_seconds_exceed_duration`, the R15 preconditions, `habit_archived`
  for a new log or session of an archived habit, `not_found` for a
  soft-deleted habit).
- An item that touches a closed period triggers its re-evaluation (R5): the
  new `PeriodResult`, streak and milestones arrive in the next pull.

## Pull and reconciliation (client)

1. After a push, pull from the stored cursor until `has_more` is false.
2. Write each change into Dexie when it is newer than the local row or the
   local row has no pending outbox entry; a row with a pending entry waits
   for its push.
3. Store `next_cursor`.
4. Replace local period estimates with the pulled `PeriodResult`s.
5. Emit a `data-synced` event so screens refresh.

## Triggers

- App open, the `online` event, after a local write (debounced 2 s while
  online), every 5 minutes while open, before showing a report.
- A network failure stops the run and keeps the outbox; `5xx` and `429` back
  off exponentially (5 s doubling to 10 min, 6 attempts per run).

## Edge cases

| Case | Behavior |
|---|---|
| Same check-in sent twice (timeout, retry) | Same id: `duplicate`, one row |
| Same habit logged on two offline devices | Two ids, both kept and summed (R3), unless the habit takes one log per day (`repeatable = false`): the later one is `rejected` with `day_already_logged` |
| Same log edited on two devices | Newest `updated_at` wins; the other is a `conflict` shown in the sync report |
| Device clock far ahead | Server time used, `clock_skew = true`; the client corrects its copy |
| Habit soft-deleted, then logs pushed for it | `rejected` with `not_found`; the client drops them and says so |
| Habit archived, then new logs or sessions pushed for it | `rejected` with `habit_archived`; the client drops them and says so |
| Session done offline on a block deleted or moved before it arrives | `applied` without its block when it started before the server learned of the change (R14); otherwise `rejected` with `focus_no_block` |
| Session crossing midnight | One session; its seconds are attributed to each local date by overlap (R16) |
| Account switch on the device | IndexedDB wiped after confirming when unsynced changes exist |
| Cursor older than tombstone retention | `410 sync_cursor_expired`, full pull without cursor |

## Security

- `device_id` is an opaque random identifier per installation, for
  diagnostics only; no personal data.
- The server never trusts `user` from the payload; the session decides. An id
  owned by another user answers `not_found` and never reveals ownership.
- Payload size and operation count are capped; the client splits large
  outboxes.
- Threats and mitigations: `api/docs/security/threat-model.md` (offline sync).
