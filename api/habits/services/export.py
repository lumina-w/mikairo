from typing import Any

from habits.models import (
    Habit,
    HabitArchivedRange,
    HabitCalendarDay,
    HabitConfigVersion,
    HabitHorizon,
    HabitLostBlock,
)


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
                "goal": str(h.goal_id or ""),
                "checkpoint": str(h.checkpoint_id or ""),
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
                "follows_calendar": h.follows_calendar,
                "recurrence_end": h.recurrence_end,
                "end_date": h.end_date,
                "end_count": h.end_count,
                "start_date": h.start_date,
                "horizon_days": h.horizon_days,
                "calendar_series_id": h.calendar_series_id or "",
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


def export_rule_versions(user: Any) -> list[dict[str, Any]]:
    """The rule fields in force from each date (R6, flow 05 decision 2)."""
    return [
        {
            "habit": str(v.habit_id),
            "effective_from": v.effective_from,
            "minimum": v.minimum,
            "target": v.target,
            "serving": v.serving,
            "frequency": v.frequency,
            "schedule_days": ";".join(str(d) for d in v.schedule_days or []),
            "times_per_period": v.times_per_period,
            "monthly_mode": v.monthly_mode or "",
            "nth_week": v.nth_week,
            "month_days": ";".join(str(d) for d in v.month_days or []),
            "follows_calendar": v.follows_calendar,
        }
        for v in HabitConfigVersion.objects.filter(user=user, habit__deleted_at__isnull=True)
    ]


def export_horizons(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(h.id),
            "habit": str(h.habit_id),
            "goal": str(h.goal_id) if h.goal_id else "",
            "start_date": h.start_date,
            "end_date": h.end_date,
            "result": h.result,
            "compliance_pct": h.compliance_pct,
            "bonus": h.bonus or "",
            "closed_at": h.closed_at,
        }
        for h in HabitHorizon.objects.filter(user=user, habit__deleted_at__isnull=True)
    ]


def export_calendar_days(user: Any) -> list[dict[str, Any]]:
    """Whether each closed day of a calendar habit was due (R14)."""
    return [
        {"habit": str(d.habit_id), "date": d.date, "due": d.due}
        for d in HabitCalendarDay.objects.filter(
            user=user, closed=True, habit__deleted_at__isnull=True
        )
    ]


def export_lost_blocks(user: Any) -> list[dict[str, Any]]:
    """The blocks of a calendar habit no longer in its calendar (R14)."""
    return [
        {
            "habit": str(b.habit_id),
            "start_at": b.start_at,
            "end_at": b.end_at,
            "lost_at": b.lost_at,
        }
        for b in HabitLostBlock.objects.filter(user=user, habit__deleted_at__isnull=True)
    ]


def export_archived_ranges(user: Any) -> list[dict[str, Any]]:
    return [
        {"habit": str(r.habit_id), "starts_on": r.starts_on, "ends_on": r.ends_on}
        for r in HabitArchivedRange.objects.filter(user=user, habit__deleted_at__isnull=True)
    ]
