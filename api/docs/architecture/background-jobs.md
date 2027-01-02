# Background jobs

Last updated: 29-12-2026

Celery tasks of `api`, their schedule and what they own. Redis is the
broker and result backend; Celery Beat holds the schedule
(`django-celery-beat`, database scheduler). Every task is idempotent and safe
to re-run.

## Contents

<!-- toc -->
- [Schedule](#schedule)
- [Local midnight](#local-midnight)
- [Idempotency and retries](#idempotency-and-retries)
- [Observability](#observability)
- [Not in the MVP](#not-in-the-mvp)
<!-- tocstop -->

## Schedule

| Task | Frequency | Owner app | What it does | Rules |
|---|---|---|---|---|
| `enqueue_calendar_syncs()` / `sync_calendar_connection(connection_id)` | Every 15 min, fan-out per active connection; manual sync enqueues the same task (1/min per user) | `integrations` | Incremental sync of included sources, each on its own, with retries and backoff, cache update, broken links, `410` full resync, `calendar_sync_error` for a calendar Google refuses | R14 |
| `renew_calendar_windows()` | Daily at 07:10 UTC (02:10 COT) | `integrations` | Clears the sync tokens of the included sources, so the next sync is a full one and moves the window of events | R14 |
| `enqueue_period_evaluations()` | Every hour at :05 | `tracking` | Finds users whose local midnight passed since their last evaluation and enqueues `evaluate_user_periods(user_id)` | R1, R2 |
| `evaluate_user_periods(user_id)` | Per user, after local midnight | `tracking`, `gamification`, `habits`, `goals`, `vision` | Closes every finished period of every horizon not yet evaluated, except the periods touching an archived day: `PeriodResult`, streaks, coins (R18), milestones by the frequency's unit, closed horizons, pending `HabitConfigVersion` activation, the due days of calendar habits that closed (`HabitCalendarDay`, R14) and the move of the ones made before that rule, notifications (`milestone`, `streak_lost`, `habit_horizon_closed`, `limit_proposal`, flow 18). Then recomputes the open goals, writes one `goal_progress` notice for a goal behind its pace at half its days, and closes those whose closing window ended, with their coins, `GoalLock` and `goal_closed` notification (flows 14 and 18), and closes the checkpoints whose period ended, with the notices `checkpoint_window_open`, `checkpoint_unplanned` and `review_open` (flows 21 and 25) | R3 to R9, R18, R33, R34, R38 |
| `generate_report(user_id, horizon, period_start)` | Enqueued by `evaluate_user_periods` right after the user's week, month, quarter or year closes; again when a period result, a session or a goal closing inside a reported period changes | `reports` | Builds or rebuilds the `Report` (none when nothing was evaluated) and, the first time, its `report_ready` notification | R11, R12, R29 |
| `build_data_export(export_id)` | On demand | `accounts` | JSON and CSV ZIP (formula-neutralized cells), stored outside the web root, email when ready | MVP item 15 |
| `purge_deleted_accounts()` | Daily at 03:00 UTC | `accounts` | Deletes accounts past `purge_after`: revokes calendar tokens, deletes user data, keeps only anonymized `AuditLog` rows, and writes `account.erased` plus a `CommercialTombstone` in the same transaction (ADR 0015). Rows that cascade with the account leave no sync tombstones, and an account that fails is logged and retried the next day without blocking the others | Privacy |
| `cleanup_expired()` | Daily at 04:30 UTC | `core` (cleaners registered by `accounts`, `habits` and `notifications`) | Deletes idempotency records older than 24 h, then runs every registered cleaner: expired exports (files and rows), expired email changes, lost calendar blocks past the calendar window (R14), read notifications older than 90 days (with their sync tombstones; unread ones stay, flow 18). A failing cleaner is logged and the others still run | Security |
| `purge_tombstones()` | Daily at 04:00 UTC | `tracking`, `focus` | Deletes tombstones and soft-deleted rows older than `TOMBSTONE_RETENTION_DAYS` | `offline-sync.md` |
| `snapshot_daily_activity()` | Daily at 05:30 UTC (00:30 in `America/Bogota`) | `commercial` | Computes the `ActivityDaily` row of the previous Bogota day from the selectors of `tracking`, `focus`, `integrations` and `gamification`; upsert by date, so a re-run fixes a missed day | ADR 0015 |
| `prune_commercial_data()` | Daily at 04:45 UTC | `commercial` | Deletes `CommercialEvent` rows older than 180 days, `CommercialTombstone` older than 24 months, `ActivityDaily` older than 25 months and `InternalAccessLog` older than 1 year | ADR 0015 |
| `rotate_token_encryption()` | Manual | `integrations` | Re-encrypts every token with the newest MultiFernet key | Security |
| `trigger_catalog_rebuild()` | On demand, debounced (`apply_async` with `countdown=CATALOG_REBUILD_DEBOUNCE_SECONDS`) after catalog writes | `catalog` | Calls every `CATALOG_REBUILD_WEBHOOK_URLS` so the static sites rebuild | ADR 0016 |

Celery Beat (`django-celery-beat`, database scheduler) is a single instance.
There is no task-level lock: overlapping runs are safe because every task is
idempotent.

Re-evaluation after an edit of a closed period (log, session, freeze) runs
synchronously in the request (`tracking/services/evaluation.py`), and mail is
sent in the request through `AccountAdapter.send_mail` and django-anymail;
neither is a Celery task.

## Local midnight

`enqueue_period_evaluations` selects users whose current local date (from
their IANA timezone, DST aware) is later than the local date of
`last_period_evaluation_at`. Each run evaluates every closed period not yet
evaluated, so a missed hour (worker down) is caught up on the next run.

## Idempotency and retries

- `PeriodResult` is unique per `(habit, period_start)`: a re-run updates the
  same row.
- Coin grants use `CoinTransaction.idempotency_key`
  (`earn:<habit>:<period_start>:<reason>`), unique per user: never paid twice.
- Milestones are unique per `(habit, threshold_unit, threshold, streak_started_on)`;
  `streak_lost` (per broken run), `habit_horizon_closed`, `limit_proposal` (per week) and `goal_progress`
  notices are written once.
- Calendar syncs store the `sync_token` only after a successful apply.
- Transient failures retry with exponential backoff (max 5); permanent
  failures create a notification when the user must act (reauthorize the
  calendar) and are logged otherwise.

## Observability

- Every task logs start, end, duration and counts (never user content).
- Failure alerts: a task that fails its last retry logs at `error` level with
  its task id; the deployment document describes how logs are read on the
  VPS.

## Not in the MVP

- Server-sent push reminders (Phase 2).
- Weekly report PDF or email (Phase 2).
- Any job that writes to an external calendar (never).
