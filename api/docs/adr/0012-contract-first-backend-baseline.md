# 0012. Contract-first API and backend baseline

- Status: Accepted (owner approval, 09-11-2026)
- Date: 09-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

The build phase of `mikairo-back` starts from a brief that fixes the stack, the
app layout, the endpoints and the rules of the MVP. The frontend consumes the
API exactly as documented, so the contract has to be closed and approved
before any code, and the backend has to prove in CI that it still matches.
Several earlier documents (field names, app names, sync scope, gamification
rules) differ from the brief; the brief wins.

## Decision

- **Contract first.** `api/openapi.yaml` (OpenAPI 3.1) is the single
  source of truth. `mikairo-back` generates its schema with drf-spectacular and a
  test fails when the generated schema differs from the approved file. The
  django-allauth headless endpoints are documented but excluded from that
  test, because they are not DRF views and keep allauth's response envelope.
- **Stack for the build phase.** Python 3.12, Django 5.x, DRF, PostgreSQL 16,
  Redis 7, Celery with celery-beat; `django-environ` settings split into
  `base`, `local`, `test`, `production`; django-allauth headless with email
  and Google; django-anymail with Brevo; Argon2id; django-cors-headers;
  django-filter; `cryptography` `MultiFernet` for OAuth tokens. Quality: ruff,
  mypy with django-stubs, pytest, pytest-django, factory_boy, coverage (85 %
  minimum on `services/` and `selectors/`), pip-audit, bandit, pre-commit.
  Docker: multi-stage image, non-root user, Compose with `api`, `worker`,
  `beat`, `postgres`, `redis` and healthchecks.
- **Apps.** `core`, `accounts`, `categories`, `habits`, `tracking`, `focus`,
  `integrations`, `gamification`, `notifications`, `reports`, `imports`, with
  `services/` and `selectors/` packages (`/docs/architecture/backend-modules.md`).
  This replaces the earlier `logs`, `sessions` and `sync` apps.
- **Client ids.** `HabitLog` and `FocusSession` use the client-generated UUID
  as their primary key, refining ADR 0003 (no separate `client_id`).
- **Sync scope.** `/sync/push` carries only logs and sessions; the other user
  entities are edited online and reach the device through `/sync/pull`.
- **Pagination.** Cursor for large lists, page number for small ones, both
  with DRF's envelopes, so the generated schema matches the contract without
  custom pagination classes.

## Consequences

- Any endpoint change starts in `mikairo-docs` and reaches `mikairo-back` and
  `mikairo-front` through the same file; drift fails CI.
- The auth endpoints follow allauth's specification and versioning; upgrading
  allauth requires checking its headless changelog against
  `api/docs/reference/endpoints.md`.
- Offline editing of categories and habits is not available in the MVP; the
  frontend documents which actions need the connection.
- Python 3.12 differs from the version other Lúmina W backends use; the
  shared CI workflow must be called with that version.

## Alternatives considered

- Code first (generate the contract from the implementation): faster to
  start, but the frontend would follow whatever the code does, and the
  approval step the brief requires would not exist.
- Thin DRF wrappers around allauth so every endpoint is RFC 9457: one error
  format, but it reimplements headless flows (pending states, provider
  redirects, reauthentication) and loses allauth's tested behavior.
- A separate `client_id` column next to a server id: keeps server-controlled
  keys, but adds a second identifier to every sync path for no gain once ids
  are UUIDs scoped by user.
