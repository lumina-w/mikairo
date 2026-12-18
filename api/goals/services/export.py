from typing import Any

from goals.models import Goal, GoalMetric, MetricReading


def export_goals(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(g.id),
            "horizon": g.horizon,
            "period_start": g.period_start,
            "period_end": g.period_end,
            "area": g.area.key,
            "category": g.category.key if g.category else "",
            "parent": str(g.parent_id or ""),
            "subgoal_of": str(g.subgoal_of_id or ""),
            "title": g.title,
            "why": g.why,
            "verification": g.verification,
            "notes": g.notes or "",
            "deadline": g.deadline,
            "status": g.status,
            "progress_pct": g.progress_pct,
            "created_at": g.created_at,
        }
        for g in Goal.objects.live().filter(user=user).select_related("area", "category")
    ]


def export_goal_metrics(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(m.id),
            "goal": str(m.goal_id),
            "title": m.title,
            "kind": m.kind,
            "process_source": m.process_source or "",
            "habit": str(m.habit_id or ""),
            "unit": m.unit,
            "currency": m.currency or "",
            "direction": m.direction,
            "start_value": m.start_value,
            "minimum": m.minimum,
            "target": m.target,
            "current_value": m.current_value,
            "progress_pct": m.progress_pct,
        }
        for m in GoalMetric.objects.filter(
            user=user, deleted_at__isnull=True, goal__deleted_at__isnull=True
        )
    ]


def export_metric_readings(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(r.id),
            "metric": str(r.metric_id),
            "local_date": r.local_date,
            "value": r.value,
            "note": r.note or "",
        }
        for r in MetricReading.objects.filter(
            user=user, metric__deleted_at__isnull=True, metric__goal__deleted_at__isnull=True
        )
    ]
