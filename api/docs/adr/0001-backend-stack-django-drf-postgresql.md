# 0001. Backend stack: Django, Django REST Framework, PostgreSQL

- Status: Accepted
- Date: 09-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

Mikairo needs a multi-user REST API with strict per-user isolation, rich
business rules evaluated on a schedule, OAuth integrations, bilingual
server-generated text and a team of one developer who already runs a Django
product in production at Lúmina W.

## Decision

Django with Django REST Framework on PostgreSQL. UUID primary keys, services
layer for rules, DRF ViewSets with routers, PostgreSQL as the only database.

## Consequences

- One mature framework covers ORM, migrations, auth primitives, admin,
  translations (`gettext`) and a well-known security baseline.
- The operational knowledge from the existing Lúmina W Django deployment
  (Docker, gunicorn, migrations in deploy, backups) transfers directly.
- PostgreSQL gives transactional integrity for coin grants and period
  evaluations, JSON columns for snapshots and robust date handling; a single
  database keeps the VPS simple.
- Python is slower than compiled alternatives, irrelevant at the MVP's scale.

## Alternatives considered

- FastAPI + SQLAlchemy: lighter and async, but no admin, no built-in
  translations, no equivalent of django-allauth; more glue for one developer.
- Node (NestJS): would unify the language with the frontend, but the team's
  backend and security experience is in Django.
- Supabase or another BaaS: fast start, but the rules engine (periods,
  streaks, coins) and the calendar sync need a real backend anyway.
