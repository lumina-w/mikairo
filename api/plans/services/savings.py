"""The savings plans of an objective measured in money (flow 24, R36).

An objective with plans takes its value from them. Every change locks the objective's row after
the change_seq lock (ADR 0013), so two contributions never check the same balance. The app only
records amounts: it never moves money.
"""

from collections import defaultdict
from datetime import date, datetime
from typing import Any

from django.db import transaction
from django.db.models import Q, QuerySet, Sum
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    CheckpointResult,
    GoalStatus,
    MetricDirection,
    MetricUnit,
    ProcessSource,
    SavingsFrequency,
)
from core.errors import ApiError, ErrorCode, field_error
from core.models import SyncTombstone, lock_change_seq
from core.time import local_today
from habits.services.rules import Errors
from plans.models import SavingsMovement, SavingsPlan
from plans.savings import Figures, Terms, expected_on, figures
from vision.models import Checkpoint, Objective
from vision.services.periods import ensure_year_open
from vision.services.progress import reached

MAX_PLANS = 5
LAST_DAY = {
    SavingsFrequency.WEEKLY: 7,
    SavingsFrequency.BIWEEKLY: 7,
    SavingsFrequency.MONTHLY: 31,
}
PLAN_FIELDS = ("name", "total", "deadline", "frequency", "day")


# --------------------------------------------------------------------- reading


def _not_found() -> ApiError:
    return ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))


def plans_of(objective: Objective) -> QuerySet[SavingsPlan]:
    return SavingsPlan.objects.filter(objective=objective, deleted_at__isnull=True).order_by(
        "created_at"
    )


def plan_for(user: Any, plan_id: Any) -> SavingsPlan:
    plan = (
        SavingsPlan.objects.filter(
            user=user,
            id=plan_id,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
        )
        .select_related("objective__user", "objective__habit", "objective__vision__user", "user")
        .first()
    )
    if plan is None:
        raise _not_found()
    return plan


def movement_for(user: Any, movement_id: Any) -> SavingsMovement:
    movement = (
        SavingsMovement.objects.filter(
            user=user,
            id=movement_id,
            plan__deleted_at__isnull=True,
            plan__objective__deleted_at__isnull=True,
        )
        .select_related(
            "plan__objective__user", "plan__objective__habit", "plan__objective__vision__user"
        )
        .first()
    )
    if movement is None:
        raise _not_found()
    return movement


def terms_of(plan: SavingsPlan, currency: str) -> Terms:
    return Terms(
        total=plan.total,
        starting=plan.starting_amount,
        currency=currency,
        frequency=plan.frequency,
        day=plan.day,
        first_day=plan.first_day,
        deadline=plan.deadline,
    )


def _loaded(objective: Objective) -> list[SavingsPlan]:
    return list(plans_of(objective).select_related("objective"))


def with_figures(
    user: Any, plans: list[SavingsPlan], today: date
) -> list[tuple[SavingsPlan, Figures]]:
    """Plans of a user with their numbers of today, in one query however many they are. Each
    needs its objective loaded: it has the currency."""
    movements: dict[Any, list[tuple[date, int]]] = defaultdict(list)
    for plan_id, day, amount in SavingsMovement.objects.filter(plan__in=plans).values_list(
        "plan_id", "local_date", "amount"
    ):
        movements[plan_id].append((day, amount))
    weeks = user.weeks
    return [
        (p, figures(terms_of(p, str(p.objective.currency)), weeks, movements[p.id], today))
        for p in plans
    ]


def savings_list(objective: Objective) -> dict[str, Any]:
    """The plans and what each open checkpoint would expect if they are followed."""
    today = local_today(objective.user)
    rows = with_figures(objective.user, _loaded(objective), today)
    return {
        "objective": objective.id,
        "currency": objective.currency,
        "editable": objective.is_open and objective.vision.year >= today.year,
        "plans": rows,
        "checkpoints": _proposals(objective, rows, today),
    }


def _open_checkpoints(objective: Objective, today: date) -> QuerySet[Checkpoint]:
    return objective.checkpoints.filter(
        deleted_at__isnull=True, result=CheckpointResult.PENDING, period_end__gte=today
    ).order_by("period_end", "span")


def _proposals(
    objective: Objective, rows: list[tuple[SavingsPlan, Figures]], today: date
) -> list[dict[str, Any]]:
    if not rows:
        return []
    weeks, currency = objective.user.weeks, str(objective.currency)
    low, high = objective.start_value or 0, objective.target or 0
    proposals = []
    for checkpoint in _open_checkpoints(objective, today):
        value = sum(
            expected_on(terms_of(plan, currency), weeks, now, checkpoint.period_end, today)
            for plan, now in rows
        )
        proposals.append(
            {
                "checkpoint": checkpoint.id,
                "span": checkpoint.span,
                "period_start": checkpoint.period_start,
                "expected_value": checkpoint.expected_value,
                "proposed_value": min(max(value, low), high),
            }
        )
    return proposals


# --------------------------------------------------- what reads the saved money


def saved_on(objective: Objective, day: date) -> int | None:
    """What the plans of the objective had at the end of `day`; None when no plan counted yet."""
    plans = list(plans_of(objective).values_list("id", "starting_amount", "first_day"))
    if not plans or (
        day < local_today(objective.user) and day < min(first for _id, _amount, first in plans)
    ):
        return None
    moved = SavingsMovement.objects.filter(
        plan__in=[plan_id for plan_id, _amount, _first in plans], local_date__lte=day
    ).aggregate(sum=Sum("amount"))["sum"]
    return sum(amount for _id, amount, _first in plans) + (moved or 0)


def saved_between(objective: Objective, first_day: date, last_day: date) -> int:
    """What was put aside in those days, withdrawals taken off (decision 9)."""
    moved = SavingsMovement.objects.filter(
        plan__objective=objective,
        plan__deleted_at__isnull=True,
        local_date__range=(first_day, last_day),
    ).aggregate(sum=Sum("amount"))["sum"]
    return max(moved or 0, 0)


def _refresh(objective: Objective) -> None:
    from goals.models import Goal
    from goals.services.progress import refresh_goal
    from vision.services.progress import refresh_objective

    refresh_objective(objective)
    for goal in (
        Goal.objects.live()
        .filter(
            status=GoalStatus.ACTIVE,
            metrics__process_source=ProcessSource.SAVINGS_TOTAL,
            metrics__deleted_at__isnull=True,
        )
        .filter(id__in=_goals_of(objective))
        .distinct()
    ):
        refresh_goal(goal)


def _goals_of(objective: Objective) -> list[Any]:
    """The goals linked to it or to its checkpoints, and their sub-goals."""
    from goals.models import Goal

    linked = Q(objective=objective) | Q(checkpoint__objective=objective)
    parents = Goal.objects.live().filter(linked).values_list("id")
    children = Goal.objects.live().filter(subgoal_of__in=parents).values_list("id", flat=True)
    return [*(row[0] for row in parents), *children]


# ----------------------------------------------------------------------- plans


def _editable(objective: Objective, at: datetime | None = None) -> Objective:
    """Lock the objective after the change_seq lock and refuse one that is not active or whose
    year ended before `at`, when a device made the change."""
    from vision.services.visions import takes_records

    ensure_year_open(objective.vision, at)
    lock_change_seq()
    Objective.objects.select_for_update().get(id=objective.id)
    objective.refresh_from_db()
    if not takes_records(objective, at):
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    return objective


def ensure_available(objective: Objective) -> None:
    if objective.unit != MetricUnit.MONEY or objective.direction != MetricDirection.UP:
        raise ApiError(
            422,
            ErrorCode.SAVINGS_NOT_AVAILABLE,
            _("Only an objective that counts money upwards takes a savings plan."),
        )
    if objective.habit_id is not None:
        raise ApiError(
            422,
            ErrorCode.OBJECTIVE_COMPUTED,
            _("A habit counts this objective. Remove it from the objective first."),
        )


def _clean(
    objective: Objective, values: dict[str, Any], today: date, check_deadline: bool = True
) -> dict[str, Any]:
    errors = Errors()
    values = {**values, "name": " ".join(values["name"].split())}
    if not values["name"]:
        errors.add("name", "blank", _("Enter a name."))
    if values["total"] <= values["starting_amount"]:
        errors.add("total", "out_of_order", _("Use a total above what is already saved."))
    if not 1 <= values["day"] <= LAST_DAY[values["frequency"]]:
        errors.add("day", "out_of_range", _("Choose a day of that frequency."))
    if check_deadline and not (
        max(today, values["first_day"]) <= values["deadline"] <= objective.deadline
    ):
        errors.add(
            "deadline", "outside_period", _("Choose a day from today to the objective's deadline.")
        )
    errors.raise_if_any()
    return values


def _new_plan(objective: Objective, data: dict[str, Any], today: date) -> SavingsPlan:
    ensure_available(objective)
    if plans_of(objective).count() >= MAX_PLANS:
        raise ApiError(
            422,
            ErrorCode.SAVINGS_LIMIT_REACHED,
            _("This objective already has its most savings plans."),
            extra={"limit": MAX_PLANS},
        )
    values = {
        "name": data["name"],
        "total": data["total"],
        "starting_amount": data.get("starting_amount") or 0,
        "deadline": data.get("deadline") or objective.deadline,
        "frequency": data["frequency"],
        "day": data["day"],
        "first_day": max(today, objective.first_day),
    }
    return SavingsPlan(user=objective.user, objective=objective, **_clean(objective, values, today))


def preview(objective: Objective, data: dict[str, Any]) -> dict[str, Any]:
    """The numbers of a plan that is not saved, next to the ones the objective has."""
    ensure_year_open(objective.vision)
    if not objective.is_open:
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    today = local_today(objective.user)
    plan = _new_plan(objective, data, today)
    rows = with_figures(objective.user, _loaded(objective), today)
    new = figures(terms_of(plan, str(objective.currency)), objective.user.weeks, [], today)
    return {
        "contribution": new.contribution,
        "periods_left": new.periods_left,
        "due_on": new.due_on,
        "checkpoints": _proposals(objective, [*rows, (plan, new)], today),
    }


@transaction.atomic
def create_plan(objective: Objective, data: dict[str, Any]) -> dict[str, Any]:
    from vision.services.visions import achieve_recorded, start_objective

    objective = _editable(objective)
    _new_plan(objective, data, local_today(objective.user)).save(force_insert=True)
    start_objective(objective)
    _refresh(objective)
    body = savings_list(objective)
    if data.get("fill_checkpoints"):
        _fill(body["checkpoints"])
        body = savings_list(objective)
    # What was already saved can be the whole target.
    if data.get("starting_amount") and achieve_recorded(objective, local_today(objective.user)):
        body = savings_list(objective)
    return body


@transaction.atomic
def fill_checkpoints(objective: Objective) -> dict[str, Any]:
    """Open checkpoints take the amounts of the plans, only when the user asks (decision 7)."""
    objective = _editable(objective)
    _fill(savings_list(objective)["checkpoints"])
    return savings_list(objective)


def _fill(proposals: list[dict[str, Any]]) -> None:
    rows = Checkpoint.objects.in_bulk([p["checkpoint"] for p in proposals])
    for proposal in proposals:
        checkpoint = rows[proposal["checkpoint"]]
        if checkpoint.expected_value != proposal["proposed_value"]:
            checkpoint.expected_value = proposal["proposed_value"]
            checkpoint.save(update_fields=["expected_value", "updated_at"])


@transaction.atomic
def update_plan(plan: SavingsPlan, data: dict[str, Any]) -> dict[str, Any]:
    objective = _editable(plan.objective)
    plan = plan_for(objective.user, plan.id)
    values = {name: getattr(plan, name) for name in (*PLAN_FIELDS, "starting_amount", "first_day")}
    values |= {name: data[name] for name in PLAN_FIELDS if name in data}
    moved = values["deadline"] != plan.deadline
    values = _clean(objective, values, local_today(objective.user), check_deadline=moved)
    for name in PLAN_FIELDS:
        setattr(plan, name, values[name])
    plan.save(update_fields=[*PLAN_FIELDS, "updated_at"])
    return savings_list(objective)


@transaction.atomic
def delete_plan(plan: SavingsPlan) -> dict[str, Any]:
    objective = _editable(plan.objective)
    _remove(plan)
    _refresh(objective)
    return savings_list(objective)


def _remove(plan: SavingsPlan) -> None:
    """The movements are erased, not hidden: they are amounts of money."""
    plan.movements.all().delete()
    plan.deleted_at = timezone.now()
    plan.save(update_fields=["deleted_at", "updated_at"])


def delete_all(objective: Objective) -> None:
    for plan in plans_of(objective):
        _remove(plan)


# ------------------------------------------------------------------- movements


def _clean_movement(plan: SavingsPlan, movement: SavingsMovement) -> None:
    objective = plan.objective
    errors = Errors()
    last = min(objective.deadline, local_today(objective.user))
    if not plan.first_day <= movement.local_date <= last:
        errors.add("local_date", "outside_period", _("Choose a day of the plan, up to today."))
    if movement.amount == 0:
        errors.add("amount", "zero", _("Enter an amount."))
    errors.raise_if_any()


def _check_balance(plan: SavingsPlan) -> None:
    """What is saved is never below zero at the end of any day (decision 8)."""
    saved = plan.starting_amount
    for row in (
        plan.movements.values("local_date").annotate(sum=Sum("amount")).order_by("local_date")
    ):
        saved += row["sum"]
        if saved < 0:
            raise ApiError(
                422,
                ErrorCode.SAVINGS_BALANCE_NEGATIVE,
                _("That leaves the plan with less than zero."),
            )


def _write(
    plan: SavingsPlan, movement: SavingsMovement, data: dict[str, Any], at: datetime
) -> None:
    from vision.services.visions import achieve_recorded

    for name in ("amount", "local_date"):
        if name in data:
            setattr(movement, name, data[name])
    if "note" in data:
        movement.note = (data["note"] or "").strip() or None
    _clean_movement(plan, movement)
    movement.updated_at = at
    movement.save()
    _check_balance(plan)
    objective = plan.objective
    before = objective.current_value or 0
    _refresh(objective)
    if (objective.current_value or 0) > before:
        achieve_recorded(objective, _day_of_saving(objective, movement.local_date))


def _day_of_saving(objective: Objective, since: date) -> date:
    """The first day, from the one of the movement, on which the target was saved: a movement of
    the past can complete it on the day of a later one."""
    later = (
        SavingsMovement.objects.filter(
            plan__objective=objective, plan__deleted_at__isnull=True, local_date__gte=since
        )
        .order_by("local_date")
        .values_list("local_date", flat=True)
        .distinct()
    )
    for day in later:
        if reached(objective, saved_on(objective, day), objective.target):
            return day
    return since


def movements_of(plan: SavingsPlan) -> QuerySet[SavingsMovement]:
    return plan.movements.order_by("-local_date", "-created_at")


@transaction.atomic
def add_movement(plan: SavingsPlan, data: dict[str, Any]) -> SavingsMovement:
    _editable(plan.objective)
    plan = plan_for(plan.user, plan.id)
    movement = SavingsMovement(user=plan.user, plan=plan)
    _write(plan, movement, data, timezone.now())
    return movement


@transaction.atomic
def update_movement(movement: SavingsMovement, data: dict[str, Any]) -> SavingsMovement:
    _editable(movement.plan.objective)
    movement = movement_for(movement.user, movement.id)
    _write(movement.plan, movement, data, timezone.now())
    return movement


@transaction.atomic
def delete_movement(movement: SavingsMovement) -> None:
    _editable(movement.plan.objective)
    plan = movement_for(movement.user, movement.id).plan
    movement.delete()
    _check_balance(plan)
    _refresh(plan.objective)


def push_movement(
    user: Any, values: dict[str, Any], updated_at: datetime
) -> tuple[SavingsMovement, str]:
    """A movement recorded on a device (R30). Each one has its own id, so two devices add up;
    the same id again is a correction, and the latest wins. A deleted one stays deleted."""
    existing = SavingsMovement.objects.filter(user=user, id=values["id"]).first()
    if existing is None:
        if SyncTombstone.objects.filter(
            user=user, entity="savings_movement", object_id=values["id"]
        ).exists():
            raise _not_found()
        plan = plan_for(user, values["plan"])
        movement = SavingsMovement(id=values["id"], user=user, plan=plan)
    else:
        if updated_at <= existing.updated_at:
            return existing, "duplicate" if updated_at == existing.updated_at else "conflict"
        movement = movement_for(user, existing.id)
        plan = movement.plan
        if values["plan"] != plan.id:
            raise field_error("plan", "immutable", _("Cannot change."))
    _editable(plan.objective, updated_at)
    _write(plan, movement, values, updated_at)
    return movement, "applied"
