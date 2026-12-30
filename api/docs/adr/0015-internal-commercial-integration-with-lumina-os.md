# 0015. Internal commercial integration with Lúmina OS

- Status: Accepted (owner decision, 01-12-2026); amended 02-12-2026 (see "Amendment")
- Date: 01-12-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
- [Amendment (02-12-2026, owner decision)](#amendment-02-12-2026-owner-decision)
<!-- tocstop -->

## Context

Lúmina W centralizes the commercial and operational facts of its products
(accounts, subscriptions, payments, activity, churn) in Lúmina OS, its
internal back-office. The rules every product follows are the Internal
Product Integration Standard (LW-STD-IPI) 1.0.0 and its OpenAPI contract
v1.0.0, both in `@lumina-w/dev-standards` at tag `v0.7.1`
(`docs/internal-product-integration/` and
`contracts/internal-commercial/v1/`). Mikairo is the pilot product (owner
decision, 01-12-2026).

Mikairo has no plans, subscriptions or payments (billing is Phase 3 and
later), so the pilot covers only the mandatory capabilities: `accounts`,
`events` and `activity`. Its data is health-adjacent (SR-15), its accounts
are hard-purged after the grace period (MVP item 15), and today it has no
machine-to-machine authentication and no history of account lifecycle
changes.

ADR 0009 keeps everything outside `/docs/product/mvp-scope.md` out of
construction. This integration adds no end-user behavior; it is an
operational requirement of the company, and the owner added it to the MVP
scope as item 16.

## Decision

Mikairo implements LW-STD-IPI 1.0.0 with this profile:

- **Capabilities:** `accounts`, `events`, `activity`. `GET /plans`,
  `/subscriptions` and `/payments` answer `404 capability_not_supported`.
- **Namespace:** `/internal/commercial/v1/` on the app origin, served by a
  new `commercial` app, behind the feature flag
  `INTERNAL_COMMERCIAL_API_ENABLED` (off by default; the namespace answers
  `404` while it is off). It is excluded from the public schema and from the
  contract test of `api/openapi.yaml`; it has its own contract test against a
  byte-identical copy of the standard's contract in
  `mikairo-back/contract/internal-commercial/v1/` with `SHA256SUMS`.
- **Account mapping:** one account per `User`. `account_type` is
  `individual`, `members_count` is `1`, `id` is `User.id` (a random UUID,
  never derived from personal data), `current_plan_code` is `free`,
  `current_subscription_status` is `free`, `country` and `acquisition` are
  `null`. `status` is `active` when `is_active` and no `deleted_at`,
  `deleted` while a deletion is pending (`deleted_at` set), `suspended` when
  staff deactivated the account. No email, name, timezone, locale or any
  habit, log, focus, calendar or coin data ever leaves the product.
- **Events:** `account.created` (registration), `account.updated` (status
  change other than the ones below, including a cancelled deletion, with
  `previous.status`), `account.deleted` (deletion requested), and
  `account.erased` (purge). They are written by the `commercial` service in
  the same database transaction as the change, through `pre_save`,
  `post_save` and `post_delete` signals on `User` registered by
  `commercial`, so `accounts` does not import `commercial`.
- **Gap-free cursor:** `CommercialEvent.sequence` comes from its own
  PostgreSQL sequence. Writers take a transaction-level advisory lock with a
  key distinct from the sync lock of ADR 0013 before allocating it, and
  readers return only events up to the committed watermark, the same
  technique as ADR 0013. Account events are rare, so contention is
  negligible and the sync pull is not affected.
- **Erasure:** the purge writes `account.erased` and a `CommercialTombstone`
  (account id, erasure time) in the same transaction that deletes the user.
  `GET /accounts/{id}` answers the tombstone (`erased: true`) for erased
  accounts. No other data of the account survives.
- **Activity:** a daily task computes `ActivityDaily` for the previous day,
  cut at `America/Bogota` (`reporting_timezone` in `/meta`). Qualifying
  actions: a `HabitLog` created or edited by the user, and a `FocusSession`
  completed. A login alone does not qualify. Feature keys: `habits`, `focus`,
  `calendar` (active `CalendarConnection`), `imports` (confirmed
  `ImportJob`), `gamification` (`CoinTransaction` with reason
  `streak_freeze_purchase`). Only counts are stored and served.
- **Authentication:** a JWT client assertion signed by Lúmina OS (EdDSA or
  ES256), verified with public keys from configuration
  (`INTERNAL_COMMERCIAL_PUBLIC_KEYS`, at least two `kid` supported),
  audience `mikairo:<environment>`, issuer `lumina-os:<environment>`,
  lifetime of 60 seconds at most, single-use `jti` cached in Redis. If Redis
  is unavailable the request is refused (fail closed). Sessions and CSRF are
  not accepted on the namespace.
- **Edge layer:** Cloudflare Access service token on `/internal/*` of
  `APP_DOMAIN` and `STAGING_APP_DOMAIN`. Nginx has a dedicated
  `location /internal/` that only accepts Cloudflare's published ranges,
  requires the `Cf-Access-Jwt-Assertion` header, applies its own `limit_req`
  zone and never falls through to the PWA; the application verifies that
  assertion against the Access application audience
  (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`) before the service assertion.
- **Audit:** every internal request writes an `InternalAccessLog` row (`kid`,
  hashed `jti`, scope, path, status, record count, latency), kept 1 year. It
  never stores tokens.
- **Retention:** `CommercialEvent` 180 days (the standard asks for at least
  90), `CommercialTombstone` 24 months, `ActivityDaily` 25 months,
  `InternalAccessLog` 1 year. At go-live one synthetic `account.created`
  event is written per existing, non-erased account (`data.synthetic =
  true`).

## Consequences

- Lúmina OS can count registered, active and deleted accounts and DAU, WAU
  and MAU of Mikairo without receiving any personal or health data.
- Account lifecycle history starts at go-live; earlier deletions are not
  recoverable.
- New entities `CommercialEvent`, `CommercialTombstone`, `ActivityDaily` and
  `InternalAccessLog`; new tasks `snapshot_daily_activity` and
  `prune_commercial_data`; new requirements SR-27 to SR-30; a new purpose in
  the privacy policy that must be published before the namespace is enabled
  in production.
- Paid plans (Phase 3) will add the billing capabilities of the same
  contract; this ADR does not design them.

## Alternatives considered

- Expose an HMAC of the user id (like `AuditLog.user_ref`) as the account id:
  rejected, it needs a reverse lookup for `GET /accounts/{id}` and the user
  UUID is already random and carries no personal data.
- Reuse the sync lock of ADR 0013 for the outbox: rejected, it would
  serialize account events with every sync write for no benefit.
- Compute activity on request: rejected, a 92-day range of 30-day windows is
  too expensive to compute per call.
- Push events from Mikairo to Lúmina OS: rejected by the standard (ADR-002 of
  LW-STD-IPI); Lúmina OS pulls.

## Amendment (02-12-2026, owner decision)

LW-STD-IPI 1.1.0 (ADR-013 in `@lumina-w/dev-standards`): Lúmina OS now runs
on the same VPS as Mikairo, behind the shared edge, and Mikairo's DNS is not
behind Cloudflare, so Cloudflare Access cannot be the edge layer. It replaces
the **Edge layer** decision above:

- **Edge layer:** the private Docker network `luminaw-os-mikairo`
  (172.30.50.0/24), created by root, joined only by Lúmina OS production
  (`web`, `sync`) and Mikairo's production proxy. The proxy serves
  `/internal/` on port 8081 (`deploy/nginx/templates/30-internal.conf.template`
  in mikairo-back) only to that subnet, which is never trusted for `X-Real-IP`,
  sets `Host` to `APP_DOMAIN` and adds `X-Kairo-Internal-Hop: 1`. With
  `INTERNAL_COMMERCIAL_EDGE=private-network`, Django refuses any internal
  request without that header; every public location clears it. The shared
  edge answers `404` to `/internal/` on the public hostname. Traffic on that
  network never leaves the host, so it is plain HTTP; the service assertion
  stays mandatory.
- **Production only:** the internal API runs only between production
  environments. Staging keeps `INTERNAL_COMMERCIAL_API_ENABLED` off and has no
  private network. The contract test runs in CI.
- The Cloudflare Access mode (`INTERNAL_COMMERCIAL_EDGE=cloudflare-access`,
  the default) stays in the code for a deployment off the VPS.
