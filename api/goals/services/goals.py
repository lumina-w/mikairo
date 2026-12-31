"""Goal lifecycle of flow 13: create, edit, delete, metrics and linked habits.

Rules: ADR 0019 section 8, ADR 0020 sections 5 and 7, R26 and the owner
decisions of `/docs/flows/13-create-a-goal.md`.
"""

from datetime import date, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    Currency,
    GoalHorizon,
    GoalStatus,
    LinkType,
    MetricDirection,
    MetricKind,
    MetricUnit,
    ProcessSource,
)
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from goals.models import Goal, GoalMetric, MetricReading
from habits.schedule import MONTH, QUARTER, WEEK, horizon_bounds
from habits.services.rules import Errors

MAX_GOALS_PER_PERIOD = 3
MAX_METRICS = 5
MAX_SUBGOALS = 5
MAX_PERCENT = 100
PERIOD_OF: dict[str, str] = {
    GoalHorizon.WEEKLY: WEEK,
    GoalHorizon.MONTHLY: MONTH,
    GoalHorizon.QUARTERLY: QUARTER,
}
PARENT_HORIZON: dict[str, str] = {
    GoalHorizon.WEEKLY: GoalHorizon.MONTHLY,
    GoalHorizon.MONTHLY: GoalHorizon.QUARTERLY,
}
LOCKABLE = (GoalHorizon.MONTHLY, GoalHorizon.QUARTERLY)


def _not_found() -> ApiError:
    return ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))


def _started(goal: Goal, today: date) -> bool:
    return today >= goal.period_start


def _started_error() -> ApiError:
    return ApiError(
        409, ErrorCode.GOAL_STARTED, _("The goal's period has started: this can no longer change.")
    )


def period_bounds(user: Any, horizon: str, day: date) -> tuple[date, date]:
    return horizon_bounds(PERIOD_OF[horizon], day, user.weeks)


def open_periods(user: Any, horizon: str, today: date) -> tuple[date, date]:
    """Starts of the current and the next period of `horizon` (decision 1)."""
    current_start, current_end = period_bounds(user, horizon, today)
    return current_start, current_end + timedelta(days=1)


def goal_for(user: Any, goal_id: Any) -> Goal:
    goal = Goal.objects.live().filter(user=user, id=goal_id).first()
    if goal is None:
        raise _not_found()
    return goal


def open_goal_for(user: Any, goal_id: Any) -> Goal:
    """A live goal whose period is not over: the only kind a habit can link to."""
    goal = goal_for(user, goal_id)
    if goal.status != GoalStatus.ACTIVE or goal.period_end < local_today(user):
        raise ApiError(
            422, ErrorCode.GOAL_NOT_OPEN, _("That goal is closed or its period is over.")
        )
    return goal


def active_lock(user: Any, horizon: str) -> Any:
    from gamification.models import GoalLock

    if horizon not in LOCKABLE:
        return None
    return GoalLock.objects.filter(user=user, horizon=horizon, repurchased_at__isnull=True).first()


def check_branch(category: Any, goal: Goal) -> None:
    """A habit of `category` feeds a goal of its area, or a sub-goal of that
    category (decision 4). A goal for an objective of the vision takes any area (R34)."""
    if goal.objective_id is not None:
        return
    ok = category.id == goal.category_id if goal.is_subgoal else category.area_id == goal.area_id
    if not ok:
        raise ApiError(
            422,
            ErrorCode.GOAL_BRANCH_MISMATCH,
            _("The habit and the goal sit in different branches of the tree."),
        )


def _clean_text(data: dict[str, Any], errors: Errors, partial: bool = False) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if "title" in data or not partial:
        title = " ".join(str(data.get("title", "")).split())
        if any(char.isdigit() for char in title):
            errors.add("title", "title_has_digits", _("Titles cannot have digits."))
        elif len(title) < 3:
            errors.add("title", "min_length", _("Use at least 3 characters."))
        out["title"] = title
    for name in ("why", "verification"):
        if name in data or not partial:
            value = " ".join(str(data.get(name) or "").split())
            if not value:
                errors.add(name, "required", _("This field is required."))
            out[name] = value
    if "notes" in data:
        out["notes"] = (data["notes"] or "").strip() or None
    return out


def _check_deadline(
    goal_start: date, goal_end: date, deadline: date, today: date, errors: Errors
) -> None:
    if not (goal_start <= deadline <= goal_end) or deadline < today:
        errors.add(
            "deadline",
            "outside_period",
            _("Choose a day of the goal's period, from today on."),
        )


def _metric_values(
    data: dict[str, Any],
    habits: dict[Any, Any],
    errors: Errors,
    prefix: str,
    is_subgoal: bool = False,
    objective: Any = None,
) -> dict[str, Any]:
    """The stored fields of one metric, validated (flow 13, step 5)."""

    def add(name: str, code: str, message: Any) -> None:
        errors.add(f"{prefix}{name}", code, message)

    kind = data["kind"]
    minimum, target = data["minimum"], data["target"]
    out: dict[str, Any] = {
        "title": " ".join(data["title"].split()),
        "kind": kind,
        "process_source": None,
        "habit": None,
        "currency": None,
        "direction": MetricDirection.UP,
        "start_value": None,
        "minimum": minimum,
        "target": target,
    }
    if kind == MetricKind.OUTCOME:
        unit = data.get("unit")
        start = data.get("start_value")
        direction = data.get("direction") or MetricDirection.UP
        if unit is None:
            add("unit", "required", _("Choose a unit."))
        if start is None:
            add("start_value", "required", _("Enter the starting value."))
        elif direction == MetricDirection.UP and not start < minimum <= target:
            add("minimum", "out_of_order", _("Use start < minimum <= target."))
        elif direction == MetricDirection.DOWN and not start > minimum >= target:
            add("minimum", "out_of_order", _("Use start > minimum >= target."))
        if unit == MetricUnit.PERCENT and max(start or 0, minimum, target) > MAX_PERCENT:
            add("target", "max_value", _("Percentages go up to 100."))
        if unit == MetricUnit.MONEY:
            out["currency"] = data.get("currency") or Currency.COP
        elif data.get("currency") is not None:
            add("currency", "not_allowed", _("Only money metrics use a currency."))
        out.update(unit=unit, direction=direction, start_value=start)
        return out

    source = data.get("process_source")
    out["process_source"] = source
    if source is None:
        add("process_source", "required", _("Choose what the metric measures."))
        return out
    if source == ProcessSource.PLAN_PROGRESS and not any(
        h.link_type == LinkType.CALENDAR for h in habits.values()
    ):
        add("process_source", "no_calendar_habit", _("Link a calendar habit to this goal first."))
        return out
    if source == ProcessSource.TASK_PROGRESS and is_subgoal:
        add("process_source", "not_allowed", _("The tasks of a sub-goal go in its goal."))
        return out
    if source in (ProcessSource.HABIT_COMPLIANCE, ProcessSource.HABIT_TOTAL):
        habit = habits.get(data.get("habit"))
        if habit is None:
            add("habit", "not_linked", _("Choose a habit linked to this goal."))
            return out
        out["habit"] = habit
    if source == ProcessSource.SAVINGS_TOTAL and not _saves(objective):
        add("process_source", "no_savings_plan", _("Its objective needs a savings plan first."))
        return out
    if source == ProcessSource.SAVINGS_TOTAL:
        out["unit"], out["currency"] = MetricUnit.MONEY, objective.currency
    elif source == ProcessSource.HABIT_TOTAL:
        out["unit"], out["currency"] = out["habit"].unit, out["habit"].currency
    else:
        out["unit"] = MetricUnit.PERCENT
        if target > MAX_PERCENT:
            add("target", "max_value", _("Percentages go up to 100."))
    if not 0 < minimum <= target:
        add("minimum", "out_of_order", _("Use 0 < minimum <= target."))
    return out


def _saves(objective: Any) -> bool:
    from plans.services.savings import plans_of

    return objective is not None and plans_of(objective).exists()


def _savings_source(goal: Goal) -> Any:
    """The objective a goal is for; a sub-goal reads the one of its goal."""
    return (goal.subgoal_of or goal).objective


def _scope_habits(goal: Goal | None, linked: list[Any]) -> dict[Any, Any]:
    """Habits a process metric may read: linked to the goal or to its sub-goals."""
    from habits.models import Habit

    found = {h.id: h for h in linked}
    if goal is not None:
        ids = [goal.id, *goal.subgoals.live().values_list("id", flat=True)]
        found.update(
            {h.id: h for h in Habit.objects.live().filter(user=goal.user, goal_id__in=ids)}
        )
    return found


def _create_metric(goal: Goal, values: dict[str, Any], order: int, today: date) -> GoalMetric:
    metric = GoalMetric.objects.create(
        user=goal.user,
        goal=goal,
        sort_order=order,
        current_value=values["start_value"],
        **values,
    )
    if metric.kind == MetricKind.OUTCOME:
        MetricReading.objects.create(
            user=goal.user,
            metric=metric,
            local_date=today,
            value=int(metric.start_value or 0),
            is_start=True,
        )
    return metric


def _habits_to_link(user: Any, ids: list[Any]) -> list[Any]:
    from habits.models import Habit

    habits = list(
        Habit.objects.live().filter(user=user, id__in=ids).select_related("subcategory__category")
    )
    if len(habits) != len(set(ids)):
        raise _not_found()
    return habits


def _checkpoint_habits(checkpoint: Any) -> list[Any]:
    from habits.models import Habit

    return list(
        Habit.objects.live().filter(checkpoint=checkpoint).select_related("subcategory__category")
    )


def _resolve_parent_goal(
    user: Any, data: dict[str, Any], today: date, errors: Errors
) -> dict[str, Any]:
    """Horizon, period, area and parent of a parent goal (decisions 1 and 5)."""
    from categories.models import LifeArea
    from vision.services.periods import quarter_closes_on

    checkpoint = _checkpoint_of(user, data, errors)
    objective = checkpoint.objective if checkpoint is not None else None
    horizon: str = data.get("horizon") or ""
    period_start = data.get("period_start")
    if not horizon:
        errors.add("horizon", "required", _("This field is required."))
    if period_start is None:
        errors.add("period_start", "required", _("This field is required."))
    if not any(data.get(name) for name in ("area", "parent", "objective")):
        errors.add("area", "required", _("This field is required."))
    errors.raise_if_any()
    if period_start not in open_periods(user, horizon, today):
        raise ApiError(
            422,
            ErrorCode.GOAL_PERIOD_INVALID,
            _("Choose the current or the next period of the horizon."),
        )
    if horizon == GoalHorizon.QUARTERLY and today > quarter_closes_on(period_start):
        raise ApiError(
            422,
            ErrorCode.GOAL_PERIOD_INVALID,
            _("Create an objective of the quarter at least 48 hours before it starts."),
            extra={"closes_on": quarter_closes_on(period_start).isoformat()},
        )
    lock = active_lock(user, horizon)
    if lock is not None:
        raise ApiError(
            409,
            ErrorCode.GOAL_CREATION_LOCKED,
            _("Repurchase this horizon in the Shop to create goals again."),
            extra={"price": lock.uncovered_amount},
        )
    area = None
    if data.get("area") is not None:
        area = LifeArea.objects.filter(key=data["area"]).first()
        if area is None:
            raise _not_found()
    parent = None
    if data.get("parent") is not None:
        parent = goal_for(user, data["parent"])
        valid = (
            not parent.is_subgoal
            and parent.horizon == PARENT_HORIZON.get(horizon)
            and parent.period_start <= period_start <= parent.period_end
            and (area is None or area.id == parent.area_id)
        )
        if valid and parent.objective_id is not None:
            objective = parent.objective
            if data.get("objective") not in (None, parent.objective_id):
                errors.add("objective", "not_allowed", _("The goal above sets the objective."))
        if valid and parent.checkpoint_id is not None:
            checkpoint = parent.checkpoint
            _check_window(horizon, period_start, today, data)
        if not valid:
            raise ApiError(
                422,
                ErrorCode.GOAL_PARENT_INVALID,
                _("A goal hangs from a goal of its area one horizon above, in the same period."),
            )
        area = parent.area
    period_end = period_bounds(user, horizon, period_start)[1]
    if objective is None and data.get("objective") is not None:
        objective = _objective_of(user, data["objective"], horizon, period_start, errors)
        if parent is not None or (area is not None and area.id != objective.area_id):
            name = "area" if parent is None else "objective"
            errors.add(name, "not_allowed", _("The objective sets the area."))
        errors.raise_if_any()
        area = objective.area
        checkpoint, parent = _quarter_of(objective, horizon, period_start)
        _check_window(horizon, period_start, today, data)
    errors.raise_if_any()
    category = _category_of(area, data["category"]) if data.get("category") else None
    _check_room(user, horizon, period_start)
    return {
        "horizon": horizon,
        "period_start": period_start,
        "period_end": period_end,
        "area": area,
        "category": category,
        "parent": parent,
        "checkpoint": checkpoint,
        "objective": objective,
    }


def _check_room(user: Any, horizon: str, period_start: date) -> None:
    """Up to three goals per period of each horizon; the change_seq lock that
    `create_goal` holds serializes the count."""
    taken = Goal.objects.live().filter(
        user=user, horizon=horizon, period_start=period_start, subgoal_of__isnull=True
    )
    if taken.count() >= MAX_GOALS_PER_PERIOD:
        raise _limit(MAX_GOALS_PER_PERIOD)


def _category_of(area: Any, key: str) -> Any:
    from categories.models import LifeCategory

    category = LifeCategory.objects.filter(key=key).first()
    if category is None or category.area_id != area.id:
        raise ApiError(
            422, ErrorCode.SUBGOAL_CATEGORY_INVALID, _("Choose a category of the goal's area.")
        )
    return category


def _objective_of(
    user: Any, objective_id: Any, horizon: str, period_start: date, errors: Errors
) -> Any:
    """The open objective a month or a week is for. A quarter comes from its checkpoint."""
    from vision.services.periods import ensure_year_open
    from vision.services.visions import objective_for, start_objective

    objective = objective_for(user, objective_id)
    ensure_year_open(objective.vision)
    if horizon == GoalHorizon.QUARTERLY:
        errors.add("objective", "not_allowed", _("A quarter comes from its checkpoint."))
    elif not objective.is_open:
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    elif (
        period_start > objective.deadline
        or period_bounds(user, horizon, period_start)[1].year < objective.vision.year
    ):
        errors.add("objective", "outside_period", _("That objective is of another period."))
    errors.raise_if_any()
    start_objective(objective)
    return objective


def _quarter_of(objective: Any, horizon: str, period_start: date) -> tuple[Any, Any]:
    """The checkpoint of the objective in the quarter of the period, and the quarterly
    goal it became as the parent of a month."""
    from core.enums import CheckpointResult, CheckpointSpan
    from vision.services.checkpoints import goal_of, live_checkpoints

    checkpoint = (
        live_checkpoints(objective)
        .filter(
            span=CheckpointSpan.QUARTER,
            result=CheckpointResult.PENDING,
            period_start__lte=period_start,
            period_end__gte=period_start,
        )
        .first()
    )
    if checkpoint is None or horizon != GoalHorizon.MONTHLY:
        return checkpoint, None
    quarter = goal_of(checkpoint)
    open_quarter = quarter is not None and quarter.status == GoalStatus.ACTIVE
    return checkpoint, quarter if open_quarter else None


def _checkpoint_of(user: Any, data: dict[str, Any], errors: Errors) -> Any:
    """The checkpoint that becomes the goal of its quarter (R34): it gives the horizon, the
    period and the area. The dates of a quarterly goal decide when, not its window."""
    if data.get("checkpoint") is None:
        return None
    from vision.services.checkpoints import plannable
    from vision.services.visions import start_objective

    checkpoint = plannable(user, data["checkpoint"], windowed=False)
    start_objective(checkpoint.objective)
    fixed = {
        "horizon": GoalHorizon.QUARTERLY,
        "period_start": checkpoint.period_start,
        "area": checkpoint.objective.area.key,
        "objective": checkpoint.objective_id,
        "parent": None,
    }
    for name, value in fixed.items():
        if data.get(name) not in (None, value):
            errors.add(name, "not_allowed", _("The checkpoint sets this value."))
        data[name] = value
    return checkpoint


def _check_window(horizon: str, period_start: date, today: date, data: dict[str, Any]) -> None:
    """A month or week for an objective of the vision opens days before it starts (R33);
    a rescheduled goal takes the next free period like any other."""
    from vision.services.checkpoints import not_open
    from vision.services.periods import opens_on

    if data.get("rescheduled_from") is None and today < opens_on(horizon, period_start):
        raise not_open(horizon, period_start)


def _resolve_subgoal(user: Any, data: dict[str, Any], today: date) -> dict[str, Any]:
    owner = goal_for(user, data["subgoal_of"])
    if owner.is_subgoal or owner.status != GoalStatus.ACTIVE or owner.period_end < today:
        raise ApiError(
            422,
            ErrorCode.GOAL_PARENT_INVALID,
            _("Sub-goals live inside an open goal, one level deep."),
        )
    category = _category_of(owner.area, data.get("category") or "")
    if owner.subgoals.live().count() >= MAX_SUBGOALS:
        raise _limit(MAX_SUBGOALS)
    return {
        "horizon": owner.horizon,
        "period_start": owner.period_start,
        "period_end": owner.period_end,
        "area": owner.area,
        "category": category,
        "subgoal_of": owner,
        "checkpoint": owner.checkpoint,
        "objective": owner.objective,
    }


def _limit(limit: int) -> ApiError:
    return ApiError(
        422, ErrorCode.GOAL_LIMIT_REACHED, _("That goal reached its limit."), extra={"limit": limit}
    )


def _not_open() -> ApiError:
    return ApiError(422, ErrorCode.GOAL_NOT_OPEN, _("That goal is closed or its period is over."))


def _carry_subgoal(user: Any, goal: Goal, data: dict[str, Any], position: int) -> None:
    """A sub-goal saved with the goal that replaces a failed one; its errors name it."""
    try:
        create_goal(user, {**data, "subgoal_of": goal.id})
    except ApiError as exc:
        if exc.errors:
            exc.errors = {f"subgoals.{position}.{k}": v for k, v in exc.errors.items()}
        raise


@transaction.atomic
def create_goal(user: Any, data: dict[str, Any]) -> Goal:
    """Flow 13; with `rescheduled_from`, the new goal replaces a failed one with the
    `subgoals` it brings (flow 14)."""
    from goals.services.closing import finish_reschedule, reschedulable

    lock_change_seq()  # before any row lock (ADR 0013); it also serializes the room check
    today = local_today(user)
    errors = Errors()
    old = None
    if data.get("rescheduled_from") is not None:
        if data.get("subgoal_of") is not None:
            raise ApiError(
                422,
                ErrorCode.GOAL_NOT_RESCHEDULABLE,
                _("Only a failed goal is rescheduled, once, in its own horizon."),
            )
        old = reschedulable(user, data["rescheduled_from"], data.get("horizon"))
    if data.get("subgoal_of") is not None:
        place = _resolve_subgoal(user, data, today)
    else:
        place = _resolve_parent_goal(user, data, today, errors)
    text = _clean_text(data, errors)
    deadline = data.get("deadline") or place["period_end"]
    _check_deadline(place["period_start"], place["period_end"], deadline, today, errors)
    metrics = data.get("metrics") or []
    if not 1 <= len(metrics) <= MAX_METRICS:
        errors.add("metrics", "length", _("Add 1 to 5 metrics."))
    if (
        old is not None
        and old.objective is not None
        and old.objective.area_id == place["area"].id
        and place.get("objective") is None
        and "objective" not in data
    ):
        place["checkpoint"], place["objective"] = old.checkpoint, old.objective
    habits = _habits_to_link(user, data.get("habits") or [])
    subgoals = data.get("subgoals") or []
    if subgoals and old is None:
        errors.add("subgoals", "not_allowed", _("Only a rescheduled goal brings its sub-goals."))
    carried = [habit for item in subgoals for habit in item.get("habits") or []]
    named = [h.id for h in habits] + carried
    if len(set(named)) != len(named):
        errors.add("habits", "duplicate", _("A habit goes in the goal or in one sub-goal."))
    if data.get("checkpoint") is not None:
        linked = {h.id for h in habits}
        habits += [h for h in _checkpoint_habits(place["checkpoint"]) if h.id not in linked]
    scope = _scope_habits(None, [*habits, *_habits_to_link(user, carried)])
    is_subgoal = data.get("subgoal_of") is not None
    source = place.get("objective")
    values = [
        _metric_values(m, scope, errors, f"metrics.{i}.", is_subgoal, source)
        for i, m in enumerate(metrics)
    ]
    errors.raise_if_any()

    goal = Goal.objects.create(
        user=user,
        deadline=deadline,
        first_day=max(place["period_start"], today),
        **place,
        **text,
    )
    from habits.services.habits import set_habit_goal

    for habit in habits:
        check_branch(habit.subcategory.category, goal)
        set_habit_goal(habit, goal)
    for position, item in enumerate(subgoals):
        _carry_subgoal(user, goal, item, position)
    for order, item in enumerate(values):
        _create_metric(goal, item, order, today)
    if old is not None:
        finish_reschedule(old, goal, move_linked=data.get("habits") is None)
    if data.get("checkpoint") is not None:
        from plans.services.owners import Owner
        from plans.services.routines import adopt as adopt_routine
        from plans.services.tasks import adopt

        source, target = Owner("checkpoint", place["checkpoint"]), Owner("goal", goal)
        adopt(source, target)
        adopt_routine(source, target)
    from goals.services.progress import refresh_goal

    return refresh_goal(goal)


def _move_to_category(goal: Goal, key: str | None, today: date) -> None:
    """A goal takes any category of its area, or none; a sub-goal only before the period."""
    if key == (goal.category.key if goal.category else None):
        return
    category = _category_of(goal.area, key) if key else None
    if goal.is_subgoal:
        if _started(goal, today):
            raise _started_error()
        others = goal.habits.filter(deleted_at__isnull=True)
        if others.exclude(subcategory__category=category).exists():
            raise ApiError(
                422,
                ErrorCode.GOAL_BRANCH_MISMATCH,
                _("Unlink the habits of the old category first."),
            )
    goal.category = category


def _move_to_objective(goal: Goal, objective_id: Any, errors: Errors) -> None:
    """Link an open month or week to an objective, to another one or to none (R34). Its
    sub-goals and the open weeks under it follow it."""
    if goal.horizon == GoalHorizon.QUARTERLY:
        errors.add("objective", "not_allowed", _("A quarter comes from its checkpoint."))
        errors.raise_if_any()
    objective, checkpoint, parent = None, None, None
    if objective_id is not None:
        objective = _objective_of(goal.user, objective_id, goal.horizon, goal.period_start, errors)
        checkpoint, parent = _quarter_of(objective, goal.horizon, goal.period_start)
    elif goal.parent is not None and goal.parent.objective_id is None:
        parent = goal.parent
    area = objective.area if objective is not None else goal.area
    subgoals = list(goal.subgoals.live())
    children = goal.children.live()
    if area.id != goal.area_id and (subgoals or children.exists()):
        raise _branch_error(_("Choose an objective of its area: other goals hang from this one."))
    weeks = list(children.filter(status=GoalStatus.ACTIVE))
    family = [goal, *subgoals, *weeks]
    for week in weeks:
        family += week.subgoals.live()
    if objective is None and _outside_area(family, area):
        raise _branch_error(_("Unlink its habits of other areas first."))
    savings = GoalMetric.objects.filter(
        goal__in=family, process_source=ProcessSource.SAVINGS_TOTAL, deleted_at__isnull=True
    )
    if savings.exists() and not _saves(objective):
        errors.add("objective", "no_savings_plan", _("One of its metrics reads a savings plan."))
        errors.raise_if_any()
    if area.id != goal.area_id:
        goal.area, goal.category = area, None
    goal.parent = parent
    for item in family:
        item.objective, item.checkpoint = objective, checkpoint
        item.save()


def _outside_area(goals: list[Goal], area: Any) -> bool:
    from habits.models import Habit

    linked = Habit.objects.live().filter(goal__in=goals)
    return linked.exclude(subcategory__category__area=area).exists()


def _branch_error(message: Any) -> ApiError:
    return ApiError(422, ErrorCode.GOAL_BRANCH_MISMATCH, message)


@transaction.atomic
def update_goal(goal: Goal, data: dict[str, Any]) -> Goal:
    """R26: texts always; the deadline only later once the period started."""
    lock_change_seq()  # before the row locks of the objective (ADR 0013)
    today = local_today(goal.user)
    if goal.status != GoalStatus.ACTIVE or goal.period_end < today:
        raise _not_open()
    errors = Errors()
    text = _clean_text(data, errors, partial=True)
    if "deadline" in data:
        deadline = data["deadline"]
        _check_deadline(goal.period_start, goal.period_end, deadline, today, errors)
        if _started(goal, today) and deadline < goal.deadline:
            errors.add(
                "deadline",
                "only_later",
                _("Once the period started, the deadline only moves later."),
            )
    if "objective" in data and goal.is_subgoal:
        errors.add("objective", "not_allowed", _("A sub-goal follows its goal."))
    if "category" in data and data["category"] is None and goal.is_subgoal:
        errors.add("category", "required", _("This field is required."))
    errors.raise_if_any()
    if "objective" in data and data["objective"] != goal.objective_id:
        _move_to_objective(goal, data["objective"], errors)
    if "category" in data:
        _move_to_category(goal, data["category"], today)
    for name, value in text.items():
        setattr(goal, name, value)
    if "deadline" in data:
        goal.deadline = data["deadline"]
    goal.save()
    return goal


@transaction.atomic
def delete_goal(goal: Goal) -> None:
    """Only before the period starts (decision 3); free habits start a 30-day horizon."""
    from habits.models import Habit
    from habits.services.habits import set_habit_goal

    if _started(goal, local_today(goal.user)):
        raise _started_error()
    goals = [goal, *goal.subgoals.live()]
    habits = list(Habit.objects.live().filter(user=goal.user, goal__in=goals))
    # The goal of a checkpoint gives it back its habits (R34).
    checkpoint = goal.checkpoint
    if checkpoint is not None and (goal.horizon, goal.period_start) != (
        GoalHorizon.QUARTERLY,
        checkpoint.period_start,
    ):
        checkpoint = None
    if checkpoint is None and any(h.link_type == LinkType.CALENDAR for h in habits):
        raise ApiError(
            409,
            ErrorCode.GOAL_HAS_CALENDAR_HABITS,
            _("Move its calendar habits to another goal first."),
        )
    for habit in habits:
        set_habit_goal(habit, None, checkpoint)
    from plans.services.owners import Owner
    from plans.services.routines import adopt as adopt_routine
    from plans.services.routines import delete_routine
    from plans.services.tasks import adopt, delete_list

    if checkpoint is not None:
        adopt(Owner("goal", goal), Owner("checkpoint", checkpoint))
        adopt_routine(Owner("goal", goal), Owner("checkpoint", checkpoint))
    else:
        delete_list(Owner("goal", goal))
        delete_routine(Owner("goal", goal))
    now = timezone.now()
    for item in goals:
        for metric in item.metrics.filter(deleted_at__isnull=True):
            metric.deleted_at = now
            metric.save(update_fields=["deleted_at", "updated_at"])
        item.deleted_at = now
        item.save(update_fields=["deleted_at", "updated_at"])


def _live_metrics(goal: Goal) -> Any:
    return goal.metrics.filter(deleted_at__isnull=True)


@transaction.atomic
def add_metric(goal: Goal, data: dict[str, Any]) -> GoalMetric:
    today = local_today(goal.user)
    if goal.status != GoalStatus.ACTIVE or goal.period_end < today:
        raise _not_open()
    metrics = _live_metrics(goal)
    if metrics.count() >= MAX_METRICS:
        raise _limit(MAX_METRICS)
    errors = Errors()
    values = _metric_values(
        data, _scope_habits(goal, []), errors, "", goal.is_subgoal, _savings_source(goal)
    )
    errors.raise_if_any()
    order = (metrics.order_by("-sort_order").values_list("sort_order", flat=True).first() or 0) + 1
    metric = _create_metric(goal, values, order, today)
    from goals.services.progress import refresh_goal

    refresh_goal(goal)
    metric.refresh_from_db()
    return metric


@transaction.atomic
def update_metric(metric: GoalMetric, data: dict[str, Any]) -> GoalMetric:
    """The title always; the rest only before the period starts (R26)."""
    goal = metric.goal
    today = local_today(goal.user)
    if goal.status != GoalStatus.ACTIVE or goal.period_end < today:
        raise _not_open()
    changes = {k: v for k, v in data.items() if k != "title"}
    if "title" in data:
        metric.title = " ".join(data["title"].split())
    if changes:
        if _started(goal, today):
            raise _started_error()
        merged = {
            "title": metric.title,
            "kind": metric.kind,
            "process_source": metric.process_source,
            "habit": metric.habit_id,
            "unit": metric.unit,
            "currency": metric.currency,
            "direction": metric.direction,
            "start_value": metric.start_value,
            "minimum": metric.minimum,
            "target": metric.target,
            **changes,
        }
        errors = Errors()
        values = _metric_values(
            merged, _scope_habits(goal, []), errors, "", goal.is_subgoal, _savings_source(goal)
        )
        errors.raise_if_any()
        for name, value in values.items():
            setattr(metric, name, value)
        metric.current_value = metric.start_value
        if metric.kind == MetricKind.OUTCOME:
            reading = metric.readings.filter(is_start=True).first()
            if reading is None:
                MetricReading.objects.create(
                    user=goal.user,
                    metric=metric,
                    local_date=today,
                    value=int(metric.start_value or 0),
                    is_start=True,
                )
            elif reading.value != metric.start_value:
                reading.value = int(metric.start_value or 0)
                reading.updated_at = timezone.now()
                reading.save(update_fields=["value", "updated_at"])
        else:
            metric.readings.all().delete()
    metric.save()
    from goals.services.progress import refresh_goal

    refresh_goal(goal)
    metric.refresh_from_db()
    return metric


@transaction.atomic
def delete_metric(metric: GoalMetric) -> None:
    goal = metric.goal
    if _started(goal, local_today(goal.user)):
        raise _started_error()
    if _live_metrics(goal).count() <= 1:
        raise ApiError(409, ErrorCode.GOAL_METRIC_REQUIRED, _("A goal keeps at least one metric."))
    metric.deleted_at = timezone.now()
    metric.save(update_fields=["deleted_at", "updated_at"])
    from goals.services.progress import refresh_goal

    refresh_goal(goal)


def _feeding(habit: Any, goal: Goal) -> Any:
    owner = goal.subgoal_of or goal
    return GoalMetric.objects.filter(
        goal__in=[owner, *owner.subgoals.live()],
        habit=habit,
        deleted_at__isnull=True,
    )


def check_habit_can_leave(habit: Any, goal: Goal) -> None:
    """Once the period started, a habit feeding a process metric stays (flow 14, decision 3)."""
    if (
        goal.status == GoalStatus.ACTIVE
        and _started(goal, local_today(goal.user))
        and _feeding(habit, goal).exists()
    ):
        raise ApiError(
            409,
            ErrorCode.HABIT_FEEDS_METRIC,
            _("This habit feeds a metric of its goal: it stays until the goal closes."),
        )


def habit_left_goal(habit: Any, goal: Goal) -> None:
    """Process metrics of an open `goal` that read `habit` stop reading it; a
    closed goal keeps them as they were."""
    from core.models import update_with_change_seq

    if goal.status != GoalStatus.ACTIVE:
        return
    update_with_change_seq(_feeding(habit, goal), habit=None)
