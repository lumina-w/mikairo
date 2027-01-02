# Calendar integration

Last updated: 30-12-2026

Read-only Google Calendar integration for the MVP, built on a connector
interface so Microsoft Calendar and Google Fit can be added in Phase 2 without
touching the core. Implements MVP item 10 and rule R14.

## Contents

<!-- toc -->
- [Goals and limits](#goals-and-limits)
- [Connector interface](#connector-interface)
- [OAuth 2.0 flow (Google)](#oauth-20-flow-google)
- [Justification for Google](#justification-for-google)
- [Token storage](#token-storage)
- [Calendar selection](#calendar-selection)
- [Incremental sync](#incremental-sync)
- [Event cache](#event-cache)
- [Linking habits to series](#linking-habits-to-series)
- [Disconnect](#disconnect)
- [Phase 2 readiness (documented, not built)](#phase-2-readiness-documented-not-built)
<!-- tocstop -->

## Goals and limits

- Read the user's selected calendars to offer blocks that habits can link to
  and to attach focus sessions to the block in progress.
- Never write to the calendar. No event creation, update or deletion. The
  scope requested makes writing impossible.
- Keep tokens encrypted at rest and never expose them to the client.

## Connector interface

```mermaid
classDiagram
    class CalendarProvider {
        <<interface>>
        +key: str
        +authorization_url(state, redirect_uri) str
        +exchange_code(code, redirect_uri) TokenSet
        +refresh(token_set) TokenSet
        +revoke(token_set) None
        +list_calendars(token_set) list~RemoteCalendar~
        +sync_events(token_set, calendar_id, sync_token) SyncResult
    }
    class GoogleCalendarProvider {
        +key = "google"
    }
    class MicrosoftCalendarProvider {
        <<Phase 2>>
    }
    class GoogleFitProvider {
        <<Phase 2, different data, same auth shape>>
    }
    CalendarProvider <|.. GoogleCalendarProvider
    CalendarProvider <|.. MicrosoftCalendarProvider
    class SyncResult {
        +events: list~RemoteEvent~
        +deleted_ids: list~str~
        +next_sync_token: str
        +full_resync_required: bool
    }
```

- Providers live in `integrations/calendar/providers/<key>.py` and are
  registered in a dict keyed by `CalendarConnection.provider`.
- The core (`habits`, `focus`, `reports`) only knows `CalendarConnection`,
  `CalendarSource`, `CalendarEventSeries` and `CalendarEventInstance`; it
  never imports a provider module.
- Adding a provider means a new module, a new `provider` choice and its OAuth
  app configuration. No change to habits, sessions or sync.

## OAuth 2.0 flow (Google)

```mermaid
sequenceDiagram
    participant PWA
    participant API
    participant Google
    PWA->>API: POST /api/v1/integrations/google-calendar/connect
    API->>API: create state (signed, single use, bound to the session, 10 min), PKCE verifier
    API-->>PWA: authorization_url
    PWA->>Google: redirect, user consents (calendar list and events, read-only)
    Google-->>PWA: redirect to callback with code + state
    PWA->>API: GET /api/v1/integrations/google-calendar/callback?code&state
    API->>Google: exchange code (+ PKCE verifier)
    Google-->>API: access_token, refresh_token, expiry
    API->>API: check scopes, encrypt tokens (MultiFernet), store CalendarConnection(status=active)
    API->>Google: list calendars, store CalendarSource rows (primary included)
    API-->>PWA: redirect to the return_to screen with result=connected
```

- `return_to` (`settings`, `today`, `habit_form`) is sent with the connect
  call and stored with the state; the callback maps it to
  `/settings/calendar`, `/today` or `/habits/new` and never reads a target
  from the request (flow 12).
- Connecting is allowed while the connection is `error` or `revoked`. The
  same Google account (the primary calendar's email) keeps its connection:
  only the tokens change, calendars the account gained come in excluded,
  calendars it lost are removed with their links broken (R14), and every
  choice, series and habit link stays. Another account revokes and replaces
  the old connection and breaks its links first.

- Scopes: only `https://www.googleapis.com/auth/calendar.calendarlist.readonly` (for
  `calendarList.list`) and
  `https://www.googleapis.com/auth/calendar.events.readonly` (for
  `events.list`), the narrowest pair that covers both calls. The two must be
  granted, and nothing wider. A connection made with the former
  `calendar.readonly` keeps working until the user reconnects. When
  Google is also the sign-in provider, sign-in uses `openid email profile`
  through django-allauth as a separate consent; the two are not merged so a
  user who signs in with email can still connect a Google calendar. A user
  who signs in with Google gets `login_hint` with that account's email, so the
  connection is one click: Google preselects the account and only asks for
  the calendar scope (owner decision, 17-12-2026).
- `access_type=offline` and `prompt=consent` on first connection to obtain a
  refresh token. `state` is signed and single-use; PKCE is used.
- The redirect URI is a fixed path under `APP_DOMAIN`, registered in the
  Google Cloud project (`deploy/docs/vps-hostinger.md`, environment
  variables).

## Justification for Google

The text for the verification of the sensitive scopes (Google allows 1000
characters). A change in the scopes, the window or the stored fields changes
it too.

```text
Mi Kairo is a habit tracker. Users can link a habit to a recurring event in their Google Calendar and compare planned time with time actually done.

calendar.calendarlist.readonly: after connecting, we list the user's calendars (name and color) so they choose which ones to use. Only the primary calendar is selected by default.

calendar.events.readonly: we read events of the selected calendars, from 30 days back to 60 days ahead, to show today's blocks, link a habit to an event series and start a focus session during its block. We store only title, start, end, status and recurrence, never description, guests, location or attachments.

Narrower scopes do not work: free/busy has no titles or series, and owned or public event scopes exclude calendars shared with the user. We never create, edit or delete events.

Tokens are encrypted. Data is not sold, used for ads or used to train AI. Disconnecting deletes the events and revokes access.
```

## Token storage

- `CalendarConnection.access_token` and `refresh_token` are encrypted with
  `cryptography`'s `MultiFernet` built from `CALENDAR_TOKEN_KEYS` (comma
  separated, newest first): new values use the first key, old values still
  decrypt with the others, and a task re-encrypts everything with the newest
  key before an old one is removed.
- Tokens are never serialized to the API, never logged, never sent to the
  client. The client sees `status`, `provider`, `account_email`, `scopes`,
  `last_synced_at`, `last_error` (a stable code) and the sources.
- Refresh happens server-side when `token_expires_at` is near; a refresh
  failure with `invalid_grant` sets `status = error`,
  `last_error = invalid_grant` and creates a `calendar_sync_error`
  notification.

## Calendar selection

- After connecting, the API stores one `CalendarSource` per calendar of the
  account; the primary one starts `included`, the others excluded. The user
  toggles `included` (`PATCH /api/v1/integrations/calendar/sources/{id}`).
  Only included sources are synced and cached.
- Each source reports `events_this_week`: the cached instances of its active
  series that overlap the user's current week (R12, user timezone), 0 when the
  source is not included. Settings shows it per included calendar.
- Excluding a source deletes its cached instances, keeps inactive only the
  series habits are linked to (title and ids), deletes the others and sets
  `calendar_link_broken` on the linked habits (R14), after a confirmation in
  the UI that lists them. Including it again syncs it from scratch: the kept
  series are found by external id, become active and clear the flag.

## Incremental sync

- Celery task every 15 minutes per active connection
  (`background-jobs.md`), plus a manual sync
  (`POST /api/v1/integrations/calendar/sync`) that enqueues the same task,
  at most once per minute per user.
- Per included source, call `events.list` with its `sync_token`; on the first
  sync, the moving window (`CALENDAR_WINDOW_PAST_DAYS` 30,
  `CALENDAR_WINDOW_FUTURE_DAYS` 60) with `singleEvents=true` so recurring
  series are expanded into instances, keeping `recurringEventId`.
- Apply the result: upsert `CalendarEventSeries` (the recurring event, or the
  single event itself) and `CalendarEventInstance`, mark cancelled instances,
  drop instances that left the window, store the new `sync_token` only after
  a successful apply.
- A linked series no longer returned gets `is_active = false` and breaks its
  habits' links with a `calendar_link_broken` notification (R14); a series
  that comes back clears the flag.
- On `410 Gone` (expired sync token), run a full sync again; the cached
  instances are replaced only once it succeeds, and series keep their ids, so
  links survive.
- Google takes no `timeMin` nor `timeMax` with a sync token and does not say
  whether an incremental sync brings the instances that enter the window as
  days pass. So `renew_calendar_windows` clears the sync tokens once a day and
  the next sync is a full one: it moves the window and drops the cached
  instances Google no longer returns. Series keep their ids and links.
- Inactive series no habit links to are deleted after each sync.
- Each source syncs on its own: one that fails never stops the others.
- Retries with exponential backoff on `403` for rate limit or quota, `429`,
  `5xx` and network failures, after the other sources synced; `last_error`
  keeps the code, with no notification.
- A source Google refuses (another `4xx`: deleted or no longer shared) sets
  `last_error = calendar_unavailable` and one `calendar_sync_error`
  notification. The connection stays `active` while another included source
  syncs, and becomes `error` when none is left.

## Event cache

`CalendarEventSeries` and `CalendarEventInstance` hold only what the product
needs: external ids, title, recurrence text, start, end, all-day flag and
status. No attendees, description, attachments or location. Titles are
personal data and are treated as such (`api/docs/privacy/privacy-requirements.md`).

## Linking habits to series

- A habit with `link_type = calendar` points at one `CalendarEventSeries`
  (`calendar_series`), recurring or single, of an included source, held by
  no other active habit (`409 calendar_series_taken`, partial unique index
  `uniq_active_habit_series`). `GET /api/v1/calendar/series` lists the
  candidates with their next instance and `held_by`. Archiving frees the
  series; unarchiving a habit whose series was taken meanwhile brings it
  back unlinked and flagged.
- `calendar_link_broken` flags a habit whose series disappeared (R14);
  relinking is a `PATCH /api/v1/habits/{id}` with another `calendar_series`.
  The link type never changes (R6), so the other way out is archiving.
- The due days of the habit are the days of the series' events (R14). `habits`
  asks for them through `core.registry.calendar_event_days`, which `event_days`
  of `integrations/selectors/calendar.py` answers, and keeps the closed ones in
  `HabitCalendarDay`. Every path that changes or deletes events does it
  inside `changing_events` (`integrations/services/links.py`), one transaction
  that first closes the past days and holds today when its minutes already reach
  the minimum, and then stores in `HabitLostBlock` the started blocks that went,
  for the sessions started on them and not closed or sent yet.
- Sessions suggest the instance of the habit's series in progress at
  `started_at` (R16). Planned hours are the durations of the series'
  non-cancelled, non-all-day instances (R17).

## Disconnect

- `DELETE /api/v1/integrations/google-calendar`: revoke the token with the
  provider (best effort), delete sources, series and instances, set
  `calendar_link_broken` on linked habits, delete the connection row.
  Sessions and logs stay. `AuditLog` `calendar_disconnect`.

## Phase 2 readiness (documented, not built)

- Microsoft Calendar: same interface; `sync_token` maps to Graph delta links.
- Google Fit: not a calendar, but the same OAuth shape and token storage; it
  would feed `HabitLog`s with a new `source` value added then (`manual` and
  `quick` exist today).
