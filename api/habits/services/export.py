from typing import Any

from habits.models import Habit


def export_habits(user: Any) -> list[dict[str, Any]]:
    rows = []
    for h in Habit.objects.live().filter(user=user).select_related("subcategory", "label"):
        rows.append(
            {
                "id": str(h.id),
                "title": h.title,
                "description": h.description or "",
                "kind": h.kind,
                "subcategory": h.subcategory.key or h.subcategory.name_key,
                "label": h.label.name if h.label else "",
                "link_type": h.link_type,
                "unit": h.unit,
                "currency": h.currency or "",
                "extra_unit": h.extra_unit or "",
                "minimum": h.minimum,
                "target": h.target,
                "repeatable": h.repeatable,
                "serving": h.serving,
                "moments": ";".join(h.moments or []),
                "frequency": h.frequency,
                "schedule_days": ";".join(str(d) for d in h.schedule_days or []),
                "times_per_period": h.times_per_period,
                "monthly_mode": h.monthly_mode or "",
                "nth_week": h.nth_week,
                "month_days": ";".join(str(d) for d in h.month_days or []),
                "recurrence_end": h.recurrence_end,
                "end_date": h.end_date,
                "end_count": h.end_count,
                "start_date": h.start_date,
                "horizon_days": h.horizon_days,
                "status": h.status,
                "current_streak": h.current_streak,
                "best_streak": h.best_streak,
                "created_at": h.created_at,
            }
        )
    return rows


def export_reminders(user: Any) -> list[dict[str, Any]]:
    from habits.models import Reminder

    return [
        {
            "id": str(r.id),
            "habit": str(r.habit_id),
            "local_time": r.local_time.strftime("%H:%M"),
            "days": ";".join(str(d) for d in r.days or []),
            "enabled": r.enabled,
        }
        for r in Reminder.objects.filter(user=user, habit__deleted_at__isnull=True)
    ]
