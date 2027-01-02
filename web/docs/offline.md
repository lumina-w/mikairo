# Offline layer

Last updated: 29-12-2026

Client side of the sync protocol in
`api/docs/architecture/offline-sync.md` (rule R13), which is canonical.
Code: `src/shared/offline/`.

## Contents

<!-- toc -->
- [Dexie schema (version 13, `db.ts`)](#dexie-schema-version-13-dbts)
- [Writing (`outbox.ts`)](#writing-outboxts)
- [Sync engine (`sync-engine.ts`)](#sync-engine-sync-enginets)
- [Online writes](#online-writes)
- [Account switch, logout and expiry](#account-switch-logout-and-expiry)
<!-- tocstop -->

## Dexie schema (version 13, `db.ts`)

| Table | Key | Content |
|---|---|---|
| `subcategories` (the user's own), `labels`, `habits`, `habit_horizons`, `goals`, `goal_metrics`, `reminders`, `focus_presets`, `backlog_stages`, `backlog_items` | `id` | Pulled; edited online through REST |
| `habit_logs`, `focus_sessions` | `id` (client UUID) | Written on the device and pushed; also pulled |
| `metric_readings` | `id` (client UUID) | Outcome metric readings written on the device and pushed as `MetricReadingSync`; also pulled. A value for a day that has one edits that reading; the server's row for the day replaces the device's id; a refused reading is dropped and reported (flow 20, decision 4) |
| `stopwatch_runs` | `id` (client UUID) | Written on the device and pushed as `StopwatchRunSync` (the stop carries its log: `log_id`, `value`, `moment`, `note`); also pulled. A refused run is dropped with the log its stop wrote (flow 09) |
| `session_plan_items` | `id` (client UUID) | Written on the device by the session plan (`features/sessions/session-plan.ts`) and pushed; also pulled (flow 16) |
| `visions`, `objectives`, `checkpoints`, `task_stages`, `routines`, `savings_plans`, `objective_reviews` | `id` | Pulled; edited online through REST (flows 21 to 25) |
| `tasks`, `routine_marks` | `id` | Pulled; only their ticks are written on the device and pushed (flows 22 and 23) |
| `savings_movements` | `id` (client UUID) | Written on the device and pushed; also pulled (flow 24) |
| `objective_readings` | `id` (client UUID) | Values of an objective recorded in Today and pushed as `ObjectiveReadingPush`; never pulled, because Today and the objective bring the value. One per objective and day (flow 27) |
| `period_results`, `milestones`, `notifications` | `id` | Pulled, server generated |
| `outbox` | `seq` (insertion order), unique `[entity+id]` | Pending `upsert` or `delete` operations |
| `sync_rejections` | `seq` | Conflicts and rejections for the sync report |
| `sync_state` | `key` | `cursor`, `device_id`, `owner_user_id`, `last_synced_at`, `storage_persistence` (the browser's answer to `navigator.storage.persist()`), `sync_report_seen_at` (the header's "Review") |
| `query_cache` | `key` | Persisted TanStack Query cache (REST reads such as `/today`, `/week`, `/me`, `/meta/enums`) |
| `ui_state` | `key` | Device-only state: the running focus session, the id of the stopwatch run started on this device (`stopwatch:started_here`), which locks the app while it is open, the reminder occurrences this device already showed today (`alert:reminders_shown`), the days with an event of each calendar series for 60 days (`calendar:event_days`), the day whose missed reminders summary was dismissed (`alert:missed_reminders_dismissed`) and the day whose report alert it already showed (`alert:report_shown`) |

## Writing (`outbox.ts`)

- A log or session row and its outbox entry are written in one Dexie
  transaction with a client UUID and `updated_at`; the UI patches the cached
  view at once and shows the "Sin sincronizar" pill.
- Archived habits take no logs (`habit_archived`), so only active habits are
  written, through `writeQuantityLog` in `features/today/use-today.ts`.
- Repeated edits of a pending row collapse into one entry. Deleting a row the
  server never acknowledged drops it locally; otherwise a tombstone is queued.

## Sync engine (`sync-engine.ts`)

- Triggers: app open, `online`, 2 s after a write, every 5 minutes, and when
  the app becomes visible. One run at a time.
- Push: batches of up to 500 in insertion order with `Idempotency-Key` and
  the device id. Per item: `applied` and `duplicate` keep the server version;
  `conflict` keeps the server version (last write wins) and records the local
  one; `rejected` records the code. A row the server will never take is
  dropped locally: `not_found`, and `habit_archived` (a log or session of an
  archived habit). So is a log created on the device for a day that already has
  one (`day_already_logged`); a log the server already had keeps its row. The
  sync report keeps the local copy and explains the reason.
- Pull: from the stored cursor until `has_more` is false; rows with a pending
  outbox entry wait for their push; `410 sync_cursor_expired` restarts without
  a cursor. An entity this build has no table for (the API is deployed first)
  is skipped and kept in `sync_state.skipped_entities`; the first build that
  has its table pulls again from the start.
- Failures: a network failure keeps the outbox; `5xx` and `429` back off from
  5 s doubling to 10 min, 6 attempts per run; `401` pauses until sign-in.
- After a run, the aggregated views are refetched (not awaited) and the
  `kairo:data-synced` event fires.

## Online writes

Everything the table above does not mark as written on the device is edited online through REST
(habits, own subcategories, labels, reminders, `PATCH /me`), as the protocol
defines. That includes the onboarding completion (`onboarding_completed`) and
the two device alert preferences (`notify_focus_phase_end`,
`notify_reports`); their controls are disabled offline. Version 2 of the
Dexie schema came with the habit rules redesign (ADR 0020): it drops
`categories`, adds `subcategories`, `labels` and `habit_horizons`, indexes
habits by subcategory, and its upgrade clears every table except `ui_state`,
so the device starts over with a full pull. Version 3 adds `stopwatch_runs`,
version 4 adds `goals` (goals and sub-goals, flat) and `goal_metrics`,
version 5 adds `metric_readings` (flow 14), version 6 adds
`backlog_stages` and `backlog_items` (flow 15), version 7 adds
`session_plan_items` (flow 16), version 8 the vision (flow 21), version 9 its
tasks (flow 22), version 10 the routines (flow 23), version 11 the savings
(flow 24), version 12 the quarterly reviews (flow 25) and version 13
`objective_readings` (flow 27).

## Account switch, logout and expiry

- `owner_user_id` records whose data the database holds; another account
  wipes every table before the first sync.
- Logout wipes the database and the query cache after a confirmation that
  names the unsynced changes.
- Session expiry (a 401) forgets every cached query, the persisted cache and
  the cached account (`forgetSession` in `src/features/account/use-me.ts`)
  and keeps the outbox for the same account, which syncs after signing in
  again.
- The persisted cache is dropped when the app version, the generated API types
  or the API source (mocks or real API) changes (`PERSIST_BUSTER` in
  `query-persister.ts`), so a screen never reads data without its new fields, and
  kept for at most 7 days. A database this build cannot open (left by an
  older build or a mocked dev server on the same origin) is deleted and the
  page reloads once (`openLocalDatabase`).
