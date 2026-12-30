"""Reports of closed weeks, months, quarters and years (R11, flow 17)."""

from datetime import date, datetime, timedelta
from functools import partial
from typing import Any

from django.db import transaction
from django.utils import timezone

from core.periods import week_number
from core.time import local_date_of, local_today
from habits.schedule import WEEK
from reports.models import Report
from reports.services.builder import REPORT_HORIZONS, build, period_of
from tracking.models import PeriodResult


def generate(user: Any, horizon: str, start: date, now: datetime | None = None) -> Report | None:
    """Build or rebuild one report; None when nothing was evaluated in the period."""
    from notifications.services.receivers import on_report_ready

    payload = build(user, horizon, start, now)
    end = period_of(user, horizon, start)[1]
    if not payload["habits"]:
        Report.objects.filter(user=user, horizon=horizon, period_start=start).delete()
        return None
    # One transaction: a failed notice rolls the new report back, so the retry
    # creates it again and notifies instead of finding it already there.
    with transaction.atomic():
        report, created = Report.objects.update_or_create(
            user=user,
            horizon=horizon,
            period_start=start,
            defaults={
                "period_end": end,
                "week_number": week_number(start, end) if horizon == WEEK else None,
                "payload": payload,
                "generated_at": now or timezone.now(),
            },
        )
        if created:
            on_report_ready(user.id, horizon, start)
    return report


def preview(user: Any, horizon: str, now: datetime | None = None) -> Report:
    """Decision 4: the open period, built on request and never stored."""
    now = now or timezone.now()
    start, end = period_of(user, horizon, local_today(user, now))
    return Report(
        id=None,
        user=user,
        horizon=horizon,
        period_start=start,
        period_end=end,
        week_number=week_number(start, end) if horizon == WEEK else None,
        payload=build(user, horizon, start, now, live=True),
        generated_at=now,
    )


def mark_read(report: Report) -> Report:
    if report.read_at is None:
        report.read_at = timezone.now()
        report.save(update_fields=["read_at", "updated_at"])
    return report


def enqueue(user_id: Any, horizon: str, start: date) -> None:
    """Queue `generate_report` once the current transaction commits, so the
    task reads the period results that triggered it."""
    from reports.tasks import generate_report

    transaction.on_commit(partial(generate_report.delay, str(user_id), horizon, start.isoformat()))


def rebuild_covering(user_id: Any, first: date, last: date) -> None:
    """Rebuild every stored report whose period overlaps [first, last]."""
    for horizon, start in Report.objects.filter(
        user_id=user_id, period_start__lte=last, period_end__gte=first
    ).values_list("horizon", "period_start"):
        enqueue(user_id, horizon, start)


def on_user_evaluated(sender: Any, user: Any, now: datetime, **kwargs: Any) -> None:
    """The report of the last closed period of each horizon, until it exists: a run of the
    job that was missed right after the period closed is caught up by the next one."""
    today = local_today(user, now)
    for horizon in REPORT_HORIZONS:
        last_day = period_of(user, horizon, today)[0] - timedelta(days=1)
        start, end = period_of(user, horizon, last_day)
        if Report.objects.filter(user=user, horizon=horizon, period_start=start).exists():
            continue
        # Without results there is no report, so nothing is queued every hour for it.
        if PeriodResult.objects.filter(
            user=user, habit__deleted_at__isnull=True, period_end__range=(start, end)
        ).exists():
            enqueue(user.id, horizon, start)


def on_period_evaluated(sender: Any, result: Any, previous: Any = None, **kwargs: Any) -> None:
    """A late change of a period result rebuilds the reports it falls in."""
    if previous is not None:
        rebuild_covering(result.user_id, result.period_start, result.period_end)


def on_session_changed(sender: Any, session: Any, **kwargs: Any) -> None:
    first = local_date_of(session.user, session.started_at)
    last = local_date_of(session.user, session.ended_at or session.started_at)
    rebuild_covering(session.user_id, first, last)


def on_goal_closed(sender: Any, goal: Any, **kwargs: Any) -> None:
    rebuild_covering(goal.user_id, goal.period_end, goal.period_end)


def export_reports(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "horizon": r.horizon,
            "period_start": r.period_start,
            "period_end": r.period_end,
            "summary": r.payload.get("summary"),
        }
        for r in Report.objects.filter(user=user).order_by("horizon", "period_start")
    ]
