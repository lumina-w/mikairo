"""The quarterly review of the vision (flow 25, R38).

It opens the day after a quarter ends and closes when the next one does. The value a checkpoint
expects adds up from the start of the year, so what is missing is never added again: the user
catches up, spreads it over what is left or changes the objective. Closed checkpoints never change.
"""

from datetime import date, timedelta
from typing import Any

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    OPEN_OBJECTIVE,
    CheckpointResult,
    CheckpointSpan,
    GoalHorizon,
    MetricUnit,
    ReviewDecision,
    ReviewMissing,
)
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.services.rules import Errors
from plans.models import Task
from plans.savings import ROUND_TO
from vision.models import Checkpoint, Objective, ObjectiveReview, Vision
from vision.services.checkpoints import add_checkpoint, close_due_checkpoints
from vision.services.periods import quarter_before, quarter_bounds, quarter_of
from vision.services.progress import expected_pct, reached, vision_expected, vision_progress

TEXT_MAX = 280
# The notice waits for the job at most these days: a review half gone is not news.
NOTICE_DAYS = 7
CLOSING = {ReviewDecision.ACHIEVE, ReviewDecision.DROP}


# ---------------------------------------------------------------------- window


def closes_on(period_end: date) -> date:
    return quarter_bounds(*quarter_of(period_end + timedelta(days=1)))[1]


def ensure_opened(user: Any, period_end: date, today: date) -> None:
    """Refuse a quarter that has not ended, and close its checkpoints if the job has not yet."""
    if today <= period_end:
        raise ApiError(
            422,
            ErrorCode.REVIEW_NOT_OPEN,
            _("The review opens the day after the quarter ends."),
            extra={"opens_on": (period_end + timedelta(days=1)).isoformat()},
        )
    close_due_checkpoints(user, today, timezone.now())


def reviewed(vision: Vision, period_start: date, period_end: date) -> Q:
    """The active objectives that existed in the quarter, and the ones already decided."""
    return Q(vision=vision, first_day__lte=period_end) & (
        Q(status__in=OPEN_OBJECTIVE) | Q(reviews__period_start=period_start)
    )


def open_review(user: Any, today: date | None = None) -> dict[str, Any] | None:
    """The review that can be done now and how far it is, or None when there is nothing to do."""
    today = today or local_today(user)
    year, quarter = quarter_before(today)
    start, end = quarter_bounds(year, quarter)
    vision = Vision.objects.filter(user=user, year=year).first()
    if vision is None:
        return None
    ids = set(
        Objective.objects.live().filter(reviewed(vision, start, end)).values_list("id", flat=True)
    )
    if not ids:
        return None
    decided = ObjectiveReview.objects.filter(objective__in=ids, period_start=start).count()
    return {
        "year": year,
        "quarter": quarter,
        "period_start": start,
        "closes_on": closes_on(end),
        "decided": decided,
        "total": len(ids),
    }


def notify_review(user: Any, today: date) -> None:
    from notifications.services.receivers import notify_review as notify

    start, end = quarter_bounds(*quarter_before(today))
    if today <= end + timedelta(days=NOTICE_DAYS) and open_review(user, today) is not None:
        notify(user.id, start)


# --------------------------------------------------------------- what is missing


def spread_values(
    objective: Objective, period_end: date, later: list[Checkpoint]
) -> dict[Any, int]:
    """What each later checkpoint would expect if the rest of the way is split evenly by month
    from the value of today, or what its savings plans say."""
    if not objective.is_measured or not later:
        return {}
    start, target = objective.start_value or 0, objective.target or 0
    value = start if objective.current_value is None else objective.current_value
    if reached(objective, value, target):
        return {}
    if objective.unit == MetricUnit.MONEY:
        from plans.services.savings import savings_list

        proposals = {
            row["checkpoint"]: row["proposed_value"]
            for row in savings_list(objective)["checkpoints"]
        }
        if proposals:
            return {c.id: proposals[c.id] for c in later if c.id in proposals}
    unit = ROUND_TO[str(objective.currency)] if objective.unit == MetricUnit.MONEY else 1
    base = _index(period_end)
    parts = max(_index(objective.deadline) - base, 1)
    low, high = sorted((start, target))
    found = {}
    for checkpoint in later:
        part = min(_index(checkpoint.period_end) - base, parts)
        exact = value + (target - value) * part / parts
        rounded = target if part == parts else round(exact / unit) * unit
        found[checkpoint.id] = min(max(rounded, low), high)
    return found


def _index(day: date) -> int:
    return day.year * 12 + day.month


def later_checkpoints(objective: Objective, period_end: date) -> list[Checkpoint]:
    return list(
        objective.checkpoints.filter(
            deleted_at__isnull=True,
            result=CheckpointResult.PENDING,
            period_end__gt=max(period_end, local_today(objective.user) - timedelta(days=1)),
        ).order_by("period_end", "span")
    )


def missing_of(objective: Objective, checkpoint: Checkpoint) -> int | None:
    """How much a closed checkpoint fell short, always positive."""
    if (
        checkpoint.result != CheckpointResult.MISSED
        or checkpoint.expected_value is None
        or checkpoint.final_value is None
    ):
        return None
    return abs(checkpoint.expected_value - checkpoint.final_value)


# --------------------------------------------------------------------- deciding


def _own_review(objective: Objective, period_start: date) -> ObjectiveReview | None:
    return ObjectiveReview.objects.filter(objective=objective, period_start=period_start).first()


@transaction.atomic
def decide(objective: Objective, quarter: int, data: dict[str, Any]) -> None:
    """Save the decision about an objective and apply it. Deciding again replaces it: what the
    last one changed in later checkpoints stays, and the new one goes on top."""
    from vision.services.visions import achieve_objective, drop_objective, reopen_objective

    user = objective.user
    today = local_today(user)
    start, end = quarter_bounds(objective.vision.year, quarter)
    ensure_opened(user, end, today)
    if today > closes_on(end):
        raise ApiError(409, ErrorCode.REVIEW_CLOSED, _("The time to review that quarter is over."))
    lock_change_seq()
    Objective.objects.select_for_update().get(id=objective.id)
    objective.refresh_from_db()
    before = _own_review(objective, start)
    decision, missing = data["decision"], data.get("missing")
    if objective.first_day > end:
        raise ApiError(422, ErrorCode.REVIEW_NOT_OPEN, _("It did not exist in that quarter."))
    if not objective.is_open:
        if before is None or before.decision not in CLOSING:
            raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
        if decision != before.decision:
            reopen_objective(objective, reviewing=True)
    errors = Errors()
    if missing is not None and decision != ReviewDecision.ADJUST:
        errors.add("missing", "not_allowed", _("Only an adjusted objective takes this."))
    errors.raise_if_any()
    if missing == ReviewMissing.SPREAD:
        _spread(objective, end)
    elif missing == ReviewMissing.COPY_TEXT:
        _copy_text(objective, start, end, data.get("target_period_start"))
    elif missing == ReviewMissing.CATCH_UP and not (
        objective.is_measured and later_checkpoints(objective, end)
    ):
        raise _no_fit()
    note = (data.get("note") or "").strip() or None
    if objective.is_open:
        if decision == ReviewDecision.DROP:
            drop_objective(objective, note, reviewing=True)
        elif decision == ReviewDecision.ACHIEVE:
            achieve_objective(objective, None, reviewing=True)
    ObjectiveReview.objects.update_or_create(
        objective=objective,
        period_start=start,
        defaults={"user": user, "decision": decision, "missing": missing, "note": note},
    )


def _no_fit() -> ApiError:
    errors = Errors()
    errors.add("missing", "not_available", _("That choice does not fit this objective."))
    try:
        errors.raise_if_any()
    except ApiError as exc:
        return exc
    raise AssertionError  # pragma: no cover


def _spread(objective: Objective, period_end: date) -> None:
    later = later_checkpoints(objective, period_end)
    values = spread_values(objective, period_end, later)
    if not values:
        raise _no_fit()
    for checkpoint in later:
        value = values.get(checkpoint.id, checkpoint.expected_value)
        if checkpoint.expected_value != value:
            checkpoint.expected_value = value
            checkpoint.save(update_fields=["expected_value", "updated_at"])


def _copy_text(objective: Objective, start: date, end: date, target: date | None) -> None:
    """The text of the closed quarter goes to a later one, made when that period has none."""
    source = objective.checkpoints.filter(
        deleted_at__isnull=True, span=CheckpointSpan.QUARTER, period_start=start
    ).first()
    if objective.is_measured or source is None or not source.expected_text:
        raise _no_fit()
    errors = Errors()
    if target is None or target <= end:
        errors.add("target_period_start", "required", _("Choose a later quarter."))
        errors.raise_if_any()
    existing = next(
        (
            c
            for c in later_checkpoints(objective, end)
            if c.span == CheckpointSpan.QUARTER and c.period_start == target
        ),
        None,
    )
    if existing is None:
        add_checkpoint(
            objective,
            {
                "span": CheckpointSpan.QUARTER,
                "period_start": target,
                "expected_text": source.expected_text,
            },
        )
        return
    if source.expected_text in (existing.expected_text or ""):
        return
    text = f"{existing.expected_text}. {source.expected_text}"
    if len(text) > TEXT_MAX:
        errors.add("target_period_start", "max_length", _("That checkpoint has no room for it."))
        errors.raise_if_any()
    existing.expected_text = text
    existing.save(update_fields=["expected_text", "updated_at"])


# ---------------------------------------------------------------------- reading


def review_of(vision: Vision, quarter: int) -> dict[str, Any]:
    """The whole review of a quarter: its summary and each objective, the ones that did not
    reach their checkpoint first."""
    from vision.selectors.plan import savings_summary
    from vision.selectors.visions import objectives_with_details

    user = vision.user
    today = local_today(user)
    start, end = quarter_bounds(vision.year, quarter)
    ensure_opened(user, end, today)
    ids = Objective.objects.live().filter(reviewed(vision, start, end)).values("id")
    objectives = list(objectives_with_details(Objective.objects.filter(id__in=ids)))
    decisions = {
        r.objective_id: r
        for r in ObjectiveReview.objects.filter(objective__in=objectives, period_start=start)
    }
    savings = savings_summary(user, objectives, start, end, today)
    tasks = _pending_tasks(objectives, start, end)
    items = [
        _item(o, start, end, today, decisions.get(o.id), savings.get(o.id), tasks.get(o.id, []))
        for o in objectives
    ]
    items.sort(key=lambda item: not item["missed"])
    closed = [row["checkpoint"] for item in items for row in item["checkpoints"]]
    return {
        "year": vision.year,
        "quarter": quarter,
        "period_start": start,
        "period_end": end,
        "closes_on": closes_on(end),
        "editable": today <= closes_on(end),
        "reached": sum(c.result == CheckpointResult.REACHED for c in closed),
        "missed": sum(c.result == CheckpointResult.MISSED for c in closed),
        "progress_pct": vision_progress(objectives),
        "expected_pct": vision_expected(objectives, today),
        "objectives": items,
    }


def _item(
    objective: Any,
    start: date,
    end: date,
    today: date,
    decision: ObjectiveReview | None,
    savings: dict[str, Any] | None,
    tasks: list[Task],
) -> dict[str, Any]:
    # Its last month closes the same day, but the review is of the quarter.
    closed = [
        c
        for c in objective.live_checkpoints
        if c.period_end == end and c.span != CheckpointSpan.MONTH
    ]
    later = [
        c
        for c in objective.live_checkpoints
        if c.period_end > end and c.period_end >= today and c.result == CheckpointResult.PENDING
    ]
    values = spread_values(objective, end, later)
    return {
        "objective": objective,
        "image": objective.all_images[0].id if objective.all_images else None,
        "expected_pct": expected_pct(objective, today),
        "checkpoints": [{"checkpoint": c, "missing": missing_of(objective, c)} for c in closed],
        "missed": any(c.result == CheckpointResult.MISSED for c in closed),
        "later": [{"checkpoint": c, "spread_value": values.get(c.id)} for c in later],
        "pending_tasks": tasks,
        "savings": savings,
        "decision": decision,
    }


def _pending_tasks(objectives: list[Objective], start: date, end: date) -> dict[Any, list[Task]]:
    """The pending tasks of the closed checkpoints, the months of the quarter included, or of
    the goal the quarter became."""
    rows = (
        Task.objects.filter(
            Q(
                checkpoint__objective__in=objectives,
                checkpoint__period_end__range=(start, end),
            )
            | Q(
                goal__checkpoint__objective__in=objectives,
                goal__horizon=GoalHorizon.QUARTERLY,
                goal__period_start=start,
                goal__deleted_at__isnull=True,
            ),
            deleted_at__isnull=True,
            done_at__isnull=True,
        )
        .select_related("checkpoint", "goal__checkpoint")
        .order_by("position", "created_at")
    )
    found: dict[Any, list[Task]] = {}
    for task in rows:
        checkpoint: Any = task.checkpoint or task.goal.checkpoint  # type: ignore[union-attr]
        found.setdefault(checkpoint.objective_id, []).append(task)
    return found
