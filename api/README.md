# Mi Kairo API

The REST API and background jobs of Mi Kairo, the habit tracking PWA by
Lúmina W. It owns every business rule: the PWA, the landing and the guide only
read and write through it. Product-wide values (name, domains, contact) live
in [`docs/VARIABLES.md`](docs/VARIABLES.md); the product name in code always
comes from the `APP_NAME` setting.

**Status: first beta (contract `1.0.0-beta.1`).** Every MVP module is built
and every operation of the contract is served. What is still open:
[`ROADMAP.md`](../ROADMAP.md).

## Contents

<!-- toc -->
- [Stack](#stack)
- [Layers](#layers)
- [Apps](#apps)
- [Quick start](#quick-start)
- [Commands](#commands)
- [Contract and reference](#contract-and-reference)
- [Security](#security)
- [Documentation](#documentation)
<!-- tocstop -->

## Stack

Python 3.15, Django 5.2, Django REST Framework, django-allauth (headless),
drf-spectacular, Celery with Redis, PostgreSQL. Dependencies are pinned in
[`pyproject.toml`](pyproject.toml) and locked in [`uv.lock`](uv.lock).

## Layers

Django's model, view and template split, read as MVC:

| Layer | Where | Rule |
|---|---|---|
| Model | `<app>/models.py` | Tables, constraints and invariants that belong to one row. UUID primary keys. |
| Representation | `<app>/serializers.py` | Input and output shapes; writable fields are whitelisted, `user` never comes from the body. |
| Controller | `<app>/views.py` | Thin: authenticate, look up the caller's own object (another user's answers 404), validate, call a service, serialize. |
| Business rules | `<app>/services/` | Every write and rule. Celery tasks call services too. |
| Reads | `<app>/selectors/` | Queries beyond a filtered queryset (stats, calendars, reports). |

Shared building blocks live in `core`: problem details (`errors.ApiError`),
owner scoping, pagination, idempotency keys, staleness checks, the audit log,
token encryption (MultiFernet), the sync `change_seq` and the registry of
export sections, deletion hooks and daily cleaners. A new app uses them.

## Apps

| App | Owns |
|---|---|
| `core` | Health, enums, problem details, shared building blocks, the served reference |
| `accounts` | User, profile, onboarding answers, privacy consent, data export, account deletion and restore |
| `categories` | The life area tree (areas, categories, subcategories) and labels |
| `habits` | Habits, rule versions, horizons, reminders |
| `tracking` | Logs, Today, Week, calendar views, stats, stopwatch, period evaluation, streaks, milestones, offline sync |
| `vision` | The year's vision, objectives with their values and images, checkpoints, the board and the quarterly review |
| `plans` | The action plans of a checkpoint or a goal: tasks, weekly routine and savings |
| `goals` | SMART goals, metrics and readings, goal closing |
| `integrations` | Google Calendar connection, calendars, series and events (read only) |
| `focus` | Focus presets, sessions, session plans and the calendar habit backlog |
| `gamification` | Wallet, coins, streak freezes, goal locks, the shop |
| `notifications` | In-app notifications and milestone notices |
| `reports` | Weekly, monthly and quarterly reports |
| `catalog` | Public product catalog (`/api/v1/public/*`) and its internal management API |
| `commercial` | Internal API for Lúmina OS (`/internal/commercial/v1/`) |

## Quick start

From the repository root (every command runs in the `api` dev image; nothing
installs on the host):

```bash
cp .env.example .env.local
pnpm run setup
pnpm run dev
```

The API answers on `http://api.mikairo.localhost:8000/api/v1/health`.

## Commands

| What | Command |
|---|---|
| Tests | `pnpm --filter api run test` (pytest on the local PostgreSQL and Redis) |
| Tests with the coverage gate | `pnpm --filter api run test:coverage` (85% on `*/services/*` and `*/selectors/*`) |
| Lint | `pnpm --filter api run lint` (ruff, `manage.py check`, bandit) |
| Format | `pnpm --filter api run format:check` (black) |
| Types | `pnpm --filter api run typecheck` (mypy) |
| Pending migrations | `pnpm run db:check` |
| Contract | `pnpm run api:openapi:check`, then `pnpm run web:types` |
| Translations | `pnpm --filter api run i18n` (es and en; the `.mo` files are committed) |
| Dependency audit | `pnpm --filter api run audit` (pip-audit of `uv.lock`) |
| Initial product catalog | `pnpm --filter api run db:seed` (`manage.py seed_catalog`, idempotent, ADR 0016) |
| Any management command | `pnpm --filter api run manage <command>` |

## Contract and reference

[`openapi.yaml`](openapi.yaml) is the approved contract and its only copy. A
new or changed endpoint updates it and
[`docs/reference/endpoints.md`](docs/reference/endpoints.md) first;
`core/tests/test_contract.py` fails when the served schema drifts from it.
The served reference is for `is_staff` sessions only, with self-hosted
assets: `/api/v1/schema/`, `/api/v1/docs/` (Swagger UI) and `/api/v1/redoc/`.
Details: [`docs/api.md`](docs/api.md).

## Security

Session authentication with CSRF, `httpOnly` cookies, a sliding 30 day idle
timeout and a 180 day absolute lifetime. Every queryset is scoped to the
caller: `core/tests/test_route_protection.py` proves that every route refuses
an anonymous caller (except the public allowlist) and
`core/tests/test_object_scoping.py` that every `{id}` route answers 404 for
another user's object. OAuth tokens are encrypted at rest and never
serialized or logged. Errors are RFC 9457 problem details. Requirements and
threat model: [`docs/security/`](docs/security/) and
[`docs/security.md`](docs/security.md).

## Documentation

| Document | Content |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Apps, layers, conventions |
| [`docs/environment.md`](docs/environment.md) | Environment variables |
| [`docs/product/`](docs/product/) | MVP scope and business rules |
| [`docs/flows/`](docs/flows/) | One document per product flow |
| [`docs/data-model/erd.md`](docs/data-model/erd.md) | Data model |
| [`docs/adr/`](docs/adr/) | Architecture decision records |
| [`docs/quality/`](docs/quality/) | Testing strategy and definition of done |
| [`CHANGELOG.md`](CHANGELOG.md) | Changes per release |
