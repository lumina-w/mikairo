# Environment variables

Last updated: 27-12-2026

Variables the backend will read. Names and descriptions only: values live in
the VPS `.env` files and the CI secret stores, never in a repository. `.env.example`
carries the same names with placeholder values,
and every change here updates it in the same PR. Deployment view:
`deploy/docs/vps-hostinger.md`.

Legend: **S** secret, **C** configuration (not secret), **R** required in
production.

## Contents

<!-- toc -->
- [Django](#django)
- [Database and cache](#database-and-cache)
- [Authentication and Google sign-in](#authentication-and-google-sign-in)
- [Calendar integration](#calendar-integration)
- [Email (Brevo)](#email-brevo)
- [Provider setup](#provider-setup)
- [Gamification parameters](#gamification-parameters)
- [Security and audit](#security-and-audit)
  - [Demo account](#demo-account)
  - [Recalculate stored reports](#recalculate-stored-reports)
  - [Local Lúmina OS integration](#local-lúmina-os-integration)
- [Sync, exports and limits](#sync-exports-and-limits)
- [Deployment, proxy and backups](#deployment-proxy-and-backups)
- [Never in this list](#never-in-this-list)
<!-- tocstop -->

## Django

| Variable | Kind | Description |
|---|---|---|
| `APP_ENV` | C | Guard of the destructive root scripts (`infra:nuke`, `db:reset`, `db:restore`): they refuse to run unless it is `local`. Not read by Django |
| `DJANGO_SETTINGS_MODULE` | C, R | `config.settings.production` (staging and production), `local`, `test`; `ci` is the alias the shared CI uses |
| `SECRET_KEY` | S, R | Django secret key |
| `DEBUG` | C | Always false outside local development |
| `ALLOWED_HOSTS` | C, R | Hostnames served (`APP_DOMAIN` in production, `STAGING_APP_DOMAIN` in staging) |
| `CSRF_TRUSTED_ORIGINS` | C, R | The PWA origin only |
| `CORS_ALLOWED_ORIGINS` | C, R | The PWA origin only (SR-14) |
| `APP_NAME` | C, R | Product name shown in emails and messages; single place to rename the product |
| `APP_URL` | C, R | Public URL of the PWA, used in email links and allauth frontend URLs |
| `ADMIN_URL_PATH` | C, R | Path of the Django Admin (production refuses to start without it) |
| `PRIVACY_POLICY_VERSION` | C | Version the signup must accept, default `1`; served as `privacy_policy_version` in `GET /meta/enums` |
| `REAUTH_MAX_AGE_SECONDS` | C | How recent a reauthentication must be for `DELETE /me`, default 300 |
| `SECURE_SSL_REDIRECT` | C | Default true in production; the proxy terminates TLS |
| `SECURE_HSTS_SECONDS` | C | Default one year |
| `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` | C | Forced true in production |
| `SESSION_COOKIE_AGE` | C | Idle session lifetime in seconds, sliding (SR-4) |
| `SESSION_ABSOLUTE_AGE` | C | Absolute session lifetime from login in seconds, default 180 days (SR-4) |
| `LOG_LEVEL` | C | Logging level |

## Database and cache

| Variable | Kind | Description |
|---|---|---|
| `DATABASE_URL` | S, R | PostgreSQL connection URL; without it the settings read `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` (what the shared CI sets) |
| `DB_CONN_MAX_AGE` | C | Persistent connection seconds, default 60 |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | S, R | Used by the Compose `db` service and to build `DATABASE_URL` there |
| `REDIS_URL` | S, R | Redis URL for cache, sessions and throttling (locmem without it) |
| `CELERY_BROKER_URL` | S, R | Celery broker (Redis) |
| `CELERY_RESULT_BACKEND` | S, R | Celery result backend (Redis) |

## Authentication and Google sign-in

| Variable | Kind | Description |
|---|---|---|
| `GOOGLE_OAUTH_CLIENT_ID` | C, R | OAuth client for sign-in (scopes `openid email profile`) |
| `GOOGLE_OAUTH_CLIENT_SECRET` | S, R | Its secret |
| `GOOGLE_OAUTH_BIRTHDAY_ENABLED` | C | Default `false`. Asks for the scope `user.birthday.read` too and reads the birth date of a new account from the People API (flow 01). Turn it on only after the People API is enabled and the consent screen declares the scope |

Locally, Google answers `Error 400: invalid_request` to a sign-in started
from `http://app.mikairo.localhost:5174`: it accepts plain `http` redirect
URIs only on the host `localhost`. Open the app at `http://localhost:5174` to
sign in with Google, with `localhost` added to `ALLOWED_HOSTS` and
`http://localhost:5174` to `CSRF_TRUSTED_ORIGINS` and `CORS_ALLOWED_ORIGINS`
in `.env.local`, and register
`http://localhost:5174/api/v1/auth/accounts/google/login/callback/` as a
redirect URI of the OAuth client.

## Calendar integration

| Variable | Kind | Description |
|---|---|---|
| `GOOGLE_CALENDAR_CLIENT_ID` | C, R | OAuth client for the calendar connection (read-only) |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | S, R | Its secret |
| `GOOGLE_CALENDAR_REDIRECT_URI` | C, R | Exact callback URI registered with Google |
| `CALENDAR_TOKEN_KEYS` | S, R | Fernet keys for OAuth tokens at rest, comma separated, newest first (MultiFernet, SR-11); never stored in the database or backups |
| `CALENDAR_WINDOW_PAST_DAYS` | C | Cached window into the past, default 30 |
| `CALENDAR_WINDOW_FUTURE_DAYS` | C | Cached window into the future, default 60 |

## Email (Brevo)

| Variable | Kind | Description |
|---|---|---|
| `BREVO_API_KEY` | S, R | Brevo transactional API key (django-anymail) |
| `EMAIL_BACKEND` | C | Console by default outside production; production uses the anymail Brevo backend |
| `EMAIL_FROM_ADDRESS` | C, R | Verified sender address on `PRODUCT_DOMAIN` (`mikairo.co`) |
| `EMAIL_FROM_NAME` | C | Sender name (defaults to `APP_NAME`) |
| `EMAIL_HOST`, `EMAIL_PORT` | C | Local settings only: the SMTP server of the local stack, default `mailpit` and `1025` |
| `SUPPORT_EMAIL` | C, R | Support and privacy mailbox shown in emails and served as `support_email` in `GET /meta/enums` (`contact@luminaw.co` for now) |
| `PRODUCT_SITE_URL` | C, R | Landing with the legal pages; `GET /meta/enums` builds the terms, privacy and data protection `links` from it (default `https://mikairo.co`) |

## Provider setup

How the external accounts are set up since 27-12-2026. `stg` and `prod` never
share a credential. How to save and apply a value: `deploy/DEPLOYMENT.md`,
"Changing a value of an environment".

**Brevo** (one account, domain `PRODUCT_DOMAIN` authenticated with DKIM and
DMARC):

- One API key per environment, an API key and not an SMTP key. Permissions:
  `Transactional email: All` (`Read` cannot send) and `None` for the rest.
- The account only accepts calls from its authorized IP addresses. The VPS
  needs both of its addresses there: the containers go out over IPv4, and the
  host scripts (alerts, daily status) can use IPv6. An address that is missing
  answers `401` even with a valid key.
- One verified sender per environment: `no-reply-stg@` in staging and
  `no-reply@` in production.
- Check a key without sending anything:
  `GET https://api.brevo.com/v3/smtp/statistics/aggregatedReport` answers `200`.

**Google** (one Google Cloud project for the product, one OAuth client for
each of local, `stg` and `prod`):

- In `stg` and `prod` the same client serves the sign-in and the calendar:
  `GOOGLE_CALENDAR_CLIENT_ID` and `GOOGLE_CALENDAR_CLIENT_SECRET` hold the
  values of `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`.
- Each client has two authorized redirect URIs, and the trailing slash counts:
  `<APP_URL>/api/v1/auth/accounts/google/login/callback/` and
  `<APP_URL>/api/v1/integrations/google-calendar/callback`. Authorized
  JavaScript origins stay empty: the browser never calls Google's library.
- The Google Calendar API is enabled and the consent screen declares
  `calendar.calendarlist.readonly` and `calendar.events.readonly`. The consent
  screen and its publishing status belong to the project, so the three
  environments share them.
- The birth date of a new account needs the People API and the scope
  `user.birthday.read` on the consent screen, then
  `GOOGLE_OAUTH_BIRTHDAY_ENABLED=true` in that environment.
- The status is `In production`. Until Google verifies the sensitive scopes,
  people see its unverified app warning and at most 100 can connect a
  calendar, counted over the life of the project.

## Gamification parameters

| Variable | Kind | Description |
|---|---|---|
| `COINS_MINIMUM` | C | Daily coins for a period that closes at the minimum (R18), 2; scaled by `COIN_FREQUENCY_MULTIPLIER` (1, 3, 6, 12, 36) for the other frequencies; a failure deducts twice it |
| `COINS_PARTIAL` | C | Daily coins for a partial period (R18), 4 |
| `COINS_TARGET` | C | Daily coins for a period that closes at the target (R18), 6 |
| `FOCUS_LEAVE_COINS` | C | Coins deducted when an open stopwatch run or focus session is left without saving (R18), 2 |
| `STREAK_FREEZE_PRICE` | C | Price of a streak freeze (R19), 100 |
| `STREAK_FREEZE_MAX_AVAILABLE` | C | Most freezes with status `available` a user can hold (R19), 3; a purchase at the limit answers `422 freeze_limit_reached` |
| `AT_RISK_ELAPSED_RATIO` | C | Elapsed share of a period after which a habit is at risk, default 0.7 (R10) |

## Security and audit

| Variable | Kind | Description |
|---|---|---|
| `AUDIT_HASH_KEY` | S, R | HMAC key for the IP and user agent hashes of `AuditLog` (also hashes the `jti` in `InternalAccessLog`) |
| `INTERNAL_COMMERCIAL_API_ENABLED` | C | Serves `/internal/commercial/v1/` for Lúmina OS (ADR 0015), default `false`; while off the namespace answers `404`. Production refuses to start with it on unless the variables below are set (the Cloudflare Access pair only in `cloudflare-access` mode) |
| `INTERNAL_COMMERCIAL_PUBLIC_KEYS` | C | JSON object `{"<kid>": "<PEM public key>"}` of Lúmina OS (EdDSA or ES256); keep two during a rotation, remove a `kid` to revoke it |
| `INTERNAL_COMMERCIAL_AUDIENCE`, `INTERNAL_COMMERCIAL_ISSUER` | C | `mikairo:<env>` and `lumina-os:<env>` with `env` one of `dev`, `stg`, `prod`; distinct per environment |
| `INTERNAL_COMMERCIAL_CONSENT_POLICY_VERSION` | C | First `PRIVACY_POLICY_VERSION` that names the internal analytics purpose, default `2`. `/accounts`, `/accounts/{id}` and `/events` serve only accounts whose accepted version runs from it to the current one, and only tombstones of accounts that had accepted; `/activity/daily` counts every user |
| `INTERNAL_COMMERCIAL_EDGE` | C | Network layer in front of the namespace: `cloudflare-access` (default) or `private-network` (the shared VPS, LW-STD-IPI ADR-013: requires the proxy hop header; set together with `INTERNAL_NETWORK` and `INTERNAL_SUBNET`) |
| `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` | C | `cloudflare-access` mode only: Cloudflare Access team domain and application audience tag of `/internal/*`; empty skips the edge check (local and tests only) |
| `INTERNAL_CATALOG_API_ENABLED` | C | Serves `/internal/catalog/v1/` for Lúmina OS catalog writes (ADR 0016), default `false`; while off the namespace answers `404`. Shares the Lúmina OS key/edge checks above in production |
| `CATALOG_PRODUCT_SLUG` | C, R | Stable snake_case product identifier, used only when the catalog's product record is first created; no default in code |
| `CATALOG_DOCS_URL` | C, R | Public documentation site URL, used when the catalog's product record is first created (then edited from Lúmina OS) and for the guide `links` of `GET /meta/enums`; no default in code |
| `CATALOG_PUBLIC_CACHE_CONTROL` | C | `Cache-Control` header on `/api/v1/public/*` responses, default `public, max-age=300, stale-while-revalidate=600` |
| `CATALOG_REBUILD_WEBHOOK_URLS` | S | Comma-separated HTTPS deploy hook URLs triggered by Celery after catalog writes. Not a Vercel deploy hook: Vercel no longer builds `page` and `docs`; run `sites.yml` by hand after a catalog change |
| `CATALOG_REBUILD_DEBOUNCE_SECONDS` | C | Debounce window in seconds before firing `CATALOG_REBUILD_WEBHOOK_URLS`, default `15` |

### Demo account

`bash scripts/compose.sh exec api python manage.py seed_demo` rebuilds one fictitious account, `demo@example.com`, with four months of use in every module and more than fifty habits, several in one subcategory. Its password is `PASSWORD` in `api/core/management/commands/seed_demo.py`. It runs only with `DEBUG` on, takes several minutes and touches no other account. Its free hours, from the day it is built on, are filled with blocks of one habit, so a session can start at any time except during an event without a habit; `seed_demo --open-blocks` only adds those blocks to the existing account, keeping its data. It stays until the owner says when to remove it (`ROADMAP.md`).

### Recalculate stored reports

`bash scripts/compose.sh exec api python manage.py recalculate_reports` prints what the stored reports would change if they were built again, and saves nothing. `--user <id>` limits it to one account, `--apply required` fills only the times each habit needs, and `--apply all` saves the whole rebuilt report (`api/docs/flows/17-reports.md`).

### Local Lúmina OS integration

A local Lúmina OS (luminaw-os-back) pulls this stack's internal APIs with fictitious data only:

1. Start luminaw-os-back, then this stack with the overlay: put `COMPOSE_FILE=compose.yml:compose.os.yml` in `.env.local` and run `pnpm run dev`. The api joins the OS network `os-net` as `mikairo-api`, which `ALLOWED_HOSTS` in `.env.example` already accepts.
2. In `.env.local`: `INTERNAL_COMMERCIAL_API_ENABLED=true`, `INTERNAL_CATALOG_API_ENABLED=true`, `INTERNAL_COMMERCIAL_PUBLIC_KEYS` with the entry `python manage.py integrations_signing_key` prints in luminaw-os-back, `CF_ACCESS_AUD` empty, and `PRIVACY_POLICY_VERSION=2` so the demo accounts accept a version that covers the internal analytics purpose.
3. `docker compose exec api python manage.py seed_commercial_demo` creates 120 consenting accounts on `demo.example.com` with habit and focus activity over the last 90 days, and their daily snapshots. It runs only with `DEBUG` on and only adds missing accounts.

## Sync, exports and limits

| Variable | Kind | Description |
|---|---|---|
| `SYNC_MAX_OPERATIONS` | constant | Operations per push, 500; fixed by the contract (`maxItems`), not read from the environment |
| `TOMBSTONE_RETENTION_DAYS` | C | Retention of soft deletes, default 90 |
| `AUDIT_LOG_RETENTION_DAYS` | C | Retention of `AuditLog` rows, default 365 (SR-13) |
| `EXPORT_STORAGE_PATH` | C | Directory for export archives (outside the web root) |
| `EXPORT_LINK_TTL_HOURS` | C | Lifetime of an export download link, default 72 |
| `ACCOUNT_DELETION_GRACE_DAYS` | C | Grace period before deletion runs, default 7 |
| `API_RATE_LIMITS` | C | Overrides of the DRF throttle scopes as `scope=rate` pairs (`anon`, `internal`, `user`, `sync`, `calendar_sync`, `calendar_connect`, `export`, `purchase`, `account_delete`, `account_restore`, `email_change`, `email_change_confirm`, `profile_photo`, `vision_image`) |

## Deployment, proxy and backups

Read by `deploy/compose.yml` and `deploy/scripts/` from `deploy/.env.<env>`
on the VPS (template: `deploy/env.example`; runbook: `deploy/DEPLOYMENT.md`).
The application never reads them.

| Variable | Kind | Description |
|---|---|---|
| `API_IMAGE_REPOSITORY` | C, R | Registry path of the backend image without tag; `deploy.sh` appends `@<digest>` |
| `FRONT_IMAGE_REPOSITORY` | C, R | Registry path of the frontend image without tag; `deploy-front.sh` appends `@<digest>` |
| `APP_DOMAIN` | C, R | Hostname the proxy serves and the certificate covers |
| `ACME_EMAIL` | C, R | Contact for Let's Encrypt |
| `PROXY_HTTP_PORT`, `PROXY_HTTPS_PORT` | C | Published ports, default 80 and 443; staging uses others on the shared VPS |
| `PROXY_MODE` | C | `tls` (default: the proxy owns its ports and certificate) or `behind-edge` (see `deploy/DEPLOYMENT.md`, "Behind a shared edge proxy") |
| `EDGE_NETWORK`, `EDGE_ALIAS` | C | `behind-edge` only: Docker network of the shared edge and this proxy's name on it |
| `EDGE_SUBNET` | C | `behind-edge` only: IPv4 subnet of `EDGE_NETWORK`; the only source trusted for `X-Real-IP` |
| `INTERNAL_NETWORK`, `INTERNAL_SUBNET`, `INTERNAL_GATEWAY` | C | Production behind the shared VPS edge only: the private network shared with Lúmina OS production (`luminaw-os-mikairo`, `172.30.50.0/24`, created by root), its subnet and its gateway (`172.30.50.1`, the VPS host itself: `docker network inspect luminaw-os-mikairo -f '{{(index .IPAM.Config 0).Gateway}}'`). The proxy serves `/internal/` on port 8081 only to that subnet and denies the gateway; the three are set together and `deploy.sh` checks them against the network. Empty elsewhere (staging has no internal API) |
| `KAIRO_COMPOSE_PROJECT` | C | Compose project name; default `kairo-<env>` |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | S, R | The `db` service and the `DATABASE_URL` the app services get |
| `BACKUP_AGE_RECIPIENT` | C, R | age public key the dumps are encrypted to; the identity stays off the VPS |
| `BACKUP_DIR` | C, R | Local directory of the encrypted dumps and the cron logs |
| `BACKUP_REMOTE` | C, R in production | rclone destination of the off-VPS copy (SR-25) |
| `BACKUP_RETENTION_DAYS` | C | Local and remote retention, default 30 |
| `BACKUP_ALERT_EMAIL` | C | Receives failed backup and deploy alerts (sent with `BREVO_API_KEY`) |
| `GUNICORN_WORKERS`, `CELERY_CONCURRENCY` | C | Process sizing, default 3 and 2 |
| `STATUS_DISK_LIMIT`, `STATUS_MEMORY_MIN_MB` | C | Thresholds of the daily status email, default 85 % and 256 MB |

## Never in this list

Hostnames, IPs, account identifiers or real values. If a new variable is a
secret, mark it **S** and add it to the CI secret store of the environment,
never to a workflow file.
