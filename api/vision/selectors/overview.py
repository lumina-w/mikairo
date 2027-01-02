"""The year of a vision at a glance (flow 28): how it goes, what needs a decision, the next
dates and the areas."""

from collections import defaultdict
from collections.abc import Iterable
from datetime import date, timedelta
from typing import Any

from django.db.models import Max, Q

from categories.models import LifeArea
from core.enums import (
    OPEN_OBJECTIVE,
    AttentionReason,
    CheckpointResult,
    CheckpointSpan,
    ObjectivePace,
    ObjectivePriority,
    ObjectiveStatus,
    UpcomingKind,
)
from core.time import local_today
from habits.models import Habit
from plans.models import SavingsMovement, Task
from tracking.models import HabitLog
from vision.models import Objective, ObjectiveReading, ObjectiveReview, Vision
from vision.selectors.visions import objectives_of
from vision.services.periods import (
    REQUIRED_SPANS,
    SPAN_MONTHS,
    opens_on,
    quarter_before,
    quarter_bounds,
    quarter_of,
    span_bounds,
)
from vision.services.progress import (
    expected_pct,
    pace_between,
    pace_of,
    started,
    vision_expected,
    vision_progress,
)

QUIET_AFTER = timedelta(weeks=4)
UPCOMING_DATES = 3
REASONS = list(AttentionReason)
PRIORITIES = [ObjectivePriority.HIGH, ObjectivePriority.NORMAL, ObjectivePriority.LOW]


def vision_overview(vision: Vision) -> dict[str, Any]:
    user = vision.user
    today = local_today(user)
    objectives = list(objectives_of(user).filter(vision=vision))
    states = [o.status for o in objectives]
    behind = sum(pace_of(o, today) == ObjectivePace.BEHIND for o in objectives)
    return {
        "year": vision.year,
        "progress_pct": vision_progress(objectives),
        "expected_pct": vision_expected(objectives, today),
        "counts": {
            "on_pace": states.count(ObjectiveStatus.ACTIVE) - behind,
            "behind": behind,
            "planned": states.count(ObjectiveStatus.PLANNED),
            "achieved": states.count(ObjectiveStatus.ACHIEVED),
        },
        # Another year has nothing to decide now: the review of its last quarter has its own way.
        "attention": _attention(user, objectives, today) if vision.year == today.year else [],
        "upcoming": _upcoming(objectives, today),
        "missing": missing_periods(vision.year, objectives, today),
        "areas": areas_of(objectives, today),
    }


# ------------------------------------------------------------ what needs a decision


def _attention(user: Any, objectives: list[Objective], today: date) -> list[dict[str, Any]]:
    """One reason per objective in progress, the first that applies, in the order of flow 28."""
    active = [o for o in objectives if o.status == ObjectiveStatus.ACTIVE]
    if not active:
        return []
    missed = _missed(active, today)
    last = _last_records(user, active)
    found: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
    for objective in active:
        expected = expected_pct(objective, today)
        silent_since = max(
            objective.started_on or objective.first_day, last.get(objective.id, date.min)
        )
        gap: Any = 0
        since: date | None = None
        quarter = None
        if objective.deadline < today:
            reason, since = AttentionReason.DEADLINE_PASSED, objective.deadline
            gap = (today - objective.deadline).days
        elif objective.id in missed:
            reason, since = AttentionReason.CHECKPOINT_MISSED, missed[objective.id]
            quarter = quarter_of(since)[1]
            gap = expected - objective.progress_pct
        elif pace_of(objective, today) == ObjectivePace.BEHIND:
            reason = AttentionReason.BEHIND
            gap = expected - objective.progress_pct
        elif today - silent_since >= QUIET_AFTER:
            reason, since = AttentionReason.QUIET, silent_since
            gap = (today - silent_since).days
        else:
            continue
        order = (
            REASONS.index(reason),
            PRIORITIES.index(ObjectivePriority(objective.priority)),
            -gap,
        )
        line = {
            "objective": objective.id,
            "title": objective.title,
            "area": objective.area.key,
            "reason": reason,
            "since": since,
            "progress_pct": objective.progress_pct,
            "expected_pct": expected,
            "quarter": quarter,
        }
        found.append((order, line))
    return [line for _order, line in sorted(found, key=lambda item: item[0])]


def _missed(objectives: list[Objective], today: date) -> dict[Any, date]:
    """The ones that missed a checkpoint of the quarter under review and wait for a decision."""
    start, end = quarter_bounds(*quarter_before(today))
    decided = set(
        ObjectiveReview.objects.filter(objective__in=objectives, period_start=start).values_list(
            "objective", flat=True
        )
    )
    return {
        o.id: end
        for o in objectives
        if o.id not in decided
        and any(
            c.period_end == end
            and c.span != CheckpointSpan.MONTH
            and c.result == CheckpointResult.MISSED
            for c in o.live_checkpoints  # type: ignore[attr-defined]
        )
    }


def _last_records(user: Any, objectives: list[Objective]) -> dict[Any, date]:
    """The last day each objective had a log, a value, a contribution or a done task."""
    ids = [o.id for o in objectives]
    last: dict[Any, date] = {}

    def add(objective: Any, day: date | None) -> None:
        if objective is not None and day is not None:
            last[objective] = max(last.get(objective, day), day)

    owners = _habit_owners(user, objectives, ids)
    logs = HabitLog.objects.live().filter(habit__in=owners.keys()).order_by()
    for habit, day in (
        logs.values("habit").annotate(day=Max("local_date")).values_list("habit", "day")
    ):
        for objective in owners[habit]:
            add(objective, day)
    readings = ObjectiveReading.objects.filter(objective__in=ids).order_by()
    for objective, day in (
        readings.values("objective").annotate(day=Max("local_date")).values_list("objective", "day")
    ):
        add(objective, day)
    movements = SavingsMovement.objects.filter(
        plan__objective__in=ids, plan__deleted_at__isnull=True, amount__gt=0
    ).order_by()
    for objective, day in (
        movements.values("plan__objective")
        .annotate(day=Max("local_date"))
        .values_list("plan__objective", "day")
    ):
        add(objective, day)
    tasks = Task.objects.filter(
        Q(checkpoint__objective__in=ids) | Q(goal__checkpoint__objective__in=ids),
        deleted_at__isnull=True,
        done_at__isnull=False,
    ).order_by()
    for own, of_goal, done in (
        tasks.values("checkpoint__objective", "goal__checkpoint__objective")
        .annotate(done=Max("done_at"))
        .values_list("checkpoint__objective", "goal__checkpoint__objective", "done")
    ):
        add(own or of_goal, local_today(user, done))
    return last


def _habit_owners(user: Any, objectives: list[Objective], ids: list[Any]) -> dict[Any, set[Any]]:
    """The habits of each objective: of its checkpoints, of the goals that come from them and
    the one that counts it."""
    links = (
        "checkpoint__objective",
        "goal__checkpoint__objective",
        "goal__subgoal_of__checkpoint__objective",
    )
    owners: dict[Any, set[Any]] = defaultdict(set)
    for o in objectives:
        if o.habit_id is not None:
            owners[o.habit_id].add(o.id)
    rows = Habit.objects.live().filter(
        Q(checkpoint__objective__in=ids)
        | Q(goal__checkpoint__objective__in=ids)
        | Q(goal__subgoal_of__checkpoint__objective__in=ids),
        user=user,
    )
    for habit, *found in rows.values_list("id", *links):
        owners[habit].update(objective for objective in found if objective is not None)
    return owners


# ----------------------------------------------------------------- the next dates


def _upcoming(objectives: list[Objective], today: date) -> list[dict[str, Any]]:
    """The next dates of what is still open; what falls on one day goes together."""
    days: dict[date, dict[tuple[str, int | None, int | None], list[str]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for objective in objectives:
        if objective.status not in OPEN_OBJECTIVE:
            continue
        if objective.deadline >= today:
            days[objective.deadline][(UpcomingKind.DEADLINE, None, None)].append(objective.title)
        for checkpoint in objective.live_checkpoints:  # type: ignore[attr-defined]
            if checkpoint.result != CheckpointResult.PENDING:
                continue
            quarter = quarter_of(checkpoint.period_end)[1]
            if checkpoint.period_end >= today:
                of_month = checkpoint.span == CheckpointSpan.MONTH
                month = checkpoint.period_end.month if of_month else None
                key = (UpcomingKind.CHECKPOINTS_CLOSE, quarter, month)
                days[checkpoint.period_end][key].append(objective.title)
            opens = opens_on(checkpoint.span, checkpoint.period_start)
            if checkpoint.span == CheckpointSpan.QUARTER and opens > today:
                days[opens][(UpcomingKind.QUARTER_OPENS, quarter, None)].append(objective.title)
    kinds = list(UpcomingKind)
    return [
        {
            "date": day,
            "events": [
                {
                    "kind": kind,
                    "count": len(titles),
                    "quarter": quarter,
                    "month": month,
                    "title": titles[0] if len(titles) == 1 else None,
                }
                for (kind, quarter, month), titles in sorted(
                    days[day].items(),
                    key=lambda item: (kinds.index(UpcomingKind(item[0][0])), item[0][2] or 0),
                )
            ],
        }
        for day in sorted(days)[:UPCOMING_DATES]
    ]


# ---------------------------------------------------------------- what is missing


def missing_periods(
    year: int, objectives: Iterable[Objective], today: date
) -> list[dict[str, Any]]:
    """The quarters and months of the year that have not ended and have no checkpoint of any
    objective (R33). Those of a dropped objective do not count."""
    taken = {
        (c.span, c.period_start)
        for o in objectives
        if o.status != ObjectiveStatus.DROPPED
        for c in o.live_checkpoints  # type: ignore[attr-defined]
    }
    found = []
    for span in REQUIRED_SPANS:
        for month in range(1, 13, SPAN_MONTHS[span]):
            bounds = span_bounds(span, date(year, month, 1))
            if bounds is not None and bounds[1] >= today and (span, bounds[0]) not in taken:
                found.append({"span": span, "period_start": bounds[0], "period_end": bounds[1]})
    return found


# ---------------------------------------------------------------------- the areas


def areas_of(objectives: Iterable[Objective], today: date) -> list[dict[str, Any]]:
    of_area: dict[Any, list[Objective]] = defaultdict(list)
    for objective in objectives:
        of_area[objective.area_id].append(objective)
    return [_area(area, of_area[area.id], today) for area in LifeArea.objects.all()]


def _area(area: LifeArea, objectives: list[Objective], today: date) -> dict[str, Any]:
    states = [o.status for o in objectives]
    counted = bool(started(objectives))
    progress = vision_progress(objectives) if counted else None
    expected = vision_expected(objectives, today) if counted else None
    return {
        "area": area.key,
        "active": states.count(ObjectiveStatus.ACTIVE),
        "planned": states.count(ObjectiveStatus.PLANNED),
        "achieved": states.count(ObjectiveStatus.ACHIEVED),
        "progress_pct": progress,
        "expected_pct": expected,
        "pace": (
            pace_between(progress, expected)
            if progress is not None and expected is not None
            else None
        ),
    }
