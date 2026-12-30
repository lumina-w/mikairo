# 0004. Celery and Redis for background jobs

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

Several behaviors happen on a schedule or asynchronously: calendar sync every
15 minutes, period evaluation after each user's local midnight, weekly report
generation, milestones and archive, exports, deletions, emails.

## Decision

Celery workers with Redis as broker and result backend, Celery Beat with the
database scheduler for periodic tasks, timezone-bucketed fan-out for
per-user evaluations. Redis also backs DRF throttling counters.

## Consequences

- Proven combination already operated by the team; tasks are plain Python
  calling the services layer, so rules stay in one place.
- Redis is a single extra container with low resource needs; it holds no
  durable user data.
- Idempotent task design is required (unique keys on evaluations, coins and
  milestones) because retries and overlaps happen.

## Alternatives considered

- Cron inside the API container running management commands: no retries, no
  concurrency control, harder to observe.
- Django-Q or Huey: lighter, but Celery Beat's database scheduler and the
  existing knowledge win.
- A managed queue (SQS, Cloud Tasks): the stack runs on one VPS by decision
  (ADR 0007).
