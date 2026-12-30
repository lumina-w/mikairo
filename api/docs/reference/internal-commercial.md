# Internal commercial API

Last updated: 20-12-2026

Mikairo's profile of the Lúmina W internal commercial API: the read-only
namespace Lúmina OS uses to read account and activity facts. The contract
and the rules are not defined here; they are the Internal Product Integration
Standard (LW-STD-IPI) 1.3.0 and its OpenAPI contract v1.1.0, vendored in
`api/contract/internal-commercial/v1/` from `@lumina-w/dev-standards`:

- Standard: `docs/internal-product-integration/standard.md`.
- Contract: `contracts/internal-commercial/v1/openapi.yaml` and `SHA256SUMS`.

This page only records the choices the standard leaves to each product.
Decision record: `api/docs/adr/0015-internal-commercial-integration-with-lumina-os.md`.
This namespace is separate from the public API of `conventions.md` and
`openapi.yaml`: none of the conventions of `conventions.md` (session
authentication, CSRF, `Idempotency-Key`, user scoping) apply to it, and none
of its paths appear in `openapi.yaml`.

## Contents

<!-- toc -->
- [Base URL and switch](#base-url-and-switch)
- [Capabilities](#capabilities)
- [Account mapping](#account-mapping)
  - [Paging and incremental sync](#paging-and-incremental-sync)
- [Events](#events)
- [Activity](#activity)
- [Security](#security)
- [Operations](#operations)
- [Configuration (names only)](#configuration-names-only)
<!-- tocstop -->

## Base URL and switch

- Production only: `http://mikairo-production-nginx:8081/internal/commercial/v1/`
  on the private network `luminaw-os-mikairo` (ADR 0015 amendment). The public
  hostname answers `404` under `/internal/`. Staging does not serve the
  namespace.
- `INTERNAL_COMMERCIAL_API_ENABLED` (default off). While off, every path of
  the namespace answers `404` with no body detail.

## Capabilities

`/meta` reports `product = mikairo`, `capabilities = [accounts, events,
activity, profile, plans, subscriptions, payments]`, `reporting_timezone = America/Bogota` and
`event_retention_days = 180`.

| Path | Scope | Served |
|---|---|---|
| `GET /meta`, `GET /health` | `commercial.meta:read` | Yes |
| `GET /accounts`, `GET /accounts/{account_id}` | `commercial.accounts:read` | Yes |
| `GET /events` | `commercial.events:read` | Yes |
| `GET /activity/daily` | `commercial.activity:read` | Yes |
| `GET /profile` | `commercial.meta:read` | Yes (built from the catalog `/technical` record, ADR 0017) |
| `GET /plans`, `GET /subscriptions` | `commercial.subscriptions:read` | Yes: plans from the catalog, one per paid interval; subscriptions empty until Mikairo charges (`selectors/billing.py`) |
| `GET /payments` | `commercial.payments:read` | Yes: empty until Mikairo charges |

`commercial.contacts:read` is never granted: Mikairo has only `individual`
accounts, which never expose contact data.

## Account mapping

| Contract field | Source |
|---|---|
| `id` | `User.id` |
| `account_type` | `individual` |
| `status` | `active` (`is_active` and no `deleted_at`), `deleted` (`deleted_at` set, purge pending), `suspended` (`is_active` false and no `deleted_at`) |
| `created_at` | `User.created_at` |
| `updated_at` | `User.updated_at`, so it also moves when a field outside the contract changes |
| `deleted_at` | `User.deleted_at` |
| `erased` | `true` only for a `CommercialTombstone`; every other descriptive field is then `null` |
| `country`, `acquisition`, `contact`, `display_name` | always `null`: Mikairo does not collect them for this purpose, and `null` means unknown, never zero or empty |
| `members_count` | `1` |
| `current_plan_code` | `free` |
| `current_subscription_status` | `free` |

`GET /accounts` lists accounts that still have a `User` row (with
`include_deleted=true`, also those pending purge). Erased accounts are not
listed: they appear only through `GET /accounts/{account_id}`, which answers
the tombstone, and through the `account.erased` event. A consumer reconciling
its replica asks for the detail of every account the list no longer returns.

### Paging and incremental sync

- Order `(updated_at, id)`, backed by the index `user_updated_at_id_idx`. The
  opaque cursor holds the last pair, so accounts that share an `updated_at`
  are never skipped or repeated across a page boundary.
- `limit` 1 to 500 (default 100). A malformed `limit`, cursor, `updated_since`
  or date answers `400` (`invalid_parameter` or `invalid_cursor`).
- An account changed during a walk moves past the cursor and comes back on a
  later page with its newest state.
- Known limitation: a row whose transaction commits after a later-stamped row
  was read can be missed by `updated_since`. The gap-free event feed and the
  daily full reconciliation in Lúmina OS cover it.
- Measured on 50 000 synthetic users (PostgreSQL 16): about 0.5 to 1 ms per
  page with the index, against 22 to 27 ms without it; the query count per
  page does not depend on `limit`.

## Events

| Event | When | `data` |
|---|---|---|
| `account.created` | Registration (account row created) | Account snapshot |
| `account.updated` | Cancelled deletion (`deleted` to `active`), staff deactivation or reactivation | Account snapshot plus `previous.status` |
| `account.deleted` | Deletion requested (`DELETE /me`) | Account snapshot |
| `account.erased` | Purge after `purge_after` | Empty |

At go-live, one `account.created` with `data.synthetic = true` per existing,
non-erased account. `sequence` is gap-free in commit order (ADR 0015, same
technique as ADR 0013).

## Activity

One `ActivityDaily` row per day, cut at `America/Bogota`, computed by
`snapshot_daily_activity` (`api/docs/architecture/background-jobs.md`).

| Field | Definition |
|---|---|
| `registered_users` | Users with no `deleted_at` at the end of the day |
| `new_users` | Users created that day |
| `active_users_1d`, `_7d`, `_30d` | Distinct users with a qualifying action in the day or in the 7 or 30 days ending that day |
| `active_accounts_30d` | Same as `active_users_30d` (one user per account) |

Qualifying actions: a `HabitLog` created or edited by the user, a
`FocusSession` completed. A login alone does not qualify.

| Feature key | `active_accounts_30d` counts users with | `events_1d` counts |
|---|---|---|
| `habits` | a `HabitLog` created or edited in 30 days | `HabitLog` rows created that day |
| `focus` | a completed `FocusSession` in 30 days | sessions completed that day |
| `calendar` | an active `CalendarConnection` at the end of the day | connections created that day |
| `gamification` | a `CoinTransaction` with reason `freeze_purchase` in 30 days | such transactions that day |

## Security

SR-27 to SR-30 (`api/docs/security/security-requirements.md`) and the "Internal
commercial API" section of `api/docs/security/threat-model.md`. In short: a private
Nginx server on port 8081, published on no host port, that allows only the
private network's subnet and denies its gateway (the VPS host), with its own
rate limit and a hop header Django requires; then a JWT client assertion from
Lúmina OS (audience `mikairo:prod`), scopes, a single-use `jti` and an
`InternalAccessLog` row per request.

## Operations

`python manage.py internal_api_report --hours 24 --slow-ms 1000` prints, as
JSON from `InternalAccessLog`, the volume, error rate, `401`, `403`, `429`
and `5xx` counts, p50 and p95 latency, the slowest requests and counts per
key and path. It exits 1 on an anomaly (any `5xx`, `429`, slow request or
request without a valid key, or 10 or more authentication failures), so a
scheduled run can alert. With no traffic, rates are `null`, not zero.

## Configuration (names only)

| Variable | Purpose |
|---|---|
| `INTERNAL_COMMERCIAL_API_ENABLED` | Feature flag, default off |
| `INTERNAL_COMMERCIAL_PUBLIC_KEYS` | Lúmina OS verification keys by `kid` (JSON), at least two during a rotation |
| `INTERNAL_COMMERCIAL_AUDIENCE` | `mikairo:prod` |
| `INTERNAL_COMMERCIAL_ISSUER` | `lumina-os:prod` |
| `INTERNAL_COMMERCIAL_EDGE` | `private-network` on the shared VPS; `cloudflare-access` (default) off it |
| `INTERNAL_NETWORK`, `INTERNAL_SUBNET`, `INTERNAL_GATEWAY` | Deploy variables: `luminaw-os-mikairo`, `172.30.50.0/24` and its gateway (usually `172.30.50.1`), set together |
| `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` | `cloudflare-access` mode only: verification of the Access assertion |
