# Flow 20. Installable and offline app

Status: approved by the owner on 19-12-2026 (decisions 1 to 7 as
recommended); API built on 19-12-2026. The web parts (install offer, iOS
sheet, sync indicator) are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/pwa/`, `src/app/layout/`); what is
still open is in `ROADMAP.md`.

How the user installs the app, keeps it up to date and uses it with no
connection: what is readable and writable offline, how pending changes and
conflicts are shown, and what happens to local data on sign-out, account
switch and session expiry. Rules: R13 of `api/docs/product/business-rules.md`,
item 4 of `api/docs/product/mvp-scope.md`, ADR 0003 and ADR 0013, the protocol
in `api/docs/architecture/offline-sync.md` and, on the web side,
`web/docs/pwa.md` and `web/docs/offline.md`.

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [Install](#install)
- [Updates](#updates)
- [Offline reading](#offline-reading)
- [Offline writing](#offline-writing)
- [Sync status and report](#sync-status-and-report)
- [Local data](#local-data)
- [API](#api)
  - [Operations](#operations)
  - [Pushed metric readings](#pushed-metric-readings)
  - [Tests](#tests)
- [Web](#web)
- [How it is built (19-12-2026)](#how-it-is-built-19-12-2026)
- [Owner decisions (approved on 19-12-2026)](#owner-decisions-approved-on-19-12-2026)
- [Owner decisions (23-12-2026)](#owner-decisions-23-12-2026)
<!-- tocstop -->

## Journey

1. **Install.** After the first day logged, Today offers to install the app
   once; Settings › App always has the option. On Chromium the browser's
   prompt opens; on iOS a sheet shows the Share › Add to Home Screen steps
   (decision 1). The installed app opens on Today, with shortcuts to Today,
   a focus session and the stopwatch (decision 2).
2. **Use it offline.** With no connection the app opens from its shell and
   the local database. Every main screen reads its last data; logs, focus
   sessions, the stopwatch, session plan ticks and outcome metric readings
   are written on the device and queued (decision 4). Screens that need the
   network say so on the control, not with a page error.
3. **Reconnect.** The outbox is pushed in order, then the changes are
   pulled; the header indicator goes from "N pending" to synced (decision 6).
   A conflict or a rejected change appears in Settings › Sync with its
   reason.
4. **Update.** A new version waits for the user's "Update"; it is never
   applied during a focus session.
5. **Leave.** Signing out wipes the device after naming the unsynced
   changes; another account wipes before its first sync; an expired session
   keeps the outbox for the same account.

## What exists and what changes

| Today | After this flow |
|---|---|
| Install from Settings only; iOS path detected but not explained | A one-time offer on Today after the first logged day, plus Settings › App; an iOS steps sheet (decision 1) |
| Manifest with Spanish text written in `vite.config.ts`, `orientation: portrait`, shortcuts to Today and `/sessions` | Manifest text from the translations of the default language, no orientation lock, shortcuts Today, Focus session and Stopwatch (decision 2) |
| `navigator.storage.persist()` is documented in `web/docs/pwa.md` but never called | Requested after the first sign-in; a denial shows a notice in Settings › Sync (decision 3) |
| Metric readings are online only | Pushed offline like logs: entity `metric_reading` (decision 4) |
| Marking a notice read or a milestone seen fails offline | Stored on the device and sent on reconnect (decision 5) |
| The sync report lives in Settings › Sync; no global status | A header indicator: offline, pending count, syncing, attention needed (decision 6) |
| No automated installability check (the Lighthouse PWA category is gone since Lighthouse 12) | An end-to-end test: manifest, service worker, offline cold start on Today with local data (decision 7) |

## Install

- The offer appears on Today once, after the first day with a log, when the
  app is not installed (`display-mode: standalone` false) and the browser
  can install it (`beforeinstallprompt`) or the device is iOS. "Not now"
  hides it for 30 days on that device (`ui_state`), "Install" opens the
  prompt or the iOS sheet.
- Settings › App keeps the "Install" row while the app is not installed and
  shows "Installed" otherwise.
- The iOS sheet explains the steps and the iOS limits already listed in
  `web/docs/pwa.md`: notifications only in the installed app, separate
  storage from Safari (the installed app starts with a full pull).
- Nothing is offered before sign-in or during the onboarding.

## Updates

- Unchanged: `registerType: prompt`, the update banner, and no update while
  a focus session runs. A running stopwatch is safe to reload (it is
  computed from timestamps, R28), so it does not block the update.
- After an update the app runs a sync at once.

## Offline reading

| Screen | Offline source |
|---|---|
| Today, Calendar (compliance), Habits, Archive, habit detail | Dexie (habits, horizons, logs, period results, labels, subcategories) |
| Goals and goal detail | Dexie (goals, goal metrics, metric readings) |
| Focus session, session plan, backlog | Dexie (sessions, plan items, backlog stages and items, presets) |
| Stopwatch | Dexie (`stopwatch_runs`) |
| Calendar blocks | Persisted query cache of the last read |
| Reports | Persisted query cache of the reports already opened (flow 17); the live preview is online only |
| Shop and wallet | Persisted query cache (flow 19); purchases online only |
| Notices and milestones | Dexie (`notifications`, `milestones`) |
| Settings | Persisted `/me`; edits online only |

A screen whose data was never loaded on this device says so ("Connect once
to load this screen") instead of an empty state.

## Offline writing

| Write | Offline |
|---|---|
| Habit logs, relapses | Yes (outbox, R13) |
| Focus sessions and their plan ticks | Yes (outbox, flow 16) |
| Stopwatch start, pause, resume, stop, discard | Yes (outbox, flow 09) |
| Outcome metric readings (add, edit, delete) | Yes, new (decision 4) |
| Notice read, milestone seen | Stored and sent on reconnect (decision 5) |
| Habits, goals, labels, subcategories, backlog edits, reminders, presets, profile, purchases, freezes, repurchases, calendar | Online only; the control is disabled offline with "Needs a connection" |

## Sync status and report

- The header shows one indicator: nothing when synced, "Offline" with the
  pending count when there is no connection, a spinner while a run is in
  progress, and "Review" when the sync report has an unread entry. It opens
  Settings › Sync.
- Settings › Sync lists the pending changes by kind, the last successful
  sync time, a "Sync now" button and the sync report (conflicts and
  rejected changes with their reason, which the user can dismiss).

## Local data

- Persistent storage is requested once, right after the first sign-in on the
  device; a denial shows "This browser may clear your unsynced changes" in
  Settings › Sync.
- Unchanged: sign-out wipes everything after naming the unsynced changes;
  another account wipes before its first sync; an expired session keeps the
  outbox and syncs after signing in again with the same account.
- A device offline longer than `TOMBSTONE_RETENTION_DAYS` (90) still pushes
  its outbox; the pull answers `410 sync_cursor_expired` and the device
  starts over with a full pull, as today.

## API

Contract first: `api/openapi.yaml` and `api/docs/reference/endpoints.md`.

### Operations

| Operation | Change |
|---|---|
| `POST /sync/push` | New entity `metric_reading` (`upsert` and `delete`) |
| `GET /sync/pull` | Unchanged (`metric_reading` is already pulled) |
| `POST /goal-metrics/{id}/readings`, `DELETE /metric-readings/{id}` | Unchanged; same service as the push |
| `POST /notifications/{id}/read`, `POST /milestones/{id}/seen` | Unchanged; the client sends them on reconnect (decision 5) |

### Pushed metric readings

- `data`: `id` (client UUID), `metric`, `local_date`, `value`, `note`,
  `updated_at`. Validation is `record_reading`'s: an outcome metric of an
  open goal, a day from the goal's first day to its deadline and up to
  today, percentages up to 100.
- One reading per metric and day stays the rule. A pushed reading for a day
  that already has one with another id replaces its value when its
  `updated_at` is newer and comes back `applied` with the server row as
  `server_version` (the client swaps its id); an older one comes back
  `conflict`.
- The starting reading (`is_start`) cannot be changed or deleted
  (`reading_is_start`); a closed goal answers `goal_not_open`; a process
  metric answers `metric_not_outcome`. All are `rejected` and the client
  drops the row and reports it.
- A pushed reading refreshes the goal's progress, as the REST call does.

### Tests

- Push of a new reading, an edit, a delete, a replay (`duplicate`), an older
  edit (`conflict`), a second id for the same day (replace and swap), and
  each rejection code.
- Pull returns the reading with its new `change_seq`, and the goal's
  progress moves.

## Web

- **Install offer** on Today and the iOS steps sheet (decision 1).
- **Manifest** text from the translations, shortcuts and no orientation
  lock (decision 2).
- **Persistent storage** request and notice (decision 3).
- **Outbox** writes for metric readings; the `metric_readings` table and
  the outbox already exist, so the Dexie schema does not change (decision 4).
- **Pending marks** for read notices and seen milestones (decision 5).
- **Sync indicator** in the header (decision 6).
- **End-to-end test** of installability and the offline cold start
  (decision 7).
- Components from `@mikairo/ui`, proposed after this flow is approved:
  install offer card, iOS install steps sheet, sync status indicator,
  pending changes list, "Needs a connection" hint on a disabled control.

## How it is built (19-12-2026)

- `POST /sync/push` takes `metric_reading` (`MetricReadingSync`: `id`,
  `metric`, `local_date`, `value`, `note`, `updated_at`), and its result's
  `server_version` can be a `MetricReading`.
- `goals.services.readings.push_reading` shares the validation and the write
  of `record_reading`, takes the goal lock after `lock_change_seq` (ADR 0013)
  and refreshes the goal's progress. A pushed reading whose id has a
  `metric_reading` sync tombstone answers `not_found`, so a deleted reading
  is never recreated by a late device.
- `MetricReading.updated_at` is no longer `auto_now` (migration `goals`
  0003): REST writes set server time, pushes the device's clamped instant.
- No new error code and no new translation: the rejections reuse
  `metric_not_outcome`, `goal_not_open`, `reading_is_start`, `not_found` and
  `validation_error` (`immutable` on `metric` or `local_date`).
- The web regenerates its types; the outbox writes for readings come with
  the goal screens, and the other web decisions (install offer, manifest,
  persistent storage, pending marks, sync indicator, installability test)
  are web-only work.

## Owner decisions (approved on 19-12-2026)

1. **Install offer:** once on Today after the first logged day, "Not now"
   hides it 30 days on that device, always available in Settings › App; an
   iOS sheet with the steps and the iOS limits. Never before sign-in or
   during the onboarding.
2. **Manifest:** name from `APP_NAME`, description and shortcut names from
   the default language's translations (Spanish), shortcuts Today, Focus
   session and Stopwatch, no orientation lock so tablets and desktop can
   use landscape.
3. **Persistent storage:** request it once after the first sign-in; when
   the browser denies it, warn in Settings › Sync that unsynced changes may
   be cleared.
4. **Outcome metric readings offline:** pushed like logs (entity
   `metric_reading`), one per metric and day, the newest `updated_at` wins.
   It amends item 4 of the MVP scope ("goals are edited online") only for
   readings: goals and metrics themselves stay online.
5. **Read and seen marks offline:** stored on the device and sent when the
   connection returns, with no API change; the notice shows as read at once.
6. **Sync indicator in the header:** offline with the pending count,
   syncing, and "Review" when the sync report has something new; it opens
   Settings › Sync, which gains "Sync now", the last sync time and the
   pending list.
7. **Installability check in CI:** an end-to-end test in
   `web / end-to-end and accessibility` that checks the manifest, the
   registered service worker and an offline cold start of Today with local
   data, instead of the Lighthouse PWA audit that no longer exists.

## Owner decisions (23-12-2026)

How the web build reads three points of the decisions above, approved by the
owner on 23-12-2026:

1. **First logged day:** the install offer appears once the device holds at
   least one habit log.
2. **iOS sheet:** closing the sheet with the install steps counts as "Not
   now" and hides the offer for 30 days on that device.
3. **Header indicator:** it opens Settings › Sync (decision 6), not a sheet
   of its own.
