from typing import Any

from tracking.models import HabitLog, PeriodResult, StopwatchRun


def export_logs(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(log.id),
            "habit": str(log.habit_id),
            "local_date": log.local_date,
            "value": log.value,
            "extra_value": log.extra_value,
            "moment": log.moment or "",
            "source": log.source,
            "note": log.note or "",
            "updated_at": log.updated_at,
        }
        for log in HabitLog.objects.live().filter(user=user).order_by("local_date", "created_at")
    ]


def export_period_results(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "habit": str(r.habit_id),
            "horizon": r.horizon,
            "is_primary": r.is_primary,
            "period_start": r.period_start,
            "period_end": r.period_end,
            "state": r.state,
            "total_value": r.total_value,
            "due_occurrences": r.due_occurrences,
            "met_occurrences": r.met_occurrences,
            "target_occurrences": r.target_occurrences,
            "compliance_pct": r.compliance_pct,
            "met_minimum": r.met_minimum,
            "met_target": r.met_target,
            "protected_by_freeze": r.protected_by_freeze,
            "streak_after": r.streak_after,
        }
        for r in PeriodResult.objects.filter(user=user).order_by("period_start")
    ]


def export_stopwatch_runs(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(run.id),
            "habit": str(run.habit_id),
            "local_date": run.local_date,
            "started_at": run.started_at,
            "stopped_at": run.stopped_at or "",
            "paused_seconds": run.paused_seconds,
            "status": run.status,
            "measured_minutes": run.measured_minutes or "",
            "confirmed_minutes": run.confirmed_minutes or "",
            "log": str(run.log_id) if run.log_id else "",
        }
        for run in StopwatchRun.objects.filter(user=user).order_by("started_at")
    ]
