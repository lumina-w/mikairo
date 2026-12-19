# Frontend architecture

Last updated: 18-12-2026

`web` is an offline-first PWA built with React, Vite, TypeScript,
Tailwind, vite-plugin-pwa, Dexie.js (IndexedDB), Recharts and react-i18next.
This document describes routes, state, the offline layer, the service worker
and the caching strategy. No visual design is specified here; the functional
component inventory is in `web/docs/COMPONENTS.md`. Screens and
application containers compose shared Atomic Design components without native
HTML elements or inline styling; the frontend lint configuration enforces this
boundary.

## Routes

Paths are localized in the UI copy but the route strings are stable English
identifiers (the app is bilingual, so a Spanish-only URL rule does not apply).

| Route | View | Guard |
|---|---|---|
| `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password` | Auth screens | Public; redirect to `/today` when signed in |
| `/welcome/:step` | Onboarding steps | Signed in; a user with `onboarding_completed_at = null` is sent to `/welcome/preferences` after sign in |
| `/today` | Today; shows the redesign notice (`features/redesign/redesign-page.tsx`) until flows 08 and 10 rebuild it | Signed in |
| `/week` | Week (header, per-day compliance, link to the week's report) | Signed in |
| `/calendar` | Monthly calendar of compliance | Signed in |
| `/sessions` | Sessions (start, running timer, day history) | Signed in; actions require a calendar connection |
| `/reports/:horizon?/:periodStart?` | Weekly, monthly and quarterly reports (flow 17, replaces the Dashboard); shows the redesign notice until its `@mikairo/ui` components exist | Signed in |
| `/archive` | Archived habits; shows the redesign notice until flow 07 rebuilds it | Signed in |
| `/habits/new`, `/habits/:id`, `/habits/:id/edit` | Habit form and detail; show the redesign notice until flows 06 and 07 rebuild them | Signed in |
| `/categories/:id?` | Life areas and labels; shows the redesign notice until the tree screens are built | Signed in |
| `/settings` and sub-routes (`profile`, `calendar`, `presets`, `import`, `privacy`) | Settings | Signed in |

Guards read the session state from the local store first (a cached
`/api/v1/me` response) so a cold start offline opens the app; only an explicit
401 from a refresh clears the session. Finishing the last onboarding step sends
`PATCH /me` with `onboarding_completed: true`, which stores
`onboarding_completed_at` on the account, so the onboarding is not shown again
on another device.

## State management

Three layers, each with one job:

1. **Server state cache**: TanStack Query (or an equivalent) for REST reads
   that are not synced tables (profile, calendar list, import results). Keyed
   by endpoint; persisted to IndexedDB so screens open offline.
2. **Local database**: Dexie tables mirroring the entities of
   `GET /sync/pull` (`categories`, `habits`, `reminders`, `habit_logs`,
   `focus_sessions`, `focus_presets`, `period_results`, `milestones`,
   `notifications`) plus `outbox`, `sync_state` and `sync_rejections`. Wallet,
   reports and calendar events are REST reads kept by the server state
   cache (opened reports stay readable offline).
   Views read with live queries so the UI updates on any local write.
3. **UI state**: component state and a small store for cross-view concerns
   (active session timer, online status, pending outbox count).

Business rule computations that the UI needs offline (period value, met /
met target, streak, at risk, week header) live in a pure TypeScript module
mirroring `/docs/product/business-rules.md`, with the same identifiers (R3, R5,
...) in test names. The server remains the source of truth: after a sync, the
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
- **Sensitive data consent** in `/settings/privacy`: a `Switch` row bound to
  `User.sensitive_data_consent` with a short explanation (withdrawing deletes
  no data; to delete it, delete the account). Turning it off opens a
  `ConfirmDialog` first; turning it on saves at once. Both send
  `PATCH /me` and need a connection, like the rest of the privacy screen.

## Service worker and caching

Generated by vite-plugin-pwa (Workbox), `registerType: prompt` so an update is
applied when the user accepts, never mid-session.

| Resource | Strategy |
|---|---|
| App shell (HTML, JS, CSS, fonts, icons) | Precache with revisioned URLs; offline fallback to the shell |
| `/api/v1/me`, `/api/v1/calendar/calendars` and other small GETs | Network first with a cached fallback (the TanStack persister covers the data; the SW does not cache API JSON itself to avoid stale auth state) |
| `/api/v1/sync/*` | Network only; the outbox handles failures |
| Translations (`/locales/*.json`) | Precache |
| Images and charts | Rendered client-side from data; no remote images in the MVP |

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

Recharts for bars, donut and line; a custom GitHub-style heatmap component
(SVG grid, one cell per local date, color scale by compliance). Data is
aggregated locally for the selected filter and replaced by server aggregates
when available.
