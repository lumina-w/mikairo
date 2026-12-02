# Internal commercial API

Last updated: 01-12-2026

Mikairo's profile of the Lúmina W internal commercial API: the read-only
namespace Lúmina OS uses to read account and activity facts. The contract
and the rules are not defined here; they are the Internal Product Integration
Standard (LW-STD-IPI) 1.0.0 and its OpenAPI contract v1.0.0 in
`@lumina-w/dev-standards` at tag `v0.7.1`:

- Standard: `docs/internal-product-integration/standard.md`.
- Contract: `contracts/internal-commercial/v1/openapi.yaml` and `SHA256SUMS`.

This page only records the choices the standard leaves to each product.
Decision record: `../adr/0015-internal-commercial-integration-with-lumina-os.md`.
This namespace is separate from the public API of `README.md` and
`openapi.yaml`: none of the conventions of `README.md` (session
authentication, CSRF, `Idempotency-Key`, user scoping) apply to it, and none
of its paths appear in `openapi.yaml`.

## Base URL and switch

- Production only: `http://mikairo-production-nginx:8081/internal/commercial/v1/`
  on the private network `luminaw-os-mikairo` (ADR 0015 amendment). The public
  hostname answers `404` under `/internal/`. Staging does not serve the
  namespace.
- `INTERNAL_COMMERCIAL_API_ENABLED` (default off). While off, every path of
  the namespace answers `404` with no body detail.

## Capabilities

`/meta` reports `product = mikairo`, `capabilities = [accounts, events,
activity]`, `reporting_timezone = America/Bogota` and
`event_retention_days = 180`.

| Path | Scope | Served |
|---|---|---|
| `GET /meta`, `GET /health` | `commercial.meta:read` | Yes |
| `GET /accounts`, `GET /accounts/{account_id}` | `commercial.accounts:read` | Yes |
| `GET /events` | `commercial.events:read` | Yes |
| `GET /activity/daily` | `commercial.activity:read` | Yes |
| `GET /plans`, `GET /subscriptions`, `GET /payments` | | No: `404 capability_not_supported` |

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

`GET /accounts` lists accounts that still have a `User` row (with
`include_deleted=true`, also those pending purge). Erased accounts are not
listed: they appear only through `GET /accounts/{account_id}`, which answers
the tombstone, and through the `account.erased` event. A consumer reconciling
its replica asks for the detail of every account the list no longer returns.
| `country`, `acquisition`, `contact`, `display_name` | always `null` |
| `members_count` | `1` |
| `current_plan_code` | `free` |
| `current_subscription_status` | `free` |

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
`snapshot_daily_activity` (`../architecture/background-jobs.md`).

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
| `imports` | a confirmed `ImportJob` in 30 days | jobs confirmed that day |
| `gamification` | a `CoinTransaction` with reason `streak_freeze_purchase` in 30 days | such transactions that day |

## Security

SR-27 to SR-30 (`../security/security-requirements.md`) and the "Internal
commercial API" section of `../security/threat-model.md`. In short: Cloudflare
Access service token at the edge, a dedicated Nginx location restricted to
Cloudflare's ranges with its own rate limit, then a JWT client assertion
from Lúmina OS (audience `mikairo:<environment>`), scopes, a single-use `jti`
and an `InternalAccessLog` row per request.

## Configuration (names only)

| Variable | Purpose |
|---|---|
| `INTERNAL_COMMERCIAL_API_ENABLED` | Feature flag, default off |
| `INTERNAL_COMMERCIAL_PUBLIC_KEYS` | Lúmina OS verification keys by `kid` (JSON), at least two during a rotation |
| `INTERNAL_COMMERCIAL_AUDIENCE` | `mikairo:prod` |
| `INTERNAL_COMMERCIAL_ISSUER` | `lumina-os:prod` |
| `INTERNAL_COMMERCIAL_EDGE` | `private-network` on the shared VPS; `cloudflare-access` (default) off it |
| `INTERNAL_NETWORK`, `INTERNAL_SUBNET` | Deploy variables: `luminaw-os-mikairo`, `172.30.50.0/24` |
| `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD` | `cloudflare-access` mode only: verification of the Access assertion |
