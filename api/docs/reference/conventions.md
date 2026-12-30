# API conventions

Last updated: 20-12-2026

Conventions of the Mikairo REST API. The API is **contract-first**:
`api/openapi.yaml` (OpenAPI 3.1, at the repository root's `api/` folder) is
the approved contract and the single source of truth; this folder no longer
holds a copy (ADR 0018). `endpoints.md` is its readable reference. The api
generates its schema with drf-spectacular and a CI test fails when the
generated schema differs from the contract; `web` generates its types from
it. A change to an endpoint changes `api/openapi.yaml` and `endpoints.md`
first.

## Contents

<!-- toc -->
- [Base URL and versioning](#base-url-and-versioning)
- [Authentication](#authentication)
- [Content types and formats](#content-types-and-formats)
- [Resources and naming](#resources-and-naming)
- [Pagination](#pagination)
- [Filtering](#filtering)
- [Errors (RFC 9457)](#errors-rfc-9457)
- [Rate limiting](#rate-limiting)
- [Idempotency](#idempotency)
- [Concurrency](#concurrency)
- [Localization](#localization)
- [Security headers and CORS](#security-headers-and-cors)
- [Health and metadata](#health-and-metadata)
<!-- tocstop -->

## Base URL and versioning

- All endpoints live under `/api/v1/` on the app origin (same origin as the
  PWA, so cookies are first-party).
- Breaking changes create `/api/v2/`; additive changes (new optional fields,
  new endpoints, new enum values announced one release ahead) do not.
- Deprecations carry the `Deprecation` and `Sunset` headers and are recorded
  in `CHANGELOG.md` at least one release before removal.

## Authentication

- django-allauth in headless mode (`browser` client) mounted at
  `/api/v1/auth/`: signup, login, logout, current session, email verification
  and resend, password recovery and change, reauthentication, Google login
  (start, callback and the provider signup that collects the Law 1581
  consent on a first Google login) and session management. `GET /api/v1/auth/csrf` is a
  Mikairo view that sets the CSRF cookie and returns the token.
- Session cookie `httpOnly`, `Secure`, `SameSite=Lax`; every unsafe request
  sends `X-CSRFToken`. The client never handles a token.
- **Documented exception**: the allauth headless endpoints answer with
  allauth's envelope (`status`, `data`, `meta`; errors as `errors[]` with
  `message`, `code`, `param`), not RFC 9457. They are marked
  `x-served-by: django-allauth-headless` in `openapi.yaml`, follow the allauth
  headless specification of the version pinned in `api`, and are
  excluded from the schema contract test (allauth views are not DRF views).
  One answer of the login endpoint is RFC 9457: `409 account_pending_deletion`.
- **Cancelling an account deletion** (owner decision, 10-11-2026): a sign-in
  with valid credentials (email and password, or Google) on an account inside
  its deletion grace period opens no session. The password login answers
  `409 account_pending_deletion` with `purge_after`; the Google callback
  returns to the PWA with `error=account_pending_deletion`. The server keeps a
  pending restore in the session (session key rotated, bound to the user and
  to that deletion, single use, 10 minutes). `GET /auth/restore` reads its
  `purge_after`, `POST /auth/restore` cancels the deletion and signs the user
  in, `DELETE /auth/restore` keeps the deletion. No restore token ever reaches
  the client.
- Mikairo endpoints answer `401 authentication_required` without a session and
  `401 reauthentication_required` when an action needs a recent
  reauthentication (`DELETE /me`).
- Roles: `user` (every API endpoint, own data only) and `admin` (`is_staff`,
  Django Admin only, at `ADMIN_URL_PATH`, network restricted). No API endpoint
  is admin-only in the MVP. Authorization lives in reusable permission classes
  (`core/permissions.py`) so plans or teams can be added later.

## Content types and formats

- JSON (`application/json; charset=utf-8`) with snake_case names, except:
  export download (`application/zip`) and errors (`application/problem+json`).
- Ids: UUID strings on every model. `HabitLog`, `FocusSession` and
  `StopwatchRun` accept the UUID generated on the client.
- Instants: RFC 3339 in UTC (`2026-11-09T14:30:00Z`). Local days
  (`local_date`, `from`, `to`, `period_start`): `YYYY-MM-DD`, interpreted in
  the user's timezone.
- Quantities: JSON integers in the base unit of their unit (ADR 0019
  section 2). Percentages (`compliance_pct`, `progress_pct`) are numbers with
  at most two decimals.
- Enums: stable lowercase codes (`GET /meta/enums`); the frontend translates
  labels. Weekday lists use ISO numbers `1..7` (`1 = Monday`);
  `week_start_day` uses `0..6` (`0 = Monday`).
- Every resource returns `updated_at`.

## Resources and naming

- Plural nouns, kebab-case paths.
- Nested only when the child is always read through its parent
  (`/habits/{id}/reminders`); edits of the child are top-level
  (`/reminders/{id}`).
- Actions that are not CRUD are `POST` sub-resources (`/habits/{id}/archive`,
  `/notifications/{id}/read`).
- Aggregated read endpoints (`/today`, `/week`, `/calendar/*`,
  `/reports/*`) let a screen render with one call.

## Pagination

- **Cursor** for large lists: logs, focus sessions, coin transactions,
  notifications, reports. Query `cursor` (opaque) and `limit` (1 to 200, default 50).
  Response `{ "next": url|null, "previous": url|null, "results": [] }`
  (DRF `CursorPagination`). Ordering is fixed per endpoint. A malformed
  cursor answers `400 invalid_cursor`.
- **Page number** for small lists: labels, habits, reminders, history,
  presets, calendar sources and series, milestones. Query
  `page` and `page_size` (1 to 100, default 50). Response
  `{ "count", "next", "previous", "results" }`.
- Range endpoints (`/calendar/events`, aggregated views) are unpaginated and
  bounded by their range limits.

## Filtering

Query parameters named after the field (`?status=active`, `?habit=<uuid>`,
`?from=2026-11-01&to=2026-11-30`, inclusive local dates). Sorting is fixed and
documented per endpoint; there is no free `ordering` parameter.

## Errors (RFC 9457)

```json
{
  "type": "https://mikairo.co/problems/validation_error",
  "title": "Validation error",
  "status": 400,
  "detail": "One or more fields are invalid.",
  "instance": "/api/v1/habits",
  "code": "validation_error",
  "request_id": "0b6f6f3c-5f0e-4d8e-9f39-8f1d2a7c4e21",
  "errors": {
    "target": [{ "code": "target_below_minimum", "message": "Must be greater than or equal to the minimum." }]
  }
}
```

- `code` is stable (enum `ErrorCode` in `openapi.yaml`); `type` is
  `https://PRODUCT_DOMAIN/problems/<code>`, documentation only.
- `title`, `detail` and field messages are translated with `Accept-Language`
  (`es`, `en`) or the account locale; codes and field names are not.
- `errors` maps fields (dotted paths for nested ones) to `{code, message}`
  items.
- `409 stale_update` adds `current` (the server version).
- `request_id` is the id of the request, a UUID4 the API generates (a
  client-sent `X-Request-ID` is ignored). Every response, success or error,
  carries it as the `X-Request-ID` header (exposed to the web through CORS),
  and every log line of the request has it (`core/request_id.py`). The web
  shows it as the support reference; never an HTTP status.
- Each operation lists the codes it can answer in `x-error-codes`.
- One DRF exception handler produces every problem; no stack traces, SQL or
  internal identifiers outside local development.

## Rate limiting

- Per IP for anonymous requests and per user otherwise, DRF throttles backed
  by Redis; allauth's own rate limits for auth flows; the proxy adds a coarse
  per-IP limit.
- `429 rate_limited` with `Retry-After` (seconds).
- Scopes (defaults, configuration not code, `API_RATE_LIMITS`): `anon`
  60/min per IP, `user` 600/min, `sync` 60/min, `calendar_sync` 1/min,
  `calendar_connect` 10/hour, `export` 2/day, `purchase`
  20/hour, `account_delete` 3/hour (`DELETE /me` only), `account_restore` 20/hour per IP,
  `email_change` 5/hour (the request only), `email_change_confirm` 20/hour,
  `profile_photo` 30/hour (`PUT` only), `vision_image` 120/hour (uploads only), and `internal` 120/min per signing key
  (the internal APIs for Lúmina OS only). Allauth (`ACCOUNT_RATE_LIMITS`):
  `login` 30/min per IP, `login_failed` 10/min per IP and 5 per 5 min per
  account with progressive lockout, `signup` 20/hour per IP, `confirm_email`
  1 per 3 min per address, `reset_password` 20/min per IP and 5/min per
  address, `reset_password_from_key` 20/min per IP, `change_password` 5/min
  and `reauthenticate` 10/min per user.

## Idempotency

- Logs and sessions are idempotent by their client UUID (R13), through REST
  and `/sync/push`.
- Operations with a cost, and creates a retry must not repeat, require an
  `Idempotency-Key` header: `POST /sync/push`,
  `POST /store/streak-freezes/purchase`,
  `POST /store/goal-locks/{horizon}/repurchase`, `POST /me/export` and
  `POST /habits` (flow 06).
  The server stores key, body hash and response for 24 hours per user and
  scope; the same key and body replay the response, the same key with
  another body answers `422 idempotency_key_reused`, a missing key answers
  `422 idempotency_key_required`.
- `POST /goals` takes the same header, optional: a reschedule sends it, so its
  retry answers the goal it created (flow 14).

## Concurrency

- Every `PATCH` except `/me/onboarding-answers`, `/subcategories/{id}`,
  `/integrations/calendar/sources/{id}`, `/backlog-stages/{id}` and
  `/backlog-items/{id}` accepts `If-Unmodified-Since` (HTTP-date) or the resource's
  `updated_at` in the body. If the server copy is newer, it answers
  `409 stale_update` with `current`. Sync applies last-write-wins instead
  (R13).

## Localization

`Accept-Language` for anonymous requests; the account `locale` once
authenticated. Translated: problem `title`, `detail` and field messages,
milestone messages, emails. Everything else is a code.

## Security headers and CORS

- `Cache-Control: no-store` on every authenticated response.
- CORS allows only the PWA origin (`CORS_ALLOWED_ORIGINS`) with credentials.
  The landing never calls the API (SR-14).
- HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`; CSP for the
  Django Admin (`api/docs/security.md`).

## Health and metadata

- `GET /api/v1/health`: liveness, no authentication, no database call, no
  version or host data. Used by the Docker healthcheck.
- `GET /api/v1/meta/enums`: enumerations, limits and gamification settings,
  public and cacheable.
