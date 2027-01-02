# Backend modules

Last updated: 29-12-2026

Django apps of `api`, their responsibilities and the rules they own.
App names are final; the per-component view (layout, tooling) is in
`api/docs/architecture.md`. Decision record:
`api/docs/adr/0012-contract-first-backend-baseline.md`.

## Contents

<!-- toc -->
- [Layering](#layering)
- [Apps](#apps)
- [Cross-cutting decisions](#cross-cutting-decisions)
- [What is deliberately not an app in the MVP](#what-is-deliberately-not-an-app-in-the-mvp)
<!-- tocstop -->

## Layering

Each app follows the same layout:

- `models.py`: persistence and simple invariants (constraints, choices).
- `serializers.py`: input validation and output shape only; explicit
  `fields`, server-computed fields read-only.
- `services/`: business rules (`api/docs/product/business-rules.md`), the only
  layer that writes more than one model in a transaction. One module per use
  case when it helps (`tracking/services/evaluation.py`, `gamification/services/coins.py`).
- `selectors/`: read-side queries that are more than a filtered queryset
  (aggregated views, reports, stats).
- `views.py`: thin DRF views and ViewSets; permissions and user scoping; call
  a service or a selector and return the serializer output.
- `tasks.py`: Celery tasks that only call services.

Every model with user data has `user` (FK) and every queryset starts from the
authenticated user. Primary keys are UUIDs; `created_at` and `updated_at` on
every model.

## Apps

```mermaid
flowchart TB
    core
    accounts --> core
    categories --> core
    habits --> categories
    habits --> integrations
    goals --> categories
    vision --> goals
    vision --> habits
    goals --> vision
    plans --> vision
    plans --> goals
    goals --> plans
    vision --> plans
    plans --> habits
    tracking --> plans
    habits --> vision
    goals --> gamification
    habits --> goals
    tracking --> habits
    focus --> habits
    focus --> integrations
    focus --> goals
    tracking --> focus
    tracking --> gamification
    focus --> gamification
    gamification --> goals
    gamification --> tracking
    notifications --> core
    gamification --> notifications
    tracking --> notifications
    integrations --> notifications
    reports --> tracking
    reports --> gamification
    commercial --> core
    catalog --> core
    catalog --> commercial
```

| App | Responsibility | Owns (entities) | Rules |
|---|---|---|---|
| `core` | Base model (UUID pk, timestamps, `change_seq`), owner-scoped querysets, reusable permission classes, RFC 9457 exception handler and error codes, pagination classes, throttle scopes, `Idempotency-Key` handling, MultiFernet helpers, structured logging filters, audit service, `/health` and `/meta/enums` | `AuditLog`, `IdempotencyRecord`, `SyncTombstone` | `api/docs/reference/conventions.md` |
| `accounts` | Custom `User` (email login), allauth headless adapters and signup form (consent fields), `/me`, email change, profile photo, export, account deletion and purge, `/auth/csrf` | `User`, `ProfilePhoto`, `EmailChange`, `DataExport` | R1, R12, privacy |
| `categories` | The life area tree, the user's own subcategories and labels (ADR 0020) | `LifeArea`, `LifeCategory`, `Subcategory`, `UnitSuggestion`, `Label` | |
| `habits` | Habits, configuration versions, implementation horizons, streaks, reminders, archive and unarchive (archived ranges), the closed due days of calendar habits, validations, due slots (`schedule.py`), stats and history selectors | `Habit`, `HabitConfigVersion`, `HabitHorizon`, `HabitStreak`, `HabitArchivedRange`, `HabitCalendarDay`, `Reminder` | R2, R6, R7, R8, R14, R26 |
| `vision` | The year's vision, its objectives with values and images, checkpoints with their planning window, closing and notices (flow 21), the quarterly review (flow 25), the plan of a quarter (flow 26), the board and what moves an objective (flow 27), the year at a glance, the projection, the balance of the year and carrying objectives (flow 28) | `Vision`, `Objective`, `ObjectiveReading`, `ObjectiveReview`, `VisionImage`, `Checkpoint` | R32, R33, R34, R38 |
| `plans` | The action plans of a checkpoint or a goal: the task list with sections, order and dates, the tasks of Today, moving them between lists and offline ticks (flow 22). A change refreshes the goal's task metric and the progress of an achievement; the weekly routine versioned by week, its lists in Today, copying it and offline marks (flow 23); the savings plans of a money objective, which give it its value, their contributions and withdrawals, also offline, and the ones of Today (flow 24, arithmetic in `plans/savings.py`) | `TaskStage`, `Task`, `Routine`, `RoutineMark`, `SavingsPlan`, `SavingsMovement` | R35 to R37 |
| `goals` | SMART goals of a week, month or quarter in a life area, their sub-goals, outcome and process metrics with readings, and the habits linked to them (flow 13); progress against the expected pace, closing with goal coins and the horizon lock, archive and reschedule (flow 14); plan progress metrics read the backlogs of the goal's calendar habits (flow 15) | `Goal`, `GoalMetric`, `MetricReading` | R18, R24, R26 |
| `tracking` | Logs, period evaluation per horizon (`PeriodResult`, `scoring.py`), streaks, horizon closing, milestones, the aggregated views (`/today`, `/week`, `/calendar/*`), the stopwatch (`/stopwatch-runs`) and offline sync (`/sync/push`, `/sync/pull`) | `HabitLog`, `PeriodResult`, `Milestone`, `StopwatchRun` | R1 to R5, R8, R9, R10, R13, R28 |
| `focus` | Presets (two read-only defaults), sessions, preconditions, block suggestion, midnight attribution; the backlog of each calendar habit (flow 15), whose changes refresh the goals' plan progress metrics; the block window and the plan of each session (flow 16) | `FocusPreset`, `FocusSession`, `BacklogStage`, `BacklogItem`, `SessionPlanItem` | R15, R16, R27 |
| `integrations` | Connector interface and the Google Calendar provider: OAuth with state and PKCE, MultiFernet token storage, sources, series and instances cache, incremental sync, broken links | `CalendarConnection`, `CalendarSource`, `CalendarEventSeries`, `CalendarEventInstance` | R14, R17 |
| `gamification` | Wallet, coin grants and adjustments, streak freeze purchase and application | `CoinTransaction`, `StreakFreeze`, `GoalLock` | R18, R19 |
| `notifications` | In-app notifications; reminders are exposed by `habits` and fired by the client | `Notification` | |
| `reports` | Weekly, monthly, quarterly and yearly reports (flow 17): the builder (habit lines, R29 groups, heatmap, goals, coins, breakdown), generation after a period closes and rebuilds on late changes, the live preview of the open period | `Report` | R11, R17, R29 |
| `commercial` | Internal commercial API for Lúmina OS (`/internal/commercial/v1/`): service assertion authentication, scopes, account and activity selectors across users (counts and allowlisted fields only), the outbox writer fed by `pre_save`, `post_save` and `post_delete` signals on `User`, daily activity snapshot. Its activity selectors (`commercial/selectors/activity.py`) count rows of the habit, log and focus models directly, returning counts only | `CommercialEvent`, `CommercialTombstone`, `ActivityDaily`, `InternalAccessLog` | ADR 0015, SR-27 to SR-30 |
| `catalog` | Public product catalog (`/api/v1/public/*`), the internal Lúmina OS management API (`/internal/catalog/v1/`, off unless `INTERNAL_CATALOG_API_ENABLED`), the technical profile that `/internal/commercial/v1/profile` is built from (ADR 0017), debounced rebuild webhooks; no user data | `ProductProfile`, `ProductTechnicalProfile`, `CatalogFeature`, `CatalogPlan`, `CatalogPlanPrice`, `CatalogPlanFeature`, `CatalogFaq`, `CatalogIdempotencyRecord`, `CatalogChangeLog` | ADR 0016, ADR 0017 |

Why sync lives in `tracking`: it only writes logs and sessions and needs the
evaluation services right after applying them; `focus` exposes a service the
sync service calls for sessions.

## Cross-cutting decisions

- **Authentication**: django-allauth headless (`browser` client), email and
  Google, mandatory email verification, session cookies `httpOnly`, `Secure`,
  `SameSite=Lax`, CSRF; Argon2id password hashing
  (`api/docs/adr/0010-session-auth-httponly-cookies.md`).
- **Contract**: drf-spectacular generates the schema; a test compares it with
  `api/openapi.yaml` (allauth paths excluded).
- **Errors**: RFC 9457 with a stable `code` everywhere except allauth
  (`api/docs/reference/conventions.md`).
- **Translations**: Django `gettext` for every server-generated string; the
  locale comes from the account or `Accept-Language`.
- **Secrets at rest**: OAuth tokens encrypted with `MultiFernet`
  (`CALENDAR_TOKEN_KEYS`, newest key first) so keys rotate without downtime;
  a task re-encrypts with the newest key. Never logged or serialized.
- **Email**: Brevo through django-anymail.
- **Background jobs**: Celery with Redis and celery-beat
  (`background-jobs.md`).
- **Internal commercial API**: the only cross-user read path of the API. Its
  views never use `OwnerScopedMixin` or the session authentication, and the
  public views never use its authentication class
  (`api/docs/adr/0015-internal-commercial-integration-with-lumina-os.md`).
- **Admin**: Django Admin at `ADMIN_URL_PATH`, `is_staff` only, network
  restricted by the proxy, CSP headers; it shows only what support needs.

## What is deliberately not an app in the MVP

- Billing and plans (Phase 3+); organizations and teams (later, through the
  permission layer).
- Push notifications from the server (Phase 2).
- Microsoft Calendar, Google Fit (Phase 2): new providers inside
  `integrations`, not new apps.
- Projects and their tasks (Phase 2). The tasks of a checkpoint or a goal are
  in `plans`.
