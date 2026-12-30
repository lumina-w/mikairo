# Flow 12. Connect the calendar

Status: approved by the owner on 18-12-2026. API built on 18-12-2026
(`integrations/services/oauth.py`, `cache.py`, `habits/services/rules.py`;
tests in `integrations/tests/test_calendar_connection.py`); the web screens
are built on `@mikairo/ui` by 24-12-2026 (`web/src/features/integrations/`, `settings/`).

The user connects one Google account read-only, chooses which of its
calendars count, keeps them in sync and can disconnect at any time. Linked
calendar habits survive every change of the connection, as R14 promises.
Rules: R14 and R15 of `api/docs/product/business-rules.md`, item 10 of
`api/docs/product/mvp-scope.md`, `api/docs/architecture/calendar-integration.md`
and the calendar entities of `api/docs/data-model/erd.md` (unchanged by the
redesign).

## Contents

<!-- toc -->
- [Journey](#journey)
- [What exists and what changes](#what-exists-and-what-changes)
- [API](#api)
  - [Operations](#operations)
  - [Callback cases](#callback-cases)
  - [Linking rules (flows 06 and 07)](#linking-rules-flows-06-and-07)
  - [Tests](#tests)
- [Web](#web)
  - [Routes](#routes)
  - [States](#states)
  - [Components from `@mikairo/ui`](#components-from-mikairoui)
- [Owner decisions (approved on 18-12-2026)](#owner-decisions-approved-on-18-12-2026)
<!-- tocstop -->

## Journey

1. **Start.** From three places: the last onboarding step (flow 03), the
   Calendar section of Settings, or the habit form when the user picks
   "calendar" without a connection (flow 06). The screen explains the three
   value points (link habits to blocks, focus sessions, planned against
   logged) and that access is read-only.
2. **Google consent.** Only the read-only scopes of the calendar list and
   of the events, and both must be accepted. A user who signs in with Google
   gets that account preselected (`login_hint`). Cancelling or
   refusing a scope comes back with an error message and nothing stored.
3. **Back in the app**, on the screen the user started from, with
   "Calendario conectado". The first sync runs in the background; the
   primary calendar starts included, the others excluded.
4. **Choose calendars.** Settings lists every calendar of the account with
   its color, a switch and, when included, the events of this week and the
   habits linked to it. Excluding a calendar with linked habits asks first
   and names them.
5. **Stay in sync.** Every 15 minutes in the background, plus "Sincronizar
   ahora" (once a minute). The screen shows the last sync time.
6. **Something breaks.**
   - A linked event disappears: the habit is flagged (R14), keeps its
     history and a notification offers to relink it.
   - Google refuses the token (revoked by the user, password change): the
     connection turns `error`, a notification and a banner offer
     "Reconectar"; habits keep their links meanwhile, and sessions wait
     (R15).
7. **Disconnect.** Asks first, naming the linked habits. Revokes the token,
   deletes the calendars and cached events, flags the linked habits (R14).
   Sessions and logs stay.

## What exists and what changes

Built and kept: OAuth with signed single-use state and PKCE, MultiFernet
tokens, calendar selection, incremental sync with `syncToken` and the
30/60-day window, `410 Gone` resync, backoff, manual sync, events this week,
`calendar_link_broken` and `calendar_sync_error` notifications, disconnect
with revocation, the audit actions, the export section and user scoping
(`integrations/tests/test_calendar.py`).

Gaps this flow closes:

| Gap | Today | Change |
|---|---|---|
| Reconnecting (after an `error`, or from Settings) | The old connection and its series are deleted without flagging the linked habits: they point at a series that no longer exists and still look linked | Decision 1 |
| Excluding a calendar and including it again | Its series come back with new ids, so its habits stay flagged until relinked one by one | Decision 2 |
| A series held by another active habit | Accepted, although flow 06 and the model say it is unique among active habits | Decision 3 |
| Coming back from Google | Always to `/settings/calendar`, also from onboarding and the habit form | Decision 4 |

## API

All paths are under `/api/v1/`, session authentication, scope `user`
(`calendar_connect` for connect and callback, `calendar_sync` for the manual
sync).

### Operations

| Step | Method and path | Notes |
|---|---|---|
| 1 | `GET /integrations/calendar` | Status, account email, last sync, last error; never tokens |
| 2 | `POST /integrations/google-calendar/connect` | New optional body `{"return_to": "settings" \| "today" \| "habit_form"}`, default `settings`; allowed while the connection is `error` or `revoked`, as today |
| 3 | `GET /integrations/google-calendar/callback` | Redirects to the `return_to` screen with `result=connected` or `result=error&code=...` |
| 4 | `GET /integrations/calendar/sources`, `PATCH /integrations/calendar/sources/{id}` | As today, plus decision 2 |
| 5 | `POST /integrations/calendar/sync` | As today |
| 6 | `GET /calendar/series?search=&source=` | New field `held_by`: the active habit holding the series, or null |
| 7 | `DELETE /integrations/google-calendar` | As today |

`return_to` maps to fixed paths (`/settings/calendar`, `/today`,
`/habits/new`); it is stored with the OAuth state, so the callback never
reads a target from the request.

### Callback cases

| Case | Result |
|---|---|
| Same Google account as the existing connection | Decision 1: tokens replaced, status `active`, calendars, choices and series kept, a sync queued |
| Another account | The old series' habits are flagged (R14), the old connection is replaced |
| No connection | Created, primary calendar included, sync queued |
| Refused, cancelled, wrong or extra scope, bad state | `result=error` with `access_denied`, `invalid_scope` or `invalid_state`; nothing stored |
| Google refuses or fails the code exchange or the calendar list | `result=error` with `invalid_grant`, `rate_limited`, `provider_error` or `sync_token_expired`; nothing stored |

### Linking rules (flows 06 and 07)

| Case | Answer |
|---|---|
| No active connection | `422` `calendar_connection_required` |
| Series of an excluded calendar, inactive or of another user | `422` `calendar_series_invalid` |
| Series held by another active habit | `409` `calendar_series_taken` with `existing_id` (new code) |
| Series with a block at the time of a block of another active habit | `409` `calendar_series_overlaps` with `existing_id`; `overlaps_with` in the series list |
| Unarchiving a habit whose series, or its time, another active habit now holds | Unarchived with `calendar_link_broken = true`, to relink |

A partial unique index on `Habit (calendar_series_id)` where the habit is
active, not deleted and `link_type = calendar` backs the rule.

### Tests

In `integrations/tests/test_calendar.py` and `habits/tests/`: reconnect with
the same account keeps links and choices; another account flags the old
habits; reconnect while `error` is allowed and while `active` answers `409
calendar_already_connected`; `return_to` maps to its path and an unknown
value is a `validation_error`; exclude and include again clears the flag
of the linked habits (decision 2); a held series answers `409` on create,
on relink and through the index; `held_by` in the series list; unarchive
with a taken series; user scoping of every new path.

## Web

### Routes

`/settings/calendar`; the connect step of `/welcome/calendar`; the
"calendar" choice of the habit form.

### States

- Not connected: the value points and "Conectar Google Calendar".
- Connected: account email, last sync, "Sincronizar ahora" (disabled for a
  minute after use, and offline), the calendars with switch, color, events
  this week and linked habits, and "Desconectar".
- `error` or `revoked`: a banner with the reason and "Reconectar"; the
  calendars stay visible.
- After the callback: a toast for `result=connected`, a banner with the
  translated code for `result=error`.
- Confirmations list the habits that lose their link (exclude a calendar,
  disconnect).
- The habit form keeps its draft in Dexie while the user goes to Google and
  back (`return_to = habit_form`).
- The series picker shows each series' next event, disables the ones
  with `held_by`, naming the habit, and leaves out the ones with
  `overlaps_with`, saying how many.
- Everything here needs the network; offline, the screen says so and the
  buttons are disabled.

### Components from `@mikairo/ui`

Feature list (the value points), list row with switch and color dot, status
badge, banner, toast, confirmation dialog with a list, button, search field
and the series picker row (title, recurrence, next event, taken state).
To be requested from the UI Mikairo session.

## Owner decisions (approved on 18-12-2026)

1. **Reconnecting the same Google account keeps everything.** The tokens
   are replaced and the calendars, choices, series and links stay, so a
   revoked or expired token is fixed with one "Reconectar" and no relinking.
   Another account replaces the connection and flags the old links (R14).
2. **Excluding a calendar keeps the series its habits are linked to**
   (title and ids only, marked inactive; its events are deleted). Including
   it again revives them and clears the flag on the next sync, so the habits
   come back without relinking. Disconnecting still deletes everything, as
   item 10 promises.
3. **One active habit per series.** Linking a held series answers `409
   calendar_series_taken`; the picker shows who holds it; unarchiving a
   habit whose series was taken meanwhile brings it back flagged, to
   relink. It is what flow 06 and the model already say.
4. **Back to where the user started.** Settings, onboarding (to Today, since
   onboarding finishes before leaving) or the habit form with its draft.
