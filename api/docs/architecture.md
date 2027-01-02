# Backend architecture

Last updated: 20-12-2026

Backend view of the Mikairo architecture. The canonical documents are
`api/docs/architecture/backend-modules.md` (apps and
responsibilities), `api/docs/architecture/overview.md`,
`api/docs/architecture/background-jobs.md`, `api/docs/architecture/offline-sync.md`,
`api/docs/architecture/calendar-integration.md`,
`api/docs/architecture/sessions-module.md`, `api/docs/data-model/erd.md` and ADR 0012.
This file adds the repository layout and the coding conventions; when the two
disagree, the canonical documents win and this file is fixed.

## Contents

<!-- toc -->
- [Repository layout](#repository-layout)
- [Apps](#apps)
- [Layers](#layers)
- [Shared building blocks (`core`)](#shared-building-blocks-core)
- [Evaluation engine (`tracking/services/evaluation.py`)](#evaluation-engine-trackingservicesevaluationpy)
- [Archived habits (`habits.HabitArchivedRange`, ADR 0019 section 5)](#archived-habits-habitshabitarchivedrange-adr-0019-section-5)
- [Read models of the views (`tracking/selectors/views.py`)](#read-models-of-the-views-trackingselectorsviewspy)
- [Conventions](#conventions)
- [What is not built here in the MVP](#what-is-not-built-here-in-the-mvp)
<!-- tocstop -->

## Repository layout

```
mikairo/               # the monorepo; web/, ui/, page/ and docs/ are the other components
  compose.yml          # local stack: api, worker, beat, web, db (PostgreSQL), redis, mailpit; ui, page and docs under profiles
  deploy/              # VPS stack (compose, nginx), deploy, backup, restore, certificate scripts (deploy/DEPLOYMENT.md)
  api/
    Dockerfile         # multi-stage (uv), built from the repository root, non-root (uid 10001), healthcheck on /api/v1/health
    manage.py
    pyproject.toml     # dependencies (uv) and ruff, black, mypy, pytest, coverage, bandit configuration
    uv.lock            # the only lockfile, hashed
    openapi.yaml       # the approved OpenAPI contract (api/docs/api.md)
    contract/          # contracts vendored from engineering-standards (catalog, internal-commercial)
    config/            # settings (base, local, test, ci alias, production), urls, celery, wsgi, asgi
    core/              # shared building blocks (below), AuditLog, IdempotencyRecord, /health, /meta/enums
    accounts/          # User, DataExport, allauth adapters and signup form, /me, export, deletion
    categories/        # LifeArea, LifeCategory, Subcategory, UnitSuggestion, Label
    habits/            # Habit, HabitConfigVersion, HabitHorizon, HabitStreak, HabitArchivedRange, HabitCalendarDay, Reminder; validation and R6 scheduling
    vision/            # Vision, Objective, Checkpoint; values, images, planning window
    plans/             # TaskStage, Task, Routine, RoutineMark, SavingsPlan, SavingsMovement: the action plans of a checkpoint or a goal
    goals/             # Goal, GoalMetric, MetricReading; progress, closing, lock
    tracking/          # HabitLog, PeriodResult, Milestone, StopwatchRun; evaluation, logs, stats, Today/Week/Calendar, sync
    integrations/      # Google Calendar connection, sources, series, instances; OAuth with PKCE, sync
    focus/             # FocusPreset, FocusSession, BacklogStage, BacklogItem, SessionPlanItem; preconditions (R15), midnight split (R16)
    gamification/      # CoinTransaction, StreakFreeze, GoalLock; coins per period (R18), freezes (R19)
    notifications/     # Notification; milestone, lost streak, goal, horizon, vision, calendar and report notices
    reports/           # Report (R11, R29): weekly, monthly, quarterly and yearly reports and the live preview
    commercial/        # Internal commercial API for Lúmina OS (/internal/commercial/v1/)
    catalog/           # Public product catalog (/api/v1/public/*) and internal Lúmina OS management (/internal/catalog/v1/)
    locale/            # es, en (.po and compiled .mo)
    conftest.py        # shared pytest fixtures
  docs/
  .github/workflows/   # thin callers of lumina-w/agents plus the quality job
```

Every MVP app is built.

## Apps

| App | Owns | Business rules | Status |
|---|---|---|---|
| `core` | `AuditLog`, `IdempotencyRecord`, `SyncTombstone`, shared base classes | Conventions | Built |
| `accounts` | `User`, `DataExport` | R1, R12, privacy | Built |
| `categories` | `LifeArea`, `LifeCategory`, `Subcategory`, `UnitSuggestion`, `Label` | R21 to R25 | Built |
| `habits` | `Habit`, `HabitConfigVersion`, `HabitHorizon`, `HabitStreak`, `HabitArchivedRange`, `HabitCalendarDay`, `Reminder` | R2, R6, R7, R8, R14, R26 | Built |
| `vision` | `Vision`, `Objective`, `ObjectiveReading`, `VisionImage`, `Checkpoint` (flow 21), `ObjectiveReview` (flow 25) | R32 to R34, R38 | Built |
| `plans` | `TaskStage`, `Task` (flow 22), `Routine`, `RoutineMark` (flow 23), `SavingsPlan`, `SavingsMovement` (flow 24) | R35 to R37 | Built |
| `goals` | `Goal`, `GoalMetric`, `MetricReading`; progress, closing with goal coins and the horizon lock (flows 13 and 14) | R18, R24, R26 | Built |
| `tracking` | `HabitLog`, `PeriodResult`, `Milestone`, `StopwatchRun`; aggregated views and sync | R1 to R5, R8, R9, R10, R13, R28 | Built |
| `focus` | `FocusPreset`, `FocusSession`, `BacklogStage`, `BacklogItem`, `SessionPlanItem` | R15, R16, R27 | Built |
| `integrations` | `CalendarConnection`, `CalendarSource`, `CalendarEventSeries`, `CalendarEventInstance` | R14, R17 | Built |
| `gamification` | `CoinTransaction`, `StreakFreeze`, `GoalLock` | R18, R19 | Built |
| `notifications` | `Notification` | | Built |
| `reports` | `Report` (week, month, quarter, year), builder and live preview | R11, R17, R29 | Built |
| `commercial` | `CommercialEvent`, `CommercialTombstone`, `ActivityDaily`, `InternalAccessLog`; account lifecycle outbox from `User` signals, daily activity counts and the internal API `/internal/commercial/v1/` for Lúmina OS (plans from the catalog, one per paid interval; subscriptions and payments empty until Mikairo charges, `selectors/billing.py`), which serves account-level data only for accounts that accepted the policy version naming the purpose (`selectors/consent.py`) (contract in `contract/internal-commercial/`) | ADR 0015 | Built, off by default |
| `catalog` | `ProductProfile`, `ProductTechnicalProfile` (status and technical map, `/internal/catalog/v1/technical`, ADR 0017), `CatalogFeature`, `CatalogPlan`, `CatalogPlanPrice`, `CatalogPlanFeature`, `CatalogFaq`, `CatalogIdempotencyRecord`, `CatalogChangeLog`; public read API `/api/v1/public/*` (ETag, bilingual) and internal Lúmina OS management `/internal/catalog/v1/` with debounced deploy-hook webhooks (`contract/catalog/v1/`) | ADR 0016, 0017 | Built (internal write off by default) |

## Layers

```mermaid
flowchart LR
    Request --> View[views.py<br/>permissions, user scope]
    View --> Serializer[serializers.py<br/>validation, field whitelist]
    View --> Service[services/<br/>business rules, transactions]
    Task[tasks.py<br/>Celery] --> Service
    Service --> Model[models.py]
    View --> Selector[selectors/<br/>read queries]
    Selector --> Model
```

- Views: DRF views and ViewSets; `extend_schema` with the contract's
  `operationId`; every queryset filtered by `request.user` (another user's
  object answers 404).
- Serializers: input validation and output shape; explicit `fields`, no
  `__all__`; server-computed fields read-only.
- Services: the only place with business rules and multi-model writes;
  transactions; raise `core.errors.ApiError` with a stable code.
- Selectors: read queries beyond a filtered queryset.
- Tasks: thin, idempotent wrappers that call services.

## Shared building blocks (`core`)

| Module | Use |
|---|---|
| `errors` | `ApiError(status, code, detail, errors=, extra=)`, `ErrorCode`, translated titles |
| `exceptions` | The one DRF exception handler: RFC 9457 `application/problem+json` |
| `authentication` | Session authentication with CSRF that answers 401 without a session |
| `permissions` | `IsOwner`, `OwnerScopedMixin` (another user's object is 404); defined but not used by the current views, which filter by `request.user` themselves |
| `pagination` | `PagePagination` (`page`, `page_size` max 100), `StandardCursorPagination` (`cursor`, `limit` max 200) |
| `throttling` | `anon`, `user` and per-view `throttle_scope` limits |
| `idempotency` | `@idempotent(scope)` for `Idempotency-Key` operations |
| `concurrency` | `ensure_not_stale` for `If-Unmodified-Since` and `updated_at` (409) |
| `audit` | `record(action, user=, request=)` with HMAC-hashed IP and user agent |
| `crypto` | MultiFernet `encrypt`, `decrypt`, `rotate` (`CALENDAR_TOKEN_KEYS`) |
| `registry` | Export sections, deletion hooks, purge hooks, daily cleaners, calendar link validator, session value provider |
| `logging` | JSON formatter and the scrubbing filter |
| `middleware` | Absolute session lifetime (SR-4), account locale, `Cache-Control: no-store`, admin CSP |
| `schema` | drf-spectacular extensions and shared header parameters |
| `contract` | Shape comparison used by the contract test |
| `services.api_reference` | The served OpenAPI reference (`/api/v1/schema/`, `/docs/`, `/redoc/`, staff only) built from `api/openapi.yaml` |
| `enums` | Product-wide enumerations served by `/meta/enums` |
| `periods` | Period math (R2, R12): bounds, cut periods, week number, due days |
| `converters` | `isodate` URL converter (registered once in `config/urls.py`) |
| `time` | The user's local today, local midnight, ranges (R1) |
| `consent` | The sensitive data consent gate (flow 05): new sensitive data is refused while the consent is withdrawn |
| `names` | Name keys of labels, "Otro" subcategories and habit titles (R24) |
| `models.ChangeSeqModel` | `change_seq` from the `kairo_change_seq` sequence on every write (sync pull), under the writer lock of ADR 0013; bulk updates use `update_with_change_seq()`; `lock_change_seq()` goes first in a transaction that locks rows and then writes pulled rows; `committed_change_seq()` is the readers' watermark |

## Evaluation engine (`tracking/services/evaluation.py`)

- `evaluate_habit(habit)` recomputes every closed period from the logs and
  the configuration versions, then streaks (R5), closed horizons and
  milestones (R9). It is idempotent: results only change when their
  values change, so `change_seq` and the signals move only on real changes.
- It runs after every log write (so retroactive edits are reflected at once)
  and in the hourly job (`tracking.tasks.enqueue_period_evaluations` at :05,
  one `evaluate_user_periods` per user whose local midnight passed).
- Closed periods keep their stored bounds (R12); new periods follow the
  current week start day and are cut where a configuration version begins
  (R6). The open period is never stored (`open_period_progress`).
- Reports are built by the Celery task
  `reports.tasks.generate_report(user_id, horizon, period_start)`, queued
  after the transaction commits: by the hourly job when the user's week,
  month, quarter or year closes, and again when a period result, a session
  (`focus.signals.session_changed`) or a goal closing
  (`goals.signals.goal_closed`) changes a reported period.
- Other modules subscribe to `tracking.signals` (`period_evaluated`,
  `milestone_achieved`, `milestone_revoked`, `user_evaluated`) and plug in through `core.registry` (calendar link
  validation, session values): `gamification` settles the coins of each
  evaluated period (idempotent keys, adjustments never below zero),
  `notifications` writes the notices, `reports` writes the reports after a
  period closes and rebuilds them when a late edit changes one of their
  periods.

## Archived habits (`habits.HabitArchivedRange`, ADR 0019 section 5)

Archiving freezes a habit: it leaves Today, refuses new logs and sessions
(`422 habit_archived`, also per item in `/sync/push`) and is not evaluated;
its streaks are kept. The ERD (`api/docs/data-model/erd.md`) leaves the
storage to the implementation:

- `habits.HabitArchivedRange` keeps one row per archived range of a habit:
  `starts_on` (the local day of the archive) and `ends_on` (the local day of
  the unarchive, exclusive; null while the habit stays archived). One open
  row per habit at most (`uniq_open_habit_archived_range`); a range is never
  empty (archived and unarchived on the same day deletes the row).
- `archive_habit` opens the row and `unarchive_habit` closes it
  (`habits/services/habits.py`).
- The evaluation (`tracking/services/evaluation.py`) skips every period that
  touches an archived day: no `PeriodResult`, no coins, the streak neither
  grows nor breaks. A week or month that touches the range is skipped whole.
  Archived days inside a streak run do not count toward the milestone
  thresholds (R9), and a horizon whose due slots are all archived stays
  open. The ranges stay after the unarchive, so a later re-evaluation skips
  them too.
- The read models show archived days as `not_due`. The rows are internal:
  not serialized and not pulled, but exported (`habit_archived_ranges`,
  flow 05); they cascade with the habit and the user.
- `ensure_open` (`tracking/services/logs.py`) guards new and edited logs
  and the focus session preconditions (R15, checked last). Deleting a log
  and editing or deleting an existing session stay allowed.

## Read models of the views (`tracking/selectors/views.py`)

- One batched load per request (logs, stored primary results and archived
  ranges of the range, and one evaluation plan per habit), then `day_status`
  per cell: `failed`, `minimum`, `partial`, `target`, `protected`,
  `not_due`, `pending` for day slots; `logged` and `empty` for weekly and
  quarterly ones.
- `period_progress` gives the stored result of a closed period or the open
  progress against the minimum and the target, with `at_risk` (R10:
  elapsed share above `AT_RISK_ELAPSED_RATIO` without the minimum; for a
  habit to quit, a failed day in the last 7 days).
- `daily_compliance` feeds `/calendar/month` and
  `Today.week_days` (the seven days of the current week, same counts); the
  rate only counts closed days, protected days count as met.
- `/today` lists active habits only: archived habits never appear.
  `/calendar/days/{date}/habits/{id}` gives the same line for one habit,
  archived or not.
- `trend_view` counts the due days met per habit over the last weeks or
  months with the same `day_status`, so its shares match those of the days.

## Conventions

- Python 3.15, `snake_case`, English everywhere, type hints (mypy with
  django-stubs).
- UUID primary keys; `created_at`, `updated_at` on every model except the
  append-only logs. `HabitLog`, `FocusSession` and `StopwatchRun` take the
  client UUID as primary key.
- Dates: instants in UTC; `local_date` where the rules need the user's day
  (R1); never "today" without the user's timezone.
- `Decimal` for quantities (`DecimalField(10, 2)`), never floats.
- Migrations with descriptive names; backward compatible for one release.
- `logger.exception` in every `except` that does not re-raise.
- Every user-facing string through `gettext`; machine values untranslated.
- Settings from the environment only (`api/docs/environment.md`); the product name
  from `APP_NAME`.
- Dependencies: direct pins in `api/pyproject.toml` (`[project] dependencies` and the `dev` dependency group), locked with hashes in `api/uv.lock`. They install only when the image is built (`uv sync --frozen` in the `deps` and `dev` stages of `api/Dockerfile`), never at container start.

## What is not built here in the MVP

Server push, PDF reports, any calendar write, Microsoft Calendar, Google Fit,
billing and plans. They are listed only in `ROADMAP.md`.
