# Threat model

Last updated: 29-12-2026

STRIDE analysis of Mikairo's MVP architecture (`api/docs/architecture/overview.md`).
Each threat lists the mitigation and whether it is required for the MVP.
Requirements referenced as `SR-n` are in `security-requirements.md`.

## Contents

<!-- toc -->
- [Assets](#assets)
- [Trust boundaries](#trust-boundaries)
- [STRIDE by component](#stride-by-component)
  - [Authentication and sessions](#authentication-and-sessions)
  - [Authorization and data isolation](#authorization-and-data-isolation)
  - [Profile photo and vision images](#profile-photo-and-vision-images)
  - [Offline sync](#offline-sync)
  - [Calendar integration](#calendar-integration)
  - [Health-adjacent and sensitive habit data](#health-adjacent-and-sensitive-habit-data)
  - [Internal commercial API (Lúmina OS)](#internal-commercial-api-lúmina-os)
  - [Infrastructure and operations](#infrastructure-and-operations)
- [Accepted risks (MVP)](#accepted-risks-mvp)
- [Review cadence](#review-cadence)
<!-- tocstop -->

## Assets

| Asset | Sensitivity | Why |
|---|---|---|
| Account credentials and sessions | High | Full access to a user's data |
| Google OAuth tokens (calendar) | High | Read access to a third-party calendar; abuse damages trust and violates Google's policies |
| Habit data (titles, values, relapses) | High | Reveals health-adjacent and intimate behavior (quitting substances, sleep, medication); special category data under GDPR when it reveals health |
| Calendar event titles | High | Third-party personal data; often work-confidential |
| Focus sessions and timestamps | Medium | Behavioral profile |
| Vision: images, objectives, tasks, routines, savings amounts and values such as a weight | High | Personal photos, financial plans and body data; sensitive when they reveal health |
| Coins and streaks | Low | Integrity matters for trust, not confidentiality |
| Export archives | High | Everything above in one file |
| Infrastructure secrets | Critical | Database, Redis, encryption key, Brevo key, OAuth client secret, Lúmina OS verification keys and, off the VPS, Cloudflare Access settings |
| Account lifecycle events and activity counts | Medium | Business-confidential; pseudonymous ids, no personal data |

## Trust boundaries

```mermaid
flowchart LR
    subgraph Device["User device (untrusted)"]
        PWA[PWA + IndexedDB]
    end
    subgraph Edge["Reverse proxy (TLS)"]
        P[Nginx]
    end
    subgraph App["Application (trusted)"]
        API[Django API]
        W[Celery worker]
        DB[(PostgreSQL)]
        R[(Redis)]
    end
    subgraph Ext["Third parties"]
        G[Google APIs]
        B[Brevo]
    end
    PWA -- HTTPS, cookies --> P --> API
    API --> DB
    API --> R
    W --> DB
    W --> R
    W -- HTTPS --> G
    API -- HTTPS --> G
    API -- HTTPS --> B
    W -- HTTPS --> B
```

## STRIDE by component

### Authentication and sessions

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| Credential stuffing, brute force | Spoofing | Rate limiting per IP and per account on login, recovery and verification (SR-7); generic error messages; account lockout with exponential delay; password policy (SR-3) | Yes |
| Session theft through XSS | Spoofing, Information disclosure | Session cookie `httpOnly`, `Secure`, `SameSite=Lax`; strict CSP without inline scripts; no tokens in JS-accessible storage (SR-4, SR-9) | Yes |
| CSRF on state-changing requests | Tampering | Django CSRF with a token fetched from `/api/v1/auth/csrf` and sent as a header; `SameSite=Lax`; Origin and Referer checks (SR-5) | Yes |
| Session fixation | Spoofing | Session key rotated on login and privilege change (Django default) | Yes |
| Password reset token guessing or reuse | Spoofing | High-entropy single-use tokens, short expiry, hashed at rest (SR-6) | Yes |
| Email enumeration | Information disclosure | Same response for existing and unknown emails on register, recovery and resend; timing normalized | Yes |
| Taking over an account by changing its email (open session, mistyped address, stolen link) | Spoofing, Elevation | Recent reauthentication to ask; the email moves only when the signed-in owner opens the link sent to the new address; key single-use, 24 h, hashed at rest; the previous address gets a notice; `AuditLog` `email_change`; allauth's own `account/email` is off | Yes |
| Learning which emails are registered through an email change | Information disclosure | Same `202` for a registered address, which gets a notice instead of a link; 5 requests per hour | Yes |
| Google sign-in with unverified email | Spoofing | Only link to an existing account when the provider reports the email as verified; otherwise require verification | Yes |
| Long-lived sessions on shared devices | Spoofing | Session expiry with sliding renewal; "sign out everywhere" invalidates all sessions (SR-8) | Yes |

### Authorization and data isolation

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| IDOR: reading or writing another user's habit, log, session, report by id | Information disclosure, Tampering, Elevation | Every queryset scoped to `request.user`; object lookups answer 404 across users; UUID ids; tests for every endpoint with two users (SR-1, SR-2) | Yes |
| Mass assignment of `user_id` or server fields through sync payloads | Tampering | Serializers whitelist writable fields; `user` always from the session; `change_seq`, results, coins and streaks server-computed | Yes |
| Staff account abused to read user data | Information disclosure | Admin restricted by network (SSH tunnel) and `is_staff`; admin actions audited; no plaintext tokens or passwords visible | Yes |

### Profile photo and vision images

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| A malicious or huge image attacks the decoder or the server | Denial of service, Tampering | Only JPG, PNG and WebP; 900 KB and 4096 px limits, the size read from the header before decoding; the stored file is a new WebP made from the pixels alone, at most 300 KB for the vision; 30 photo and 120 vision uploads per hour | Yes |
| An image reveals where it was taken | Information disclosure | Re-encoding drops every metadata field, GPS included | Yes |
| Someone else reads an image | Information disclosure | `/me/photo` takes no id and serves only the session user's photo; `/vision-images/{id}` is scoped to the session user and answers 404 to anyone else; neither is public nor pulled by sync | Yes |
| An account fills the storage with images | Denial of service | One cover per vision and three images per objective, 300 KB each, with limits of visions and objectives per account (R32) | Yes |

### Offline sync

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| Forged `updated_at` far in the future to win every conflict forever | Tampering | Server caps `updated_at` to `now + 24 h`, flags `clock_skew`, replaces with server time (R13) | Yes |
| Replay of a captured push | Tampering | Idempotent upsert by the client-generated id plus `Idempotency-Key`; replay has no effect; TLS prevents capture in transit | Yes |
| Reusing another user's log or session id to overwrite data | Tampering | The id is the primary key and every lookup is scoped to the session user; a foreign id answers `not_found` and never reveals that it exists | Yes |
| A change committed late (slow transaction) skipped by an incremental pull | Integrity (silent data loss on a device) | Writers of pulled rows serialized by an advisory lock; pulls stop at the committed watermark (ADR 0013) | Yes |
| Escaping per-IP limits with a forged `X-Forwarded-For` or `CF-Connecting-IP` | Spoofing, Denial of service | The proxy trusts `CF-Connecting-IP` only from Cloudflare's published ranges; the API counts the last forwarded hop, the one the proxy appends (SR-7) | Yes |
| Flooding the sync endpoint (huge batches) | Denial of service | `SYNC_MAX_OPERATIONS` (500) per push, payload size limit at the proxy, per-user rate limit (SR-7) | Yes |
| Coin farming through back-dated logs | Tampering | Coins granted only when a period closes, by the server; retroactive edits create compensating transactions; coins per period capped (R18) | Yes |
| Faking focus time by editing `focused_seconds` | Tampering | `focused_seconds` is capped by `ended_at - started_at`; sessions longer than 24 h are rejected; only calendar-linked habits accept sessions; coins come from closed periods, never from a session directly | Yes |
| Tombstone replay to resurrect deleted data | Tampering | Deletes compared by `updated_at` like any edit; purged tombstones answer `not_found` and the client drops the entry | Yes |

### Calendar integration

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| OAuth code interception or CSRF on the callback | Spoofing, Tampering | Signed single-use `state` bound to the session, PKCE, exact redirect URI registration (SR-10) | Yes |
| Token theft from the database or backups | Information disclosure | Tokens encrypted at rest with a key outside the database (`CALENDAR_TOKEN_ENCRYPTION_KEY`), key versioning and rotation task; backups encrypted (SR-11) | Yes |
| Over-scoped permissions | Elevation | Only `calendar.calendarlist.readonly` and `calendar.events.readonly`; scopes stored and verified after exchange; a connection with write scopes is refused | Yes |
| Tokens leaked in logs or API responses | Information disclosure | Tokens never serialized or logged; structured logging with denylist of fields (SR-12) | Yes |
| Using Mikairo as a proxy to read someone else's calendar | Elevation | The connection belongs to the authenticated user; no endpoint reads a connection by id across users | Yes |
| Stale consent after the user revokes at Google | Spoofing | `invalid_grant` sets `reauth_required`; cached events deleted when the connection is removed | Yes |
| Calendar titles exposed to another device or user | Information disclosure | Same per-user scoping; cached events wiped from IndexedDB on logout | Yes |

### Health-adjacent and sensitive habit data

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| Inference of health conditions from habit titles and relapses by an insider or a breach | Information disclosure | Minimize what staff can see; encryption in transit and of backups; access audited; data classified as sensitive in the privacy policy (Law 1581 "datos sensibles") with explicit consent (`api/docs/privacy/privacy-requirements.md`) | Yes |
| Leaking in analytics or error tracking | Information disclosure | No third-party analytics in the app; error reports scrub titles, notes and emails (SR-12) | Yes |
| Export archive downloaded by someone else | Information disclosure | Signed, single-use, expiring download token; download requires the session; archive deleted after expiry | Yes |
| Residual data after account deletion | Information disclosure | Deletion job removes rows and files, revokes tokens; anonymized audit event only; backups age out per retention | Yes |
| Restoring someone else's account pending deletion (forged, replayed or fixated restore) | Spoofing, Elevation | A restore is offered only after valid credentials or a verified Google login, inside the grace period; the pending restore lives in the server session, never in a URL or response body, with the session key rotated when it is created; single use, 10 minutes, bound to the user and the deletion it was issued for; CSRF header and `SameSite=Lax` on the restore; rate limited (`account_restore`); `account_restore` audited (SR-5, SR-16) | Yes |
| Revealing that an account is pending deletion | Information disclosure | Only answered after the credentials are verified; a wrong password answers like any failed login and counts toward the lockout | Yes |

### Internal commercial API (Lúmina OS)

The only cross-user read path (`api/docs/reference/internal-commercial.md`, ADR 0015).
Lúmina OS is an internal system of the same controller, outside this trust
boundary: it reaches Nginx through Cloudflare like any client.

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| An outsider calls `/internal/` pretending to be Lúmina OS | Spoofing | On the shared VPS: the edge answers `404` on the public hostname, the namespace is served only on a private network to Lúmina OS (subnet allow-list) and Django requires the proxy hop header (ADR 0015 amendment); JWT client assertion with audience, issuer and scopes (SR-27, SR-29) | Yes |
| A stolen user session or CSRF token is used on the namespace | Spoofing, Elevation | Only the service authentication class is accepted there; test with a valid session (SR-27) | Yes |
| A captured request is replayed | Spoofing | 60 second lifetime and single-use `jti` in Redis, refused when Redis is down (SR-27) | Yes |
| A staging key reads production, or the reverse | Elevation | Only production serves the namespace; audience and issuer are `mikairo:prod` and `lumina-os:prod` (SR-29) | Yes |
| Habit, health-adjacent or personal data leaks through the namespace | Information disclosure | Allowlisted serializers and key-set tests; activity only as counts; no contact data for individual accounts (SR-28) | Yes |
| The namespace is advertised by a public schema | Information disclosure | Excluded from every schema; test (SR-29) | Yes |
| Lúmina OS (or an attacker with its key) floods the API | Denial of service | Edge and Nginx rate limits, `internal` throttle per `kid`, page cap, statement timeout (SR-29) | Yes |
| Account events are skipped or invented | Tampering | Events written in the same transaction as the change; gap-free sequence under an advisory lock; append-only table (ADR 0015) | Yes |
| Erased account data survives in the outbox | Information disclosure | Events carry no personal data; the tombstone keeps only the random id and the erasure time; retention prune (ADR 0015) | Yes |
| No trace of what Lúmina OS read | Repudiation | `InternalAccessLog` per request (SR-30) | Yes |
| The Lúmina OS signing key leaks | Spoofing | Read-only scopes; revocation by removing the `kid` from configuration; rotation with two keys; the caller must also be on the private network | Yes |

### Infrastructure and operations

| Threat | Category | Mitigation | MVP |
|---|---|---|---|
| Secrets committed to git | Information disclosure | gitleaks in CI, GitHub push protection, `.env` ignored, documentation forbids real values | Yes |
| Vulnerable dependencies | Elevation | `pip-audit`, `npm audit` or `pnpm audit`, CodeQL (informational) in CI | Yes |
| Container escape or lateral movement on the VPS | Elevation | Non-root containers, no Docker socket in app containers, database and Redis not exposed outside the Compose network, firewall allowing 80/443/SSH only (`deploy/docs/vps-hostinger.md`) | Yes |
| Admin panel exposed to the internet | Spoofing | Admin path only reachable from the VPS network (SSH tunnel); `is_staff` plus strong password | Yes |
| Backup loss or tampering | Repudiation, Denial of service | Daily encrypted PostgreSQL backups, off-VPS copy, restore rehearsal documented | Yes |
| Waitlist spam or abuse of the landing function | Denial of service, Tampering | Honeypot and minimum fill time, server validation, unique `(product, email)`, Vercel rate limits, no IP stored | Yes |
| Enumeration of waitlist emails | Information disclosure | A repeated email answers the same success as a new one | Yes |
| Email spoofing from the product domain | Spoofing | SPF, DKIM and DMARC on `PRODUCT_DOMAIN` through Brevo | Yes |
| Missing audit trail | Repudiation | `AuditLog` for security-relevant actions with hashed IP and user agent (SR-13) | Yes |
| Denial of service at the edge | Denial of service | Proxy rate limiting and body size limits; Celery queues isolated per kind so a flood of syncs does not block evaluations | Yes (basic) |

## Accepted risks (MVP)

- No server-side push means reminders depend on the device; a missed
  reminder is a product limitation, not a security issue.
- Single VPS: availability is best effort; no high availability in the MVP.
- Local notifications on iOS are not guaranteed; documented to users.

## Review cadence

This document is reviewed when: a new integration is added, the auth flow
changes, a new data category is stored, or before the first production
release. Each review adds a dated note in `CHANGELOG.md` of this repository.
