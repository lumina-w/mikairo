# Architecture overview

Last updated: 29-12-2026

Mikairo is three deployable pieces plus a product guide site, in one repository. The backend
is a Django REST API with background workers; the frontend is an offline-first
React PWA; the landing is a static Astro site. Decisions and their reasons are
in `api/docs/adr`.

## Contents

<!-- toc -->
- [System context (C4 level 1)](#system-context-c4-level-1)
- [Containers (C4 level 2)](#containers-c4-level-2)
- [Key properties](#key-properties)
- [Components and boundaries](#components-and-boundaries)
- [Request flow examples](#request-flow-examples)
<!-- tocstop -->

## System context (C4 level 1)

```mermaid
C4Context
    title Mikairo system context
    Person(user, "User", "Tracks habits on phone and desktop, in es or en")
    System(kairo, "Mikairo", "Habit tracking PWA with focus sessions, read-only calendar link, reports and gamification")
    System_Ext(google_cal, "Google Calendar API", "Read-only source of calendar blocks (OAuth 2.0)")
    System_Ext(google_id, "Google Identity", "OAuth 2.0 sign-in")
    System_Ext(brevo, "Brevo", "Transactional email: verification, password recovery, deletion confirmation")
    System_Ext(landing, "Landing (page)", "Public static site on Vercel with a waitlist")
    Rel(user, kairo, "Uses", "HTTPS, installed PWA")
    Rel(user, landing, "Reads, joins the waitlist", "HTTPS")
    Rel(kairo, google_cal, "Reads events incrementally", "HTTPS, syncToken")
    Rel(kairo, google_id, "Authenticates with", "OAuth 2.0 / OIDC")
    Rel(kairo, brevo, "Sends email through", "HTTPS API or SMTP relay")
```

## Containers (C4 level 2)

```mermaid
C4Container
    title Mikairo containers
    Person(user, "User")
    System_Boundary(vps, "Hostinger VPS (Docker Compose)") {
        Container(proxy, "Reverse proxy", "Nginx", "TLS termination, security headers, rate limiting, static assets")
        Container(api, "API", "Django + Django REST Framework", "REST API /api/v1/, session auth with httpOnly cookies, business rules")
        Container(worker, "Worker", "Celery", "Calendar sync, period evaluation, archive, milestones, reports, coins, export")
        Container(beat, "Scheduler", "Celery Beat", "Periodic task schedule")
        ContainerDb(db, "Database", "PostgreSQL", "All user data; daily backups")
        ContainerDb(redis, "Broker and cache", "Redis", "Celery broker and result backend, throttling counters")
    }
    Container(pwa, "PWA", "React + Vite + TypeScript", "Offline-first client, IndexedDB (Dexie) with outbox, service worker, i18n")
    Container_Ext(page, "Landing", "Astro static on Vercel", "Marketing, legal pages, waitlist, WhatsApp contact")
    System_Ext(google, "Google APIs", "Calendar read-only, Identity")
    System_Ext(brevo, "Brevo", "Transactional email")
    Rel(user, pwa, "Uses", "HTTPS")
    Rel(user, page, "Visits", "HTTPS")
    Rel(pwa, proxy, "Calls /api/v1/", "HTTPS, JSON, cookies")
    Rel(proxy, api, "Proxies", "HTTP")
    Rel(api, db, "Reads and writes", "TCP")
    Rel(api, redis, "Enqueues tasks, throttles", "TCP")
    Rel(worker, redis, "Consumes tasks", "TCP")
    Rel(beat, redis, "Schedules tasks", "TCP")
    Rel(worker, db, "Reads and writes", "TCP")
    Rel(worker, google, "Syncs calendars", "HTTPS")
    Rel(api, google, "OAuth code exchange", "HTTPS")
    Rel(api, brevo, "Sends email", "HTTPS")
    Rel(worker, brevo, "Sends email", "HTTPS")
```

## Key properties

| Property | How it is achieved | Detail |
|---|---|---|
| Per-user data isolation | Every model carries `user` (FK); every queryset starts from `request.user`; object lookups by id are scoped to the user and answer 404 otherwise | `api/docs/security/security-requirements.md` |
| Offline-first | The PWA reads from IndexedDB, writes to an outbox and syncs logs and sessions through `/api/v1/sync/` with idempotent client-generated ids | `offline-sync.md`, `frontend-architecture.md` |
| Timezone correctness | Dates computed in the user's IANA timezone; `local_date` stored on logs | `api/docs/product/business-rules.md` R1 |
| Extensible connectors | `integrations` app with a provider interface; Google Calendar is the first implementation | `calendar-integration.md` |
| Bilingual | Django translations on the server, react-i18next on the client, Astro i18n routing on the landing | `i18n.md` |
| Security baseline | Session cookies `httpOnly` + CSRF, encrypted OAuth tokens, ASVS level 2 checklist, secret scanning and audits in CI | `api/docs/security` |
| Operability | Docker Compose on one VPS, automatic TLS, daily PostgreSQL backups with tested restore | `deploy/docs/vps-hostinger.md` |

## Components and boundaries

| Component | Owns | Never contains |
|---|---|---|
| `api/` | Django project, apps, Celery tasks, OpenAPI contract and implementation, Docker files for the API stack; in `api/docs/`, everything product-wide: scope, rules, architecture, data model, API design, security, privacy, roadmap, ADRs | Frontend assets, landing content |
| `web/` | PWA source, service worker config, IndexedDB schema, translations of the app | Server code, secrets |
| `ui/` | Design system: tokens, brand assets, fonts, shared components, design documents in `ui/docs/design/` | Product or business logic |
| `page/` | Landing pages, legal pages, SEO assets, landing translations | Application code, user data |
| `docs/` | Product guide site for end users | Internal documents, application code |
| `deploy/` | Compose stack of the VPS, proxy configuration, deploy and backup scripts, deployment documents in `deploy/docs/` | Application code, secrets |

## Request flow examples

**Check-in while online.** PWA writes the `HabitLog` to IndexedDB and the
outbox, renders immediately, then pushes the outbox to `/api/v1/sync/`. The API
upserts by the client-generated id, returns the server state, and the PWA reconciles.

**Check-in while offline.** Same first two steps; the push waits for the
`online` event or the next app open. Views use local data meanwhile.

**Nightly evaluation.** Every hour Celery Beat enqueues
`evaluate_user_periods` for each user whose local midnight passed. The worker closes the finished
period of each habit, grants coins, applies streak freezes, creates
milestones, closes the goals and the checkpoints of the vision that ended and,
after the last day of a week, month, quarter or year, generates its report.

**Calendar sync.** Every 15 minutes the worker calls Google with the stored
`syncToken` per included calendar, updates the series and instances cache, flags habits
whose block disappeared and refreshes the next occurrences.
