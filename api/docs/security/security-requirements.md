# Security requirements

Last updated: 20-12-2026

Reference: OWASP Application Security Verification Standard (ASVS) level 2.
Each requirement has an identifier `SR-n` referenced by the threat model and,
later, by tests and the definition of done. Repository-specific rules are
summarized in `api/docs/security.md` and `web/docs/architecture.md`.

## Contents

<!-- toc -->
- [Identity and sessions](#identity-and-sessions)
- [Browser security](#browser-security)
- [Integrations](#integrations)
- [Auditing](#auditing)
- [Data protection](#data-protection)
- [Input validation and output](#input-validation-and-output)
- [Supply chain and CI](#supply-chain-and-ci)
- [Infrastructure](#infrastructure)
- [Internal commercial API](#internal-commercial-api)
- [Verification](#verification)
<!-- tocstop -->

## Identity and sessions

- **SR-1 User scoping.** Every query of user data starts from the
  authenticated user. Object retrieval by id outside the user's scope answers
  404. Every list and detail endpoint has an isolation test with two users.
- **SR-2 No client-supplied ownership.** `user` is never read from a request
  body or URL. Serializers whitelist writable fields; server-computed fields
  are read-only.
- **SR-3 Passwords.** Minimum 12 characters, checked against Django's
  common password list and its other validators; hashed with Argon2id; no composition
  rules beyond length; password change requires the current password (not for
  Google-only accounts setting their first one).
- **SR-4 Session cookies.** `httpOnly`, `Secure`, `SameSite=Lax`, scoped to
  `APP_DOMAIN` (host-only cookie); session id rotated on login; idle timeout 30 days with
  sliding renewal (`SESSION_COOKIE_AGE`); absolute lifetime 180 days from login
  (`SESSION_ABSOLUTE_AGE`, `core.middleware.AbsoluteSessionMiddleware`). No authentication token is ever
  readable by JavaScript.
- **SR-5 CSRF.** Django CSRF middleware on every unsafe method; token
  delivered by `GET /api/v1/auth/csrf` and sent in the `X-CSRFToken` header;
  Origin and Referer verified; `CSRF_TRUSTED_ORIGINS` limited to the app
  origin.
- **SR-6 Verification and recovery tokens.** At least 128 bits of entropy,
  single use, stored hashed, expire in 1 hour (recovery) and 24 hours
  (verification); the response never reveals whether the email exists.
- **SR-7 Rate limiting.** Per IP and per account on login, registration,
  recovery, verification resend and Google sign-in; per user on sync push and
  pull, manual calendar sync, export, account deletion and restore. Limits are configuration,
  answered with `429` and `Retry-After`. The client address is the one the
  proxy sees: behind Cloudflare (`DNS_PROVIDER`), the visitor's address from
  `CF-Connecting-IP` only on connections from Cloudflare's published ranges;
  the API counts the last `X-Forwarded-For` hop, the one the proxy appends,
  never a value the client sent.
- **SR-8 Session management UI.** The user can list active sessions and sign
  out everywhere; password change and account deletion invalidate every other
  session.

## Browser security

- **SR-9 Headers.** `Content-Security-Policy` with `default-src 'self'`, no
  `unsafe-inline` scripts (hashes for the service worker registration if
  needed), `connect-src` limited to the API origin, `frame-ancestors 'none'`;
  `Strict-Transport-Security` with preload; `X-Content-Type-Options: nosniff`;
  `Referrer-Policy: strict-origin-when-cross-origin`;
  `Permissions-Policy` denying everything the PWA does not use (it needs
  `vibrate` for sessions and nothing else).
- **SR-14 CORS.** The API only allows the PWA origin, with credentials; no
  wildcard. The landing never calls the API; its waitlist posts to its own
  Vercel Function (same origin), which validates input, checks a honeypot,
  stores no IP, answers a repeated email the same as a new one and keeps the
  storage key server-side.

## Integrations

- **SR-10 OAuth.** Authorization code flow with PKCE, signed single-use
  `state` bound to the session, exact redirect URI, minimal scopes
  (`calendar.calendarlist.readonly` and `calendar.events.readonly`; `openid email profile` for sign-in, plus
  `user.birthday.read` to check the minimum age while
  `GOOGLE_OAUTH_BIRTHDAY_ENABLED` is on), scopes verified after exchange. The
  sign-in token is used once, in the callback, and never stored.
- **SR-11 Secrets at rest.** OAuth tokens encrypted with `MultiFernet`
  (`CALENDAR_TOKEN_KEYS`, newest first) so keys rotate without downtime, plus
  a re-encryption task; database and backups encrypted at rest; the encryption
  key is never stored in the database or in backups.
- **SR-12 Logging hygiene.** Structured logs; a denylist scrubs tokens,
  passwords, cookies, emails, habit titles, notes and calendar titles; no
  request bodies logged at info level; logs retained 30 days.

## Auditing

- **SR-13 Audit events.** `AuditLog` actions: `login`, `failed_login`,
  `logout`, `password_change`, `password_reset`, `calendar_connect`,
  `calendar_disconnect`, `data_export`, `account_delete`, `account_restore`,
  `email_change`.
  Each with actor, action, timestamp, HMAC-hashed IP and user agent. No
  content payloads. Retention 1 year (`AUDIT_LOG_RETENTION_DAYS`), purged by the daily
  `cleanup_expired` cleaner `core.audit.purge_old_audit_logs`. Admin access is logged by Django's admin
  log.

## Data protection

- **SR-15 Classification.** Habit titles, descriptions, notes, relapse flags,
  calendar event titles and emails are personal data; habit data that reveals
  health is sensitive data. Both are handled per
  `api/docs/privacy/privacy-requirements.md`.
- **SR-16 Export and deletion.** Export produces a complete archive within 24
  hours, downloadable by the authenticated owner for 72 hours
  (`GET /me/exports/{id}`), CSV cells neutralized against formula injection;
  deletion (`DELETE /me`) requires a reauthentication in the last 5 minutes
  and typing the account email, ends every session, revokes integration
  tokens at once and purges the data after a 7-day grace period, leaving only
  anonymized audit events. During the grace period a sign-in with valid
  credentials opens no session and offers to cancel the deletion: the server
  keeps a pending restore in the session (session key rotated when it is
  created, bound to the user and to that deletion, single use, valid 10
  minutes, never sent to the client); `POST /auth/restore` with the CSRF
  header consumes it, reactivates the account, signs in with a new session
  key and writes `account_restore`; `DELETE /auth/restore` drops it. The
  calendar connection is not restored. After `purge_after` no restore is
  offered.
- **SR-17 Minimization.** The calendar cache stores only id, series id,
  calendar id, title, start, end, all-day flag, status and provider update
  time. No attendees, description, location or attachments.

## Input validation and output

- **SR-18 Validation.** All input validated by serializers with explicit
  types and bounds (value >= 0, decimals, enums, string lengths, array sizes,
  dates within plausible ranges, `Decimal` quantities).
- **SR-19 Errors.** RFC 9457 problem details; no stack traces or internal
  identifiers in production responses (`api/docs/reference/conventions.md`).

## Supply chain and CI

- **SR-20 Dependencies.** Pinned dependencies with lockfiles; `pip-audit`
  (blocking), `pnpm audit` at high severity (blocking), CodeQL
  (informational), through the shared workflows of
  `lumina-w/engineering-standards`. Renovate opens the dependency PRs (shared
  baseline `configs/renovate`).
- **SR-21 Secrets in repositories.** gitleaks on every PR and push; GitHub
  secret scanning and push protection enabled; `.env.example` with names and
  descriptions only.
- **SR-22 Actions hardening.** Workflows pin third-party actions, declare
  minimal `permissions`, pass untrusted values through `env`.

## Infrastructure

- **SR-23 Network.** Only 80, 443 and SSH (key-only, non-default port
  optional) open on the VPS to everyone; the staging proxy ports (8080 and
  8443) open only to Cloudflare's published proxy ranges (`DNS_PROVIDER`); PostgreSQL and Redis
  bound to the Compose network; admin paths restricted to the VPS network.
- **SR-24 Containers.** Non-root users, read-only root filesystem where
  possible, no Docker socket mounted into application containers, images
  scanned (Trivy) before deployment.
- **SR-25 Backups.** Daily encrypted PostgreSQL dumps, copied off the VPS,
  retention 30 days, restore rehearsed quarterly and documented.
- **SR-26 Email authenticity.** SPF, DKIM and DMARC configured for the
  sending domain through Brevo.

## Internal commercial API

Requirements of the namespace Lúmina OS reads
(`api/docs/reference/internal-commercial.md`, ADR 0015). They implement the mandatory
security requirements of LW-STD-IPI 1.0.0 (section 5 of the standard in
`@lumina-w/dev-standards`).

- **SR-27 Service authentication.** Every request carries a JWT client
  assertion signed by Lúmina OS (EdDSA or ES256), verified with the public
  keys of `INTERNAL_COMMERCIAL_PUBLIC_KEYS` by `kid`: audience
  `mikairo:<environment>`, issuer `lumina-os:<environment>`, lifetime of 60
  seconds at most, 30 seconds of clock skew, single-use `jti` cached in
  Redis for 120 seconds (refused if Redis is unavailable). Before it, the
  network layer is verified: on the shared VPS (`INTERNAL_COMMERCIAL_EDGE=private-network`,
  ADR 0015 amendment) the `X-Kairo-Internal-Hop` header that only the private
  proxy server sets; otherwise the Cloudflare Access assertion. Sessions, CSRF tokens and any
  other credential are refused on the namespace; tests cover no token,
  expired, wrong audience, wrong issuer, unknown key, replayed `jti`, missing
  scope and a valid user session.
- **SR-28 Allowlisted output.** Dedicated serializers return exactly the
  fields of the contract; a test asserts the key set of every response.
  Never served: email, display name, timezone, locale, consent fields, any
  habit, log, focus, calendar, coin, import, report or notification content,
  IPs, user agents or tokens. Activity is served as daily counts only.
- **SR-29 Isolation and limits.** Production on the shared VPS (ADR 0015
  amendment): the shared edge answers `404` to `/internal/` on the public
  hostname, and the public Nginx `location /internal/` also answers `404`
  without an Access header and clears `X-Kairo-Internal-Hop`. Lúmina OS
  reaches a separate Nginx server on port 8081, only on the private network
  `luminaw-os-mikairo`, which allows only that subnet minus its gateway, the
  VPS host (`deny INTERNAL_GATEWAY; allow INTERNAL_SUBNET; deny all`), only `GET` and `HEAD`, has its own
  `limit_req` zone, serves nothing but `/internal/` and adds the hop header
  Django requires. With `INTERNAL_COMMERCIAL_EDGE=cloudflare-access` (off the
  VPS), Django instead verifies the `Cf-Access-Jwt-Assertion` signature,
  audience and issuer (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`). The
  application adds a throttle scope
  `internal` per `kid`, a page size of 500 at most and a 5 second statement
  timeout. Only `GET` and `HEAD`. The namespace is absent from every public
  schema, answers `404` while `INTERNAL_COMMERCIAL_API_ENABLED` is off, and is
  enabled only in production (staging keeps it off).
- **SR-30 Access log.** Every request writes an `InternalAccessLog` row
  (`kid`, HMAC of the `jti`, scope, path, status, record count, latency),
  kept 1 year; tokens are never logged (SR-12).

## Verification

Each `SR` maps to at least one of: an automated test, a CI check, a
configuration review item in `api/docs/quality/definition-of-done.md`, or a manual
checklist item before release. The mapping lives in `api/docs/security.md`.
