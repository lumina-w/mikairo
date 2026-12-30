# Deployment: Hostinger VPS

Last updated: 10-11-2026

Target production topology for the API, workers and database, following the
same approach as the other Lúmina W products (one Hostinger VPS, Docker
Compose, reverse proxy with automatic TLS, daily PostgreSQL backups). The
landing deploys separately on Vercel (`page/docs/architecture.md`).
Nothing here is provisioned yet; no hostnames, IPs or account identifiers
appear in this document on purpose.

## Contents

<!-- toc -->
- [Topology](#topology)
- [Reverse proxy and TLS](#reverse-proxy-and-tls)
- [Images and deployment](#images-and-deployment)
- [Environment variables](#environment-variables)
- [Backups](#backups)
- [Restore](#restore)
- [Updates](#updates)
- [Monitoring (MVP level)](#monitoring-mvp-level)
- [Staging](#staging)
- [Open items](#open-items)
<!-- tocstop -->

## Topology

```mermaid
flowchart TB
    Internet((Internet)) -->|443| Proxy
    subgraph VPS["Hostinger VPS"]
        subgraph Compose["Docker Compose project: PRODUCT_SLUG"]
            Proxy["proxy<br/>Nginx<br/>TLS, headers, rate limit, static"]
            Front["front<br/>static PWA build served by proxy"]
            API["api<br/>Django + gunicorn"]
            Worker["worker<br/>Celery"]
            Beat["beat<br/>Celery Beat"]
            DB[("db<br/>PostgreSQL")]
            Redis[("redis<br/>Redis")]
        end
        Backups["backups<br/>cron: pg_dump, encrypt, upload"]
    end
    Proxy --> API
    Proxy --> Front
    API --> DB
    API --> Redis
    Worker --> DB
    Worker --> Redis
    Beat --> Redis
    Backups --> DB
    Backups -->|encrypted copy| Offsite[(Off-VPS storage)]
```

- One Compose project per environment, `kairo-stg` and `kairo-prod`, both on
  the same VPS (decided on 09-11-2026). Service names are stable: `proxy`, `api`,
  `worker`, `beat`, `db`, `redis`.
- The PWA is a static build served by the proxy at the app origin; the API is
  under `/api/` on the same origin so cookies are first-party.
- Only ports 80 and 443 (proxy) and SSH are open. `db` and `redis` have no
  published ports.

## Reverse proxy and TLS

- Nginx (decided on 09-11-2026, `/docs/adr/0007-vps-hostinger-docker-compose.md`).
  Each Compose project has its own Nginx container; the production one
  publishes 80 and 443. The staging one publishes its own ports, 8080 and
  8443 (`PROXY_HTTP_PORT`, `PROXY_HTTPS_PORT` in the staging env file;
  decided on 10-11-2026): Cloudflare (`DNS_PROVIDER`) proxies
  `STAGING_APP_DOMAIN` and an Origin Rule sends its HTTP traffic to 8080 and
  its HTTPS traffic to 8443, so the ACME HTTP-01 challenge still reaches the
  staging proxy. For that hostname the SSL/TLS mode is Full (strict) (the
  origin has its own Let's Encrypt certificate) and "Always Use HTTPS" leaves
  `/.well-known/acme-challenge/` on HTTP. The firewall opens 8080 and 8443
  only to Cloudflare's published proxy ranges (SR-23).
- Cloudflare proxies `APP_DOMAIN` too (decided on 10-11-2026, the way the
  other Lúmina W products work): same SSL/TLS mode, Full (strict), and the
  same ACME exception. Since every connection then comes from Cloudflare,
  nginx restores the visitor's address from `CF-Connecting-IP` only for
  connections from Cloudflare's published ranges, refreshed weekly on the VPS
  (`deploy/DEPLOYMENT.md`, "Behind Cloudflare"); rate limits and
  audit hashes use that address (SR-7).
- TLS from Let's Encrypt through ACME with automatic renewal (certbot or an
  ACME companion container), HTTP redirected to HTTPS, HSTS.
- Security headers from `/docs/security/security-requirements.md` SR-9 set at
  the proxy for the PWA, and by Django for API responses.
- Rate limiting zones: auth endpoints (login, register, recovery), sync,
  everything else. Body size limit 2 MB for sync, 10 MB for CSV import.
- Admin paths allowed only from the VPS network (reached through an SSH
  tunnel).

## Images and deployment

- Images are built in CI, scanned with Trivy and pushed to GHCR with one
  immutable tag per commit, through the shared workflows of `lumina-w/agents`
  (`shared-cd-docker-publish.yml`). The VPS never builds application images.
- Deployment pulls the image by digest, runs migrations, restarts `api`,
  `worker` and `beat`, reloads the proxy and runs a health check
  (`GET /api/v1/health`), in a script executed by the CD workflow over SSH or
  by a self-hosted runner. The script and its runbook are in this repository
  (`deploy/scripts/deploy.sh`, `deploy/DEPLOYMENT.md`); a failed health check
  starts the previous digest again.
- Rollback: redeploy the previous digest; migrations are written to be
  backward compatible for one release (expand then contract).

## Environment variables

Names and descriptions only. Values live in the VPS `.env` files and the CI
secret stores, never in a repository. The canonical list for the API is kept
in `api/docs/environment.md`; this is the deployment view.

| Group | Variables |
|---|---|
| Django | `DJANGO_SETTINGS_MODULE`, `SECRET_KEY`, `DEBUG` (false), `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `APP_NAME`, `APP_URL`, `DEFAULT_LANGUAGE` |
| Database | `DATABASE_URL` (or `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, `POSTGRES_PORT`) |
| Redis and Celery | `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` |
| Auth | `SESSION_COOKIE_AGE`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` (sign-in), `GOOGLE_OAUTH_BIRTHDAY_ENABLED` (default `false`), `PRIVACY_POLICY_VERSION` (default `1`) |
| Calendar | `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URI`, `CALENDAR_TOKEN_KEYS` (MultiFernet keys, newest first), `CALENDAR_WINDOW_PAST_DAYS` (30), `CALENDAR_WINDOW_FUTURE_DAYS` (60); the sync runs every 15 minutes from the beat schedule |
| Email | `BREVO_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`, `SUPPORT_EMAIL` |
| Gamification | `COINS_PER_MINIMUM`, `COINS_PER_TARGET`, `STREAK_FREEZE_PRICE`, `STREAK_FREEZE_WINDOW_HOURS`, `STREAK_FREEZE_MAX_AVAILABLE` (3), `AT_RISK_ELAPSED_RATIO` |
| Sync and limits | `SYNC_MAX_OPERATIONS` (500, fixed by the contract), `TOMBSTONE_RETENTION_DAYS` (90), rate limit settings |
| Storage | `EXPORT_STORAGE_PATH`, `EXPORT_LINK_TTL_HOURS` (72) |
| Images | `API_IMAGE_REPOSITORY` (registry path without tag; the deploy pins the digest) |
| Proxy | `APP_DOMAIN` (`STAGING_APP_DOMAIN` in the staging file), `ACME_EMAIL`, `PROXY_HTTP_PORT`, `PROXY_HTTPS_PORT`, `FRONT_DIST_PATH` |
| Backups | `BACKUP_AGE_RECIPIENT` (age public key; the identity stays off the VPS), `BACKUP_DIR`, `BACKUP_REMOTE` (rclone destination off the VPS, required in production), `BACKUP_RETENTION_DAYS` (30), `BACKUP_ALERT_EMAIL` |

Frontend build variables (`VITE_*`) are public and listed in
`web/docs/architecture.md`.

## Backups

- Daily `pg_dump` (custom format) at a low-traffic hour (08:30 UTC for
  production, 09:00 UTC for staging), encrypted with `age` on the VPS before it
  is written, copied to off-VPS storage with rclone and checked, retention 30
  days locally and remotely (`deploy/scripts/backup-db.sh`).
- Export archives and media (none in the MVP besides exports) are not backed
  up: exports are regenerable and expire in 72 hours.
- The backup script logs success and failure; a failed backup creates an
  alert (email through Brevo to the operator).

## Restore

1. Provision the Compose project with the same image digests.
2. Restore the latest dump into an empty `db` (`pg_restore`), verify row
   counts of `User`, `Habit`, `HabitLog`.
3. Keep in `CALENDAR_TOKEN_KEYS` the key the dump's tokens were encrypted
   with; without it, calendar connections become `reauth_required` and users
   reconnect (data is not lost). `deploy/scripts/restore-db.sh`
   checks the archive and the age identity before stopping anything and
   prints the row counts.
4. Start `api`, run the health check, then `worker` and `beat`.
5. Rehearse this procedure quarterly on `stg` and record the date in the
   checkpoint.

## Updates

- OS and Docker security updates applied monthly (unattended upgrades for
  security patches).
- Application updates follow the git flow: `dev -> stg -> main`, `stg`
  deploys to the staging project, `main` to production, by the CD workflows.
- Database migrations run in the deploy script before the new `api` starts;
  a migration that cannot be backward compatible is split across two
  releases.

## Monitoring (MVP level)

- Health endpoint checked by the deploy script and by an external uptime
  monitor (free tier).
- Logs: Docker JSON logs with rotation; read with `docker compose logs`.
- Disk, memory and backup status checked by a daily cron that emails a
  summary.

## Staging

- Same Compose definition with a `stg` `.env`, separate database, separate
  Google OAuth client (test mode) and Brevo sender, under
  `STAGING_APP_DOMAIN`, on the same VPS as production.
- Staging holds no real user data; test accounts only.

## Open items

- The settings outside the repositories (GitHub, Cloudflare, VPS, uptime
  monitor), in order: `owner-setup.md`.

- Data center region (`VPS_REGION`, privacy document, international
  transfers).
