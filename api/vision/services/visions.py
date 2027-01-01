"""The vision and its objectives (flow 21, R32)."""

from datetime import date, datetime
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Max
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    OPEN_OBJECTIVE,
    CheckpointResult,
    Currency,
    GoalStatus,
    MetricDirection,
    MetricUnit,
    ObjectiveStatus,
    ObjectiveType,
)
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.services.rules import Errors
from vision.models import Objective, ObjectiveReading, Vision
from vision.services.checkpoints import add_checkpoint, ensure_free, live_checkpoints, remove
from vision.services.periods import ensure_year_open
from vision.services.progress import is_met, reached, refresh_objective, task_counts

MAX_ACTIVE_PER_AREA = 5
MAX_PERCENT = 100
MEASURE_FIELDS = ("unit", "currency", "direction", "start_value", "minimum", "target", "habit")


def _not_found() -> ApiError:
    return ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))


def vision_for(user: Any, year: int) -> Vision:
    vision = Vision.objects.filter(user=user, year=year).first()
    if vision is None:
        raise _not_found()
    return vision


def ensure_plannable_year(user: Any, year: int) -> None:
    """The current year or the next one: at most two consecutive years."""
    current = local_today(user).year
    if year not in (current, current + 1):
        raise ApiError(
            422,
            ErrorCode.VISION_YEAR_INVALID,
            _("Plan the current year or the next one."),
        )


def _one_line(value: str | None) -> str | None:
    return " ".join((value or "").split()) or None


def save_vision(user: Any, year: int, data: dict[str, Any]) -> tuple[Vision, bool]:
    """Creates the vision of a year or edits its cover. A request without `title` keeps the
    saved one, so an app that does not know the field yet never erases it."""
    ensure_plannable_year(user, year)
    values = {"phrase": _one_line(data.get("phrase"))}
    if "title" in data:
        values["title"] = _one_line(data["title"])
    vision = Vision.objects.filter(user=user, year=year).first()
    created = vision is None
    if vision is None:
        try:
            with transaction.atomic():
                return Vision.objects.create(user=user, year=year, **values), True
        except IntegrityError:  # a concurrent request created it
            vision = vision_for(user, year)
            created = False
    for name, value in values.items():
        setattr(vision, name, value)
    vision.save(update_fields=[*values, "updated_at"])
    return vision, created


def objective_for(user: Any, objective_id: Any) -> Objective:
    objective = (
        Objective.objects.live()
        .filter(user=user, id=objective_id)
        .select_related("vision__user", "area", "habit", "user")
        .first()
    )
    if objective is None:
        raise _not_found()
    return objective


def _check_room(vision: Vision, area_id: Any, exclude: Any = None) -> None:
    """At most five open objectives per area. The vision row serializes the count."""
    Vision.objects.select_for_update().get(id=vision.id)
    active = Objective.objects.live().filter(
        vision=vision, area_id=area_id, status__in=OPEN_OBJECTIVE
    )
    if active.exclude(id=exclude).count() >= MAX_ACTIVE_PER_AREA:
        raise ApiError(
            422,
            ErrorCode.OBJECTIVE_LIMIT_REACHED,
            _("That area already has its most active objectives."),
            extra={"limit": MAX_ACTIVE_PER_AREA},
        )


def _area(key: str) -> Any:
    from categories.models import LifeArea

    area = LifeArea.objects.filter(key=key).first()
    if area is None:
        raise _not_found()
    return area


def _clean_text(data: dict[str, Any], errors: Errors) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if "title" in data:
        title = " ".join(data["title"].split())
        if any(char.isdigit() for char in title):
            errors.add("title", "title_has_digits", _("Titles cannot have digits."))
        elif len(title) < 3:
            errors.add("title", "min_length", _("Use at least 3 characters."))
        out["title"] = title
    if "why" in data:
        out["why"] = data["why"].strip()
        if not out["why"]:
            errors.add("why", "required", _("This field is required."))
    for name in ("verification", "item_model", "resources"):
        if name in data:
            out[name] = (data[name] or "").strip() or None
    if "priority" in data:
        out["priority"] = data["priority"]
    return out


def _check_deadline(vision: Vision, deadline: date, today: date, errors: Errors) -> None:
    if deadline.year != vision.year or deadline < today:
        errors.add("deadline", "outside_period", _("Choose a day of the year, from today on."))


def _habit_source(user: Any, habit_id: Any) -> Any:
    from habits.models import Habit

    habit = Habit.objects.live().filter(user=user, id=habit_id).first()
    if habit is None:
        raise _not_found()
    return habit


def _measure(user: Any, type_: str, data: dict[str, Any], errors: Errors) -> dict[str, Any]:
    """The stored measure, validated. A material objective counts money up to its price."""
    empty: dict[str, Any] = dict.fromkeys(MEASURE_FIELDS)
    if type_ == ObjectiveType.ACHIEVEMENT:
        for name in MEASURE_FIELDS:
            if data.get(name) is not None:
                errors.add(name, "not_allowed", _("An achievement has no measure."))
        return empty
    out = {**empty, **{k: data.get(k) for k in MEASURE_FIELDS}}
    if type_ == ObjectiveType.MATERIAL:
        for name, fixed in (("unit", MetricUnit.MONEY), ("direction", MetricDirection.UP)):
            if out[name] not in (None, fixed):
                errors.add(name, "not_allowed", _("A material objective counts money."))
            out[name] = fixed
        out["start_value"] = out["start_value"] or 0
        out["minimum"] = out["target"] if out["minimum"] is None else out["minimum"]
    out["direction"] = out["direction"] or MetricDirection.UP
    missing = [n for n in ("unit", "start_value", "minimum", "target") if out[n] is None]
    for name in missing:
        errors.add(name, "required", _("This field is required."))
    if out["unit"] == MetricUnit.MONEY:
        out["currency"] = out["currency"] or Currency.COP
    elif out["currency"] is not None:
        errors.add("currency", "not_allowed", _("Only money metrics use a currency."))
    if missing:
        return out
    start, minimum, target = out["start_value"], out["minimum"], out["target"]
    up = out["direction"] == MetricDirection.UP
    if up and not start < minimum <= target:
        errors.add("minimum", "out_of_order", _("Use start < minimum <= target."))
    if not up and not start > minimum >= target:
        errors.add("minimum", "out_of_order", _("Use start > minimum >= target."))
    if out["unit"] == MetricUnit.PERCENT and max(start, minimum, target) > MAX_PERCENT:
        errors.add("target", "max_value", _("Percentages go up to 100."))
    if out["habit"] is not None:
        habit = _habit_source(user, out["habit"])
        if not up or (habit.unit, habit.currency) != (out["unit"], out["currency"]):
            errors.add(
                "habit", "unit_mismatch", _("Choose a habit that counts the same unit, upwards.")
            )
        out["habit"] = habit
    return out


@transaction.atomic
def create_objective(vision: Vision, data: dict[str, Any]) -> Objective:
    user = vision.user
    ensure_plannable_year(user, vision.year)
    today = local_today(user)
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    area = _area(data["area"])
    errors = Errors()
    text = _clean_text(data, errors)
    deadline = data.get("deadline") or date(vision.year, 12, 31)
    _check_deadline(vision, deadline, today, errors)
    measure = _measure(user, data["type"], data, errors)
    errors.raise_if_any()
    _check_room(vision, area.id)
    objective = Objective.objects.create(
        user=user,
        vision=vision,
        area=area,
        type=data["type"],
        first_day=max(today, date(vision.year, 1, 1)),
        deadline=deadline,
        sort_order=_last_place(vision, ObjectiveStatus.PLANNED),
        **text,
        **measure,
    )
    for index, item in enumerate(data.get("checkpoints") or []):
        add_checkpoint(objective, item, prefix=f"checkpoints.{index}.")
    return refresh_objective(objective, today)


@transaction.atomic
def update_objective(objective: Objective, data: dict[str, Any]) -> Objective:
    ensure_year_open(objective.vision)
    if not objective.is_open:
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    user = objective.user
    lock_change_seq()
    errors = Errors()
    for name, value in _clean_text(data, errors).items():
        setattr(objective, name, value)
    if "deadline" in data:
        _check_deadline(objective.vision, data["deadline"], local_today(user), errors)
        late = live_checkpoints(objective).filter(period_start__gt=data["deadline"])
        if late.exists():
            errors.add("deadline", "before_checkpoint", _("Remove the later checkpoints first."))
        if _savings_of(objective).filter(deadline__gt=data["deadline"]).exists():
            errors.add("deadline", "before_savings_plan", _("Shorten its savings plans first."))
        objective.deadline = data["deadline"]
    if any(name in data for name in MEASURE_FIELDS):
        current = {name: getattr(objective, name) for name in MEASURE_FIELDS}
        current["habit"] = objective.habit_id
        measure = _measure(user, objective.type, {**current, **data}, errors)
        changed = (measure["unit"], measure["currency"]) != (objective.unit, objective.currency)
        if changed and objective.readings.exists():
            errors.add("unit", "immutable", _("Delete its values before changing the unit."))
        if _savings_of(objective).exists():
            _check_savings_measure(objective, measure, errors)
        for name, value in measure.items():
            setattr(objective, name, value)
        low, high = sorted((objective.start_value or 0, objective.target or 0))
        outside = (
            live_checkpoints(objective)
            .filter(result=CheckpointResult.PENDING, period_end__gte=local_today(user))
            .exclude(expected_value__range=(low, high))
        )
        if objective.is_measured and outside.exists():
            errors.add("target", "leaves_checkpoint", _("Adjust the values of its checkpoints."))
    errors.raise_if_any()
    if "area" in data and data["area"] != objective.area.key:
        area = _area(data["area"])
        if _active_goals(objective).exists():
            raise ApiError(
                409, ErrorCode.OBJECTIVE_IN_USE, _("Close its goal before changing the area.")
            )
        _check_room(objective.vision, area.id, exclude=objective.id)
        objective.area = area
    objective.save()
    return refresh_objective(objective)


def _check_savings_measure(objective: Objective, measure: dict[str, Any], errors: Errors) -> None:
    """With savings plans the objective keeps counting that money, upwards and without a habit
    (flow 24, decisions 2 and 3)."""
    for name in ("unit", "currency", "direction"):
        if measure[name] != getattr(objective, name):
            errors.add(name, "immutable", _("Delete its savings plans before changing this."))
    if measure["habit"] is not None:
        errors.add("habit", "has_savings_plan", _("Its savings plans already give its value."))


def _active_goals(objective: Objective) -> Any:
    from goals.models import Goal

    return Goal.objects.live().filter(
        objective=objective, subgoal_of=None, status=GoalStatus.ACTIVE
    )


def _last_place(vision: Vision, status: str) -> int:
    """After every other card of its column."""
    top = (
        Objective.objects.live()
        .filter(vision=vision, status=status)
        .aggregate(top=Max("sort_order"))["top"]
    )
    return 0 if top is None else top + 1


def _set_status(objective: Objective, status: str, **values: Any) -> Objective:
    if objective.status != status:
        objective.sort_order = _last_place(objective.vision, status)
    objective.status = status
    if status == ObjectiveStatus.PLANNED:
        objective.started_on = None
    elif status != ObjectiveStatus.DROPPED and objective.started_on is None:
        objective.started_on = max(local_today(objective.user), objective.first_day)
    objective.achieved_on = values.get("achieved_on")
    objective.drop_note = values.get("drop_note")
    objective.save()
    return refresh_objective(objective)


def _achieved_day(objective: Objective, achieved_on: date | None) -> date:
    today = local_today(objective.user)
    day = achieved_on or today
    if day > today or day < objective.first_day:
        errors = Errors()
        errors.add("achieved_on", "outside_period", _("Choose a day up to today."))
        errors.raise_if_any()
    return day


def _ensure_met(objective: Objective) -> None:
    """Only what is met is achieved (R32). One that is achieved already stays."""
    if objective.status == ObjectiveStatus.ACHIEVED or is_met(objective) is not False:
        return
    if objective.is_measured:
        # A value just under the target rounds to 100.
        detail = _("It is not met yet: it is at %(progress)s%%.") % {
            "progress": min(int(objective.progress_pct), 99)
        }
    else:
        done, total = task_counts(objective)
        detail = _("It is not met yet: tasks done, %(done)s of %(total)s.") % {
            "done": done,
            "total": total,
        }
    raise ApiError(422, ErrorCode.OBJECTIVE_NOT_MET, detail)


@transaction.atomic
def achieve_recorded(objective: Objective, day: date) -> bool:
    """What a new record does to an open measured objective whose value is at its target: it is
    achieved on the day of that value (R32). Only a record calls it, so one the user took back
    stays open until the next. An achievement never moves by itself, nor does a year that ended."""
    if (
        not objective.is_open
        or not is_met(objective)
        or not objective.is_measured
        or objective.vision.year < local_today(objective.user).year
    ):
        return False
    lock_change_seq()
    _set_status(objective, ObjectiveStatus.ACHIEVED, achieved_on=day)
    return True


@transaction.atomic
def achieve_objective(
    objective: Objective, achieved_on: date | None, reviewing: bool = False
) -> Objective:
    """Only when it is met. Its active goal keeps running until it closes (flow 21, decision 11). Only the review of
    the last quarter changes the state of an objective of a year that ended (R32)."""
    if not reviewing:
        ensure_year_open(objective.vision)
    _ensure_met(objective)
    day = _achieved_day(objective, achieved_on)
    return _set_status(objective, ObjectiveStatus.ACHIEVED, achieved_on=day)


@transaction.atomic
def drop_objective(objective: Objective, note: str | None, reviewing: bool = False) -> Objective:
    if not reviewing:
        ensure_year_open(objective.vision)
    return _set_status(objective, ObjectiveStatus.DROPPED, drop_note=(note or "").strip() or None)


@transaction.atomic
def reopen_objective(objective: Objective, reviewing: bool = False) -> Objective:
    if not reviewing:
        ensure_year_open(objective.vision)
    if objective.is_open:
        return objective
    lock_change_seq()
    _check_room(objective.vision, objective.area_id, exclude=objective.id)
    return _set_status(objective, ObjectiveStatus.ACTIVE)


def start_objective(objective: Objective) -> None:
    """Its first habit, goal or savings plan moves it from To start to In progress
    (flow 27, decision 4)."""
    if objective.status == ObjectiveStatus.PLANNED:
        lock_change_seq()
        _set_status(objective, ObjectiveStatus.ACTIVE)


@transaction.atomic
def move_objective(objective: Objective, status: str, before: Any = None) -> Objective:
    """Take a card to a column of the board and put it before another one, or last
    (flow 27). The order is saved for the whole column."""
    ensure_year_open(objective.vision)
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    Vision.objects.select_for_update().get(id=objective.vision_id)
    objective.refresh_from_db()
    if objective.status != status:
        if status == ObjectiveStatus.ACHIEVED:
            _ensure_met(objective)
            _set_status(
                objective, ObjectiveStatus.ACHIEVED, achieved_on=_achieved_day(objective, None)
            )
        else:
            if not objective.is_open:
                _check_room(objective.vision, objective.area_id, exclude=objective.id)
            _set_status(objective, status)
    column = list(
        Objective.objects.live()
        .filter(vision=objective.vision, status=status)
        .exclude(id=objective.id)
    )
    place = len(column)
    if before is not None:
        found = [index for index, row in enumerate(column) if row.id == before]
        if not found:
            errors = Errors()
            errors.add("before", "not_found", _("Choose a card of that column."))
            errors.raise_if_any()
        place = found[0]
    column.insert(place, objective)
    for index, row in enumerate(column):
        if row.sort_order != index:
            row.sort_order = index
            row.save(update_fields=["sort_order", "updated_at"])
    return objective


@transaction.atomic
def delete_objective(objective: Objective) -> None:
    from plans.services.savings import delete_all

    ensure_year_open(objective.vision)
    lock_change_seq()
    titles = (
        _active_goals(objective).order_by("period_start", "title").values_list("title", flat=True)
    )
    if titles:
        raise ApiError(
            409,
            ErrorCode.OBJECTIVE_IN_USE,
            _("Close these goals first, or take them out of the objective: %(goals)s.")
            % {"goals": ", ".join(titles)},
        )
    checkpoints = list(live_checkpoints(objective))
    ensure_free(checkpoints)
    remove(checkpoints)
    delete_all(objective)
    objective.images.all().delete()
    objective.deleted_at = timezone.now()
    objective.save(update_fields=["deleted_at", "updated_at"])


# -------------------------------------------------------------------- readings


def _savings_of(objective: Objective) -> Any:
    from plans.services.savings import plans_of

    return plans_of(objective)


def takes_records(objective: Objective, at: datetime | None) -> bool:
    """An open one. What a device recorded (`at`) also enters an achieved one: an earlier record
    of the same queue may have just achieved it."""
    return objective.is_open or (at is not None and objective.status == ObjectiveStatus.ACHIEVED)


def _check_recordable(objective: Objective, at: datetime | None) -> None:
    if not takes_records(objective, at):
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    if not objective.is_measured or objective.habit_id is not None:
        raise ApiError(
            422,
            ErrorCode.OBJECTIVE_COMPUTED,
            _("This objective takes no values: it has no measure or a habit counts it."),
        )
    if _savings_of(objective).exists():
        raise ApiError(
            422, ErrorCode.OBJECTIVE_COMPUTED, _("The savings plans give this objective its value.")
        )


def _check_reading(objective: Objective, data: dict[str, Any]) -> None:
    errors = Errors()
    last = min(objective.deadline, local_today(objective.user))
    if not objective.first_day <= data["local_date"] <= last:
        errors.add("local_date", "outside_period", _("Choose a day up to today."))
    if objective.unit == MetricUnit.PERCENT and data["value"] > MAX_PERCENT:
        errors.add("value", "max_value", _("Percentages go up to 100."))
    errors.raise_if_any()


@transaction.atomic
def record_reading(
    objective: Objective, data: dict[str, Any], at: datetime | None = None
) -> tuple[ObjectiveReading, bool]:
    """One value per day: the same day replaces it. True when created. `at` is when a device
    recorded it: one made before the year ended is kept even when it arrives later."""
    ensure_year_open(objective.vision, at)
    lock_change_seq()
    Objective.objects.select_for_update().get(id=objective.id)
    objective.refresh_from_db()
    _check_recordable(objective, at)
    _check_reading(objective, data)
    reading, created = ObjectiveReading.objects.update_or_create(
        objective=objective,
        local_date=data["local_date"],
        defaults={
            "user": objective.user,
            "value": data["value"],
            "note": (data.get("note") or "").strip() or None,
        },
    )
    refresh_objective(objective)
    if reached(objective, reading.value, objective.target):
        achieve_recorded(objective, reading.local_date)
    return reading, created


def push_objective_reading(
    user: Any, values: dict[str, Any], updated_at: datetime
) -> tuple[ObjectiveReading, str]:
    """A value recorded on a device (flow 27). A day keeps one: a newer value replaces the
    stored one, whose id the device takes, and an older one is a conflict."""
    objective = objective_for(user, values["objective"])
    day = {"objective": objective, "local_date": values["local_date"]}
    existing = ObjectiveReading.objects.filter(**day).first()
    if existing is not None and updated_at <= existing.updated_at:
        return existing, "duplicate" if updated_at == existing.updated_at else "conflict"
    taken = ObjectiveReading.objects.filter(id=values["id"]).exclude(**day).first()
    if taken is not None:
        if taken.user_id != user.id:
            raise _not_found()
        errors = Errors()
        errors.add("local_date", "immutable", _("Cannot change."))
        errors.raise_if_any()
    if existing is None:
        ObjectiveReading(id=values["id"], user=user, value=values["value"], **day).save(
            force_insert=True
        )
    reading, _created = record_reading(objective, values, updated_at)
    ObjectiveReading.objects.filter(id=reading.id).update(updated_at=updated_at)
    reading.refresh_from_db()
    return reading, "applied"


def reading_for(user: Any, reading_id: Any) -> ObjectiveReading:
    reading = (
        ObjectiveReading.objects.filter(
            user=user, id=reading_id, objective__deleted_at__isnull=True
        )
        .select_related("objective__user", "objective__habit", "objective__vision__user")
        .first()
    )
    if reading is None:
        raise _not_found()
    return reading


@transaction.atomic
def delete_reading(reading: ObjectiveReading) -> None:
    objective = reading.objective
    ensure_year_open(objective.vision)
    if not objective.is_open:
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    reading.delete()
    refresh_objective(objective)
