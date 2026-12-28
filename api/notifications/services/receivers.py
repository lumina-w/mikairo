from datetime import timedelta
from typing import Any

from django.utils import timezone

from core.enums import HorizonResult, NotificationType
from notifications.models import Notification

# Flow 18 decision 7: read notices older than this are purged; unread ones stay.
READ_RETENTION_DAYS = 90


def notify(user_id: Any, type_: str, payload: dict[str, Any]) -> Notification:
    return Notification.objects.create(user_id=user_id, type=type_, payload=payload)


def _notices(user_id: Any, type_: str, **payload: Any) -> Any:
    lookups = {f"payload__{key}": value for key, value in payload.items()}
    return Notification.objects.filter(user_id=user_id, type=type_, **lookups)


def _delete(notices: Any) -> None:
    # One by one, so each deletion reaches the devices as a sync tombstone.
    for notice in notices:
        notice.delete()


def on_milestone(sender: Any, milestone: Any, **kwargs: Any) -> None:
    """A granted (or restored) milestone has one notice."""
    if _notices(
        milestone.user_id, NotificationType.MILESTONE, milestone_id=str(milestone.id)
    ).exists():
        return
    notify(
        milestone.user_id,
        NotificationType.MILESTONE,
        {
            "habit_id": str(milestone.habit_id),
            "milestone_id": str(milestone.id),
            "threshold": milestone.threshold,
            "threshold_unit": milestone.threshold_unit,
        },
    )


def on_milestone_revoked(sender: Any, milestone: Any, **kwargs: Any) -> None:
    """Flow 18 decision 3: the inbox never celebrates a broken streak."""
    _delete(_notices(milestone.user_id, NotificationType.MILESTONE, milestone_id=str(milestone.id)))


def on_horizon_closed(sender: Any, horizon: Any, **kwargs: Any) -> None:
    """Flow 18 decision 4: once per closed horizon, approved or failed."""
    if horizon.result not in (HorizonResult.APPROVED, HorizonResult.FAILED):
        return
    if _notices(
        horizon.user_id, NotificationType.HABIT_HORIZON_CLOSED, horizon_id=str(horizon.id)
    ).exists():
        return
    notify(
        horizon.user_id,
        NotificationType.HABIT_HORIZON_CLOSED,
        {
            "habit_id": str(horizon.habit_id),
            "horizon_id": str(horizon.id),
            "result": horizon.result,
            "bonus": horizon.bonus,
        },
    )


def on_limit_proposed(
    sender: Any,
    habit: Any,
    period_start: Any,
    current_limit: int,
    proposed_limit: int,
    **kwargs: Any,
) -> None:
    """Flow 18 decision 5: once per week, one open proposal per habit."""
    habit_id, start = str(habit.id), period_start.isoformat()
    if _notices(
        habit.user_id, NotificationType.LIMIT_PROPOSAL, habit_id=habit_id, period_start=start
    ).exists():
        return
    _delete(
        _notices(habit.user_id, NotificationType.LIMIT_PROPOSAL, habit_id=habit_id).filter(
            read_at__isnull=True
        )
    )
    notify(
        habit.user_id,
        NotificationType.LIMIT_PROPOSAL,
        {
            "habit_id": habit_id,
            "period_start": start,
            "current_limit": current_limit,
            "proposed_limit": proposed_limit,
        },
    )


def on_streak_checked(
    sender: Any, habit: Any, broken: set[Any], lost: dict[str, Any] | None, **kwargs: Any
) -> None:
    """Flow 18 decision 8: once per lost run; a late log or a freeze that puts the
    run back takes its notice away."""
    habit_id = str(habit.id)
    starts = {start.isoformat() for start in broken}
    known = set()
    for notice in _notices(habit.user_id, NotificationType.STREAK_LOST, habit_id=habit_id):
        if notice.payload["period_start"] in starts:
            known.add(notice.payload["period_start"])
        else:
            _delete([notice])
    if lost is None or lost["period_start"].isoformat() in known:
        return
    notify(
        habit.user_id,
        NotificationType.STREAK_LOST,
        {
            "habit_id": habit_id,
            "period_start": lost["period_start"].isoformat(),
            "length": lost["length"],
            "length_unit": lost["unit"],
        },
    )


def notify_goal_progress(goal: Any, progress_pct: Any, expected_pct: Any) -> None:
    """Flow 18 decision 6: once per goal."""
    if _notices(goal.user_id, NotificationType.GOAL_PROGRESS, goal_id=str(goal.id)).exists():
        return
    notify(
        goal.user_id,
        NotificationType.GOAL_PROGRESS,
        {
            "goal_id": str(goal.id),
            "progress_pct": str(progress_pct),
            "expected_pct": str(expected_pct),
        },
    )


def notify_checkpoints(user_id: Any, type_: str, period_start: Any, checkpoints: list) -> None:
    """Flow 21: once per type and quarter, grouping its checkpoints."""
    start = period_start.isoformat()
    if _notices(user_id, type_, period_start=start).exists():
        return
    notify(
        user_id, type_, {"period_start": start, "checkpoint_ids": [str(c.id) for c in checkpoints]}
    )


def notify_review(user_id: Any, period_start: Any) -> None:
    """Flow 25: once per quarter, when its review opens."""
    start = period_start.isoformat()
    if not _notices(user_id, NotificationType.REVIEW_OPEN, period_start=start).exists():
        notify(user_id, NotificationType.REVIEW_OPEN, {"period_start": start})


def purge_read_notifications() -> int:
    """Daily cleaner (flow 18 decision 7)."""
    limit = timezone.now() - timedelta(days=READ_RETENTION_DAYS)
    old = list(Notification.objects.filter(read_at__lt=limit))
    _delete(old)
    return len(old)


def on_link_broken(sender: Any, habit: Any, **kwargs: Any) -> None:
    notify(habit.user_id, NotificationType.CALENDAR_LINK_BROKEN, {"habit_id": str(habit.id)})


def on_sync_error(sender: Any, connection: Any, code: str, **kwargs: Any) -> None:
    notify(connection.user_id, NotificationType.CALENDAR_SYNC_ERROR, {"error_code": code})


def on_report_ready(user_id: Any, horizon: str, period_start: Any) -> None:
    notify(
        user_id,
        NotificationType.REPORT_READY,
        {"horizon": horizon, "period_start": str(period_start)},
    )


def export_notifications(user: Any) -> list[dict[str, Any]]:
    return [
        {"type": n.type, "payload": n.payload, "read_at": n.read_at, "created_at": n.created_at}
        for n in Notification.objects.filter(user=user).order_by("created_at")
    ]


def export_milestones(user: Any) -> list[dict[str, Any]]:
    from tracking.models import Milestone

    return [
        {
            "habit": str(m.habit_id),
            "threshold": m.threshold,
            "threshold_unit": m.threshold_unit,
            "streak_started_on": m.streak_started_on,
            "achieved_at": m.achieved_at,
            "revoked_at": m.revoked_at,
        }
        for m in Milestone.objects.filter(user=user).order_by("achieved_at")
    ]
