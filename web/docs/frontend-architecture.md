# Frontend architecture

Last updated: 29-12-2026

`web` is an offline-first PWA built with React, Vite, TypeScript,
Tailwind, vite-plugin-pwa, Dexie.js (IndexedDB) and react-i18next.
This document describes routes, state, the offline layer, the service worker
and the caching strategy. No visual design is specified here. Screens and
application containers compose `@mikairo/ui` components only, without native
HTML elements or inline styling; the frontend lint configuration enforces this
boundary.

## Contents

<!-- toc -->
- [Routes](#routes)
- [Pages and dialogs](#pages-and-dialogs)
- [Focus lock](#focus-lock)
- [History](#history)
- [State management](#state-management)
- [Offline layer and outbox](#offline-layer-and-outbox)
- [Service worker and caching](#service-worker-and-caching)
- [Security on the client](#security-on-the-client)
- [Internationalization](#internationalization)
- [Charts](#charts)
<!-- tocstop -->

## Routes

Paths are localized in the UI copy but the route strings are stable English
identifiers (the app is bilingual, so a Spanish-only URL rule does not apply).

| Route | View | Guard |
|---|---|---|
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Auth screens | Public; redirect to `next` (or `/today`) when signed in |
| `/verify-email`, `/auth/google` | Email verification and the Google sign-in return | Public |
| `/welcome/:step?` | The twelve onboarding steps of flow 03 | Signed in; a user with `onboarding_completed_at = null` is sent to the first incomplete step (`src/features/onboarding/steps.ts`), and a later step opened by URL goes back there |
| `/today` | Today (flows 08 and 10), or another day of the week with `?date=`: the day's habits, logging sheet, missed reminders summary | Signed in |
| `/calendar/:view?/:param?` | Calendar with the tabs Week (`/calendar`, `/calendar/week/:isoWeek`: summary, one table per kind and the last 8 weeks) and Month (`/calendar/month/:month-or-date`: summary, one day grid or list of weeks per kind (`month-list.tsx`, remembered on the device), patterns and the last 6 months), with the same filters and the same kind in view in both; days and habits open in read-only dialogs, the day in the same one from both tabs (`day-dialog.tsx`), and the day of the Month tab is in the address; an old `/calendar/:month-or-date` opens the Month tab | Signed in |
| `/week/:isoWeek?` | Redirects to `/calendar/week/:isoWeek?` (Calendar absorbed Week) | Signed in |
| `/sessions`, `/sessions/setup`, `/sessions/:id/summary` | Sessions (week, blocks, history, setup, summary); the running session is a dialog of the shell and `/sessions/active` leads to `/sessions` | Signed in; actions require a calendar connection |
| `/stopwatch` | Stopwatch (flow 09); `?view=past` opens its history | Signed in |
| `/goals`, `/goals/new`, `/goals/:id`, `/goals/:id/edit` | Goals of the month and the week (flows 13 and 14): tabs Week, Month and History (`?view=week`, `month`, `past`, with `?period_start=` in the first two; `?area=`, `?category=` and `?horizon=` start the filters of Month or Week; read in `goals-view.ts`), with the summary dialog of a goal, create, detail with metrics and readings, edit. Create and edit are a dialog over the current screen (`src/app/layout/form-dialog-host.tsx`), kept in the state of the history entry (`useOpenForm`); their address opens it over `/goals` or the goal | Signed in |
| `/vision` | The vision of a year (`?year=`) with its views Board, Year and Quarter (flows 21 and 26 to 28); `/goals/vision/*` redirects here | Signed in |
| `/vision/edit`, `/vision/objectives/new`, `/vision/objectives/:id/edit` | The cover and the SMART form of an objective, in the same kind of dialog | Signed in |
| `/vision/objectives/:id` | An objective: definition, measure, savings, how it advances, checkpoints and images | Signed in |
| `/vision/objectives/:id/checkpoints/:checkpointId`, `.../routine` | The tasks and the weekly routine of a checkpoint (flows 22 and 23); a goal shows its own in its Plan tab | Signed in |
| `/vision/objectives/:id/savings/:planId` | A savings plan and its movements (flow 24) | Signed in |
| `/vision/review/:year/:quarter` | The review of a quarter (flow 25), a dialog over the current screen; its address opens it over `/vision?year=`, and the objective on screen (`?objective=`) is kept in the history state (`useShowInForm`) | Signed in |
| `/vision/:year/balance` | The balance of a year (flow 28) | Signed in |
| `/notifications` | Notifications over Today (flow 18): the bell opens the same dialog over any page, in the history state (`FormDialogHost`) | Signed in |
| `/reports/:horizon?/:periodStart?` | Weekly, monthly, quarterly and yearly reports (flow 17, replaces the Dashboard), one part at a time in `?section=` (`habits`, `areas`, `time`; the summary without it) | Signed in |
| `/habits` | Habits (flow 07): tabs Active and Archived and title search, kept in the address; sections To review, Build and Quit, the last two filtered, grouped and sorted like those of Today, then the own labels and subcategories; Archived is a history | Signed in |
| `/archive`, `/categories/:id?` | Redirect to `/habits` (archived tab, by-area view): Habits absorbs them (navigation.md) | Signed in |
| `/habits/new` | Create a habit (flow 06): opens `/habits` with the form in a dialog of five tabs (`StepDialog`); from any other screen the dialog opens over it. Draft kept on the device | Signed in |
| `/habits/:id` | Habit detail (flow 07): breadcrumb and tabs in `?tab=`: Summary (state, streaks, horizon, what it feeds, rules), Progress (period with arrows and filter, figures, charts), History (a row per period, its logs in a dialog) and Plan for a calendar habit; menu to edit, archive or unarchive and delete, each confirmed and disabled offline | Signed in |
| `/habits/:id/edit` | Habit edit (flow 07): opens the habit with the form in the same dialog, saved from any page of it; the flow 06 fields that can change, the fixed ones read-only (R26); sends only the changed fields with `updated_at`, keeps the person's changes on `stale_update` | Signed in |
| `/shop` | Shop (wallet, coin activity, streak freezes) | Signed in |
| `/settings` and sub-routes (`calendar`, `notifications`, `focus`, `privacy`, `sessions`, `sync`) | Settings; profile, onboarding answers and preferences are on the index (flow 04) | Signed in |

Guards read the session state from the local store first (a cached
`/api/v1/me` response) so a cold start offline opens the app; only an explicit
401 clears the session. The guards and the router error boundary then forget
every cached query, the persisted cache and the cached account
(`forgetSession` in `src/features/account/use-me.ts`) before sending the user
to sign in, so a stale account never loops between the sign in and the app.
The persisted cache is also dropped when the version, the API types or the API
source changes (`PERSIST_BUSTER` in `src/shared/offline/query-persister.ts`: app
version, fingerprint of `schema.gen.ts`, mocks or real API). Finishing the last onboarding step sends
`PATCH /me` with `onboarding_completed: true`, which stores
`onboarding_completed_at` on the account, so the onboarding is not shown again
on another device.

## Pages and dialogs

Approved by the owner on 30-12-2026. A thing opens in its summary dialog from
every page, its main page included, and its full detail is a page behind it.

| Situation | Opens as | Example |
|---|---|---|
| A detail, from any page | Summary dialog | A habit from Habits, Today, Calendar or a goal |
| The full detail | Page | "See full detail", a direct address |
| Create or edit, from anywhere | Dialog | "New habit" |
| A short action or a confirmation | Dialog | Log, archive |

| Thing | Main page | Full detail |
|---|---|---|
| Habit | Habits (`/habits`) | `/habits/:id` |
| Goal | Goals (`/goals`) | `/goals/:id` |
| Objective | Vision (`/vision`) | `/vision/objectives/:id` |

On a phone (below 768 px) every dialog rises from the bottom edge with a handle,
and none is centred (owner, 31-12-2026). `Dialog`, `ConfirmDialog`, `StepDialog`
and `BottomSheet` of `ui` do it by themselves, and so do the menus and lists of
`Popover`; a page never sets it.

Every dialog that creates or edits has one format (owner, 01-01-2027):

- **With steps** (`StepDialog`): 640 px wide and 560 px high, fixed on every
  step from 768 px; on a phone, a sheet in one column as tall as its step. The
  title, the steps and the buttons never move, and nothing scrolls on a computer.
- **Without steps** (`Dialog` with `size="lg"`): 640 px wide and as tall as its
  content.
- **Editing** uses the same dialog as creating.
- **Fields:** short ones in pairs (`StepDialogFields`), and a lone one takes half
  the row. Only names, long texts and search take the full row.
- **Order:** the required ones first, with the asterisk; the optional ones last.
- **Option cards:** two columns, all of one height; only the 7, 30 and 90 days
  of a habit go in three.
- **Steps that do not fit:** a step too tall is split and one almost empty is
  joined with another, asking the owner first.

A summary dialog:

- shows what matters where it opens, not the whole detail;
- has at most one main action, the one of that page: Today logs, the main page of
  the thing edits it (an archived habit is unarchived), Calendar has none;
- always has the link "See full detail", which opens the page;
- never opens another dialog over itself: its links go to pages;
- is defined once, by the module that owns the thing, and the others reuse it;
- is made only of `@mikairo/ui` components. A missing one is proposed to the
  owner first.

Still to build: the summary of an objective outside Vision and the page of a
goal, the one of a goal outside Goals, Vision and Reports, and the one of a
habit outside Today, Calendar, Vision, Reports and the page of a goal. Until
then those open the page. The page of a goal takes its links from
`useGoalLinks`. In Vision the title stays a link (`ObjectiveLink`): a press
opens the dialog, and Ctrl or the middle button opens the page apart.

## Focus lock

Approved by the owner on 01-01-2027. A timer started on this device takes the
whole app until its time is saved or the person accepts to lose it (the stopwatch,
flow 09, and focus sessions, flow 16). `app/layout/timer-lock-store.ts` is the shared
part and knows no feature:

| Export | What it does |
|---|---|
| `useLockTimer({ open, startedAt, leave })` | Registers a timer. `open` is `undefined` while it is read (notices wait, nothing locks), then `true` or `false`. `leave` closes it without its time |
| `askToLeave({ timer, onLeft, onStay })` | The only way out without saving. Shows the warning; on leaving it awaits `leave` and then runs `onLeft`. With no open timer `onLeft` runs at once. `timer` is for one that does not lock, such as a run of another device |
| `whenUnlocked(notice)` | Runs a toast now or when the lock ends |
| `useNoticesHeld()`, `useTimerLocked()` | Whether the notices wait, and whether the app is locked |

`<TimerLock />` is in the shell. It draws the warning with its cost, which it works
out from `startedAt` and the wallet, and blocks Back and every link. A navigation
that replaces the address goes through, since those are redirects of the app. The
router takes one blocker at a time, so `FormDialogHost` is not drawn meanwhile.

The feature draws its own window, a modal `Dialog`, from a component of the shell,
and calls `askToLeave()` from its `onClose`. The window can step aside for a sheet:
the lock follows `open`, not the window. Models: `app/layout/shell-stopwatch.tsx` and
`app/layout/shell-session.tsx`, whose summary stays on screen once the lock ends. In
short:

```tsx
export function ShellSession() {
  const { active, restored } = useSessionStore();
  useLockTimer({
    open: restored ? active !== null : undefined,
    startedAt: active ? new Date(active.startedAt).toISOString() : undefined,
    leave: () => useSessionStore.getState().leave(),
  });
  // While `active`: <SessionDialog onClose={() => askToLeave()} />
}
```

A new notice of the shell asks `useNoticesHeld()` or goes through `whenUnlocked`.
Signing out asks through the lock; an expired login takes the shell away, which
closes nothing.

## History

Approved by the owner on 31-12-2026. Every list of past things in the app, such
as movements, notices or closed goals, has the same format:

- plain rows with a divider (`ListRow` in a `ListSection`, or `NoticeRow`): the
  name on top, the detail and the date under it, the result at the end;
- the newest first, in one column;
- one filter on top when there are several kinds: `HistoryFilter`
  (`src/shared/filters/history-filter.tsx`), the filter button with its window
  and a chip that takes the choice off. It holds one choice and goes back to
  page 1. Inside a dialog (`notifications/notifications-dialog.tsx`) the filter
  button opens a `Menu` with one choice, not the filter window, and shows the
  active kind. Never a dropdown on the page (owner, 01-01-2027), "Filter and
  organize", groups or cards;
- `Pagination` below, 10 rows on a page and 6 in a dialog, never "See more" nor
  an endless list;
- a row opens its detail when it has more to show;
- a text of its own when it is empty, and another when the filter finds nothing.

Models: `goals/goal-history.tsx`, `habits/habit-detail/habit-history.tsx` (a row
opens the records of its period), `notifications/notifications-dialog.tsx` in a
dialog and, for the values of a metric, `goals/goal-metric-block.tsx`.

## State management

Three layers, each with one job:

1. **Server state cache**: TanStack Query (or an equivalent) for REST reads
   that are not synced tables (profile, calendar list, import results). Keyed
   by endpoint; persisted to IndexedDB so screens open offline.
2. **Local database**: Dexie tables mirroring the entities of
   `GET /sync/pull` (the user's `subcategories`, `labels`, `habits`,
   `habit_horizons`, `goals`, `goal_metrics`, `metric_readings`,
   `reminders`, `habit_logs`, `focus_sessions`, `stopwatch_runs`,
   `focus_presets`, `backlog_stages`, `backlog_items`, `session_plan_items`,
   `visions`, `objectives`, `checkpoints`, `objective_reviews`, `task_stages`,
   `tasks`, `routines`, `routine_marks`, `savings_plans`, `savings_movements`,
   `period_results`, `milestones`, `notifications`) plus `outbox`,
   `sync_state` and `sync_rejections` (`web/docs/offline.md`). Wallet,
   reports and calendar events are REST reads kept by the server state
   cache (opened reports stay readable offline).
   Views read with live queries so the UI updates on any local write.
3. **UI state**: component state and a small store for cross-view concerns
   (active session timer, online status, pending outbox count).

Business rule computations that the UI needs offline (period value, met /
met target, streak, at risk, week header) live in a pure TypeScript module
mirroring `api/docs/product/business-rules.md`, with the same identifiers (R3,
R5, ...) in test names (`src/shared/rules/r3-r4-evaluation.ts`). The server remains the source of truth: after a sync, the
server-computed evaluations replace local estimates.

## Offline layer and outbox

```mermaid
sequenceDiagram
    participant UI
    participant Dexie
    participant Outbox
    participant SW as Service worker
    participant API as /api/v1/sync/
    UI->>Dexie: write HabitLog (id, updated_at, local_date)
    UI->>Outbox: enqueue {entity, op, data}
    Dexie-->>UI: live query re-renders
    Note over Outbox,API: when online, on app open, or every N minutes
    Outbox->>API: POST push (batch, ordered)
    API-->>Outbox: accepted[], rejected[], server_cursor
    Outbox->>Dexie: apply server versions, store rejections
    Outbox->>API: GET pull?cursor=
    API-->>Dexie: changed rows since cursor
```

- Logs and focus sessions are created with an `id` (UUID v4) generated on the
  device and carry `updated_at`; categories, habits, reminders and presets
  are edited online and pulled for offline reading. Protocol in
  `offline-sync.md`.
- The outbox replays in insertion order and stops on a network failure; a 4xx
  other than 409 removes the entry and records a readable rejection; 409 (a
  conflict the server resolved) stores the server version and the rejected
  local version in `sync_rejections` for the sync report screen.
- The focus session timer is computed from `started_at` and the pause history,
  never from a `setInterval` counter, so it survives background tabs and
  offline periods (R16). The running session is persisted in Dexie so a
  reload restores it.
- Reminders are local notifications scheduled by the client from the habit's
  reminder times in the user's timezone. On iOS they require the installed PWA
  and are best effort (`web/docs/pwa.md`).
- Device alerts follow the synced preferences of the account
  (`User.notify_focus_phase_end`, `User.notify_reports`, read from the
  cached `/me` and written with `PATCH /me`), not a device-only setting. The
  report alert fires at 09:00 local time on the first day of a new week (by
  the user's week start day), month or quarter, once a day, when R11 has
  already generated the report. Every alert is fired locally; there is no server push in the MVP.
- Signup and provider signup send the `privacy_policy_version` read from
  `GET /meta/enums`; the PWA has no build variable for it.
- **Account pending deletion** (owner decision, 10-11-2026). When the login
  answers `409 account_pending_deletion`, or the Google callback returns with
  `error=account_pending_deletion` (the PWA then reads `purge_after` with
  `GET /auth/restore`), the auth screen opens a dialog composed from the
  existing `ConfirmDialog`: "Tu cuenta se eliminará el" and the date in the
  device's timezone, what cancelling restores and that Google Calendar has
  to be connected again, with **Cancelar la eliminación**
  (`POST /auth/restore`, then the same session refresh as a sign-in and
  `/today`) and **Salir** (`DELETE /auth/restore`, the user stays on the
  sign-in screen). `410 account_restore_unavailable` shows that the time to
  cancel has passed and asks to sign in again. It needs a connection; the
  PWA never holds a restore token.
- **Account privacy** (flow 05) in `/settings/privacy`, in this order: the
  accepted policy version and its link, the export card, the sensitive data
  consent and the account deletion. The export (`useDataExport` in
  `src/features/privacy/`) reads the newest export from
  `GET /me/exports/latest` (polled while it is prepared, so a reload or another
  device finds it), queues a new one with `POST /me/export` and links the ready
  archive to `GET /me/exports/{id}`, which the browser opens only on the
  person's click; the card shows the size and until when it can be
  downloaded, or that it expired. The consent is a
  switch row bound to `User.sensitive_data_consent`: turning it off opens a
  `ConfirmDialog` first (nothing is deleted, nothing new is saved while it is
  withdrawn), turning it on saves at once; both send `PATCH /me` and need a
  connection. While it is withdrawn Today shows a Banner to give it again.
  The deletion sheet (`DeleteAccountSheet`) signs in again with the password,
  or with Google for an account without one (it comes back to `?delete=1`),
  asks for the email typed and sends `DELETE /me`, then wipes the device and
  goes to sign in; it also opens from the renewal and under 18 screens.
- **Policy renewal**: `RequireCurrentPolicy` (a lazy route inside
  `RequireAuth`, above the onboarding and the app) shows the renewal screen
  while `User.privacy_policy_current` is false, and accepts the version of
  `GET /meta/enums` with `POST /me/privacy-acceptance`.

## Service worker and caching

Generated by vite-plugin-pwa (Workbox), `registerType: prompt` so an update is
applied when the user accepts, never mid-session.

| Resource | Strategy |
|---|---|
| App shell (HTML, JS, CSS, fonts, icons) | Precache with revisioned URLs; offline fallback to the shell |
| `/api/v1/me`, `/api/v1/calendar/calendars` and other small GETs | Network first with a cached fallback (the TanStack persister covers the data; the SW does not cache API JSON itself to avoid stale auth state) |
| `/api/v1/sync/*` | Network only; the outbox handles failures |
| Translations (one JS chunk per namespace and language, from `src/shared/i18n/`) | Precache |
| Images | The profile photo and the images of the vision come from the API, private to the account; the service worker does not cache them |
| Charts | Rendered client-side from data |

The service worker never caches authenticated API responses: offline data
comes from IndexedDB, which is cleared on logout and on account switch.

## Security on the client

- Session cookie is `httpOnly`; the client never reads or stores a token. CSRF
  token is fetched from `/api/v1/auth/csrf` and sent as a header on writes.
- IndexedDB holds the signed-in user's data only; logging in as a different
  account wipes it after asking when there are unsynced changes.
- No secrets in the bundle: only `VITE_*` public configuration
  (`web/docs/architecture.md`).

## Internationalization

react-i18next with `es` and `en` namespaces per view, language from the
account setting with the browser language as the first default. Dates and
numbers through `Intl` with the user's locale and timezone. Detail in
`i18n.md`.

## Charts

Charts are library components (`@mikairo/ui`): the GitHub-style `Heatmap`
(one cell per local date, level from `heatmapLevel`, also used by the
month and the week of Calendar) and `TrendLine`; web draws none of its own. Data is aggregated locally for the
selected filter and replaced by server aggregates when available.
