"""The weekly routine of a goal or a checkpoint (flow 23, R37).

A routine is versioned by week: a change is saved in the version that starts next week, so past
weeks keep the lists they had. Marks are apart from the habit's logs and never touch them.
"""

import uuid
from collections import Counter
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import Frequency, MonthlyMode
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_date_of, local_today
from habits.models import Habit, HabitStatus
from habits.schedule import ALL_DAYS
from habits.services.rules import Errors
from plans.models import Routine, RoutineMark
from plans.services.owners import Kind, Owner, owner_for, owner_of

MAX_LISTS_PER_DAY = 3
MAX_ITEMS = 20


# ---------------------------------------------------------------------- errors


def _needs_parent_goal() -> ApiError:
    return ApiError(
        422, ErrorCode.ROUTINE_NEEDS_PARENT_GOAL, _("The routine of a sub-goal goes in its goal.")
    )


def _closed() -> ApiError:
    return ApiError(
        409, ErrorCode.ROUTINE_CLOSED, _("Its period is over or its objective is not active.")
    )


def _day_closed() -> ApiError:
    return ApiError(
        422, ErrorCode.ROUTINE_DAY_CLOSED, _("Only the days of the current week can be ticked.")
    )


def _limit(limit: int) -> ApiError:
    return ApiError(
        422,
        ErrorCode.ROUTINE_LIMIT_REACHED,
        _("The routine takes no more on that day."),
        extra={"limit": limit},
    )


# --------------------------------------------------------------------- reading


def routine_owner(user: Any, kind: Kind, owner_id: Any) -> Owner:
    return owner_for(user, kind, owner_id, subgoal_error=_needs_parent_goal)


def _of(owner: Owner) -> dict[str, Any]:
    return {owner.kind: owner.row}


def versions_of(owner: Owner) -> list[Routine]:
    return list(
        Routine.objects.filter(deleted_at__isnull=True, **_of(owner)).order_by("effective_from")
    )


def version_on(versions: Iterable[Routine], day: date) -> Routine | None:
    """The version in force on a day: the last one that started by then."""
    found = None
    for version in versions:
        if version.effective_from <= day:
            found = version
    return found


def linked_habits(owner: Owner) -> list[Habit]:
    """The live habits of the goal and its sub-goals, or of the checkpoint."""
    habits = Habit.objects.live().filter(user=owner.row.user)
    if owner.kind == "goal":
        habits = habits.filter(goal__in=[owner.row, *owner.row.subgoals.live()])
    else:
        habits = habits.filter(checkpoint=owner.row)
    return list(habits)


def weekdays_of(habit: Habit) -> tuple[int, ...]:
    """The ISO weekdays the habit can be due on (decision 4)."""
    if habit.frequency == Frequency.QUARTERLY or habit.monthly_mode in (
        MonthlyMode.MONTH_DAYS,
        MonthlyMode.ANY_DAY,
    ):
        return ALL_DAYS
    return tuple(habit.schedule_days or ALL_DAYS)


def saves_on(owner: Owner, versions: list[Routine], today: date) -> date | None:
    """From which day a change saved now applies, or None when no week is left (decision 5).

    The first version starts today, or on the first day of the period, and is corrected in
    place until its first week ends. Any later change starts on the next week.
    """
    if not versions:
        first = max(today, owner.first_day)
    elif len(versions) == 1 and today <= _week_end(owner, versions[0].effective_from):
        first = versions[0].effective_from
    else:
        first = _week_end(owner, today) + timedelta(days=1)
    return first if first <= owner.last_day else None


def _week_end(owner: Owner, day: date) -> date:
    return owner.row.user.weeks.bounds(day)[1]


def is_open(owner: Owner) -> bool:
    if owner.closed_at is not None:
        return False
    if owner.kind == "goal":
        return True
    from vision.services.checkpoints import plannable

    try:
        plannable(owner.row.user, owner.row.id)
    except ApiError:
        return False
    return True


def routine_view(owner: Owner, week_of: date | None = None) -> dict[str, Any]:
    """One week of the routine and, when it is the current one, the change that waits."""
    user = owner.row.user
    today = local_today(user)
    start, end = user.weeks.bounds(week_of or today)
    versions = versions_of(owner)
    current = version_on(versions, end)
    waiting = None
    if start <= today <= end:
        waiting = next((v for v in versions if v.effective_from > end), None)
    habits = {str(h.id): h for h in linked_habits(owner)}
    items = [item["id"] for lst in (current.lists if current else []) for item in lst["items"]]
    marks = RoutineMark.objects.filter(user=user, item__in=items, local_date__range=(start, end))
    editable = is_open(owner)
    return {
        "checkpoint": owner.row.id if owner.kind == "checkpoint" else None,
        "goal": owner.row.id if owner.kind == "goal" else None,
        "editable": editable,
        "saves_on": saves_on(owner, versions, today) if editable else None,
        "week_start": start,
        "week_end": end,
        "current": _shown(current, habits),
        "waiting": _shown(waiting, habits),
        "marks": list(marks),
        "copy_from": _suggestion(owner, habits) if editable and not versions else None,
    }


def _shown(version: Routine | None, habits: dict[str, Habit]) -> dict[str, Any] | None:
    if version is None:
        return None
    return {
        "id": version.id,
        "effective_from": version.effective_from,
        "lists": [
            {**lst, "in_today": _runs(habits.get(lst["habit"]), lst["weekday"])}
            for lst in version.lists
        ],
    }


def _runs(habit: Habit | None, weekday: int) -> bool:
    """Whether a list still shows in Today: its habit is linked, active and due then."""
    return (
        habit is not None and habit.status == HabitStatus.ACTIVE and weekday in weekdays_of(habit)
    )


def _suggestion(owner: Owner, habits: dict[str, Habit]) -> dict[str, Any] | None:
    """The latest routine of another period with a list of a habit linked here (decision 8)."""
    previous = (
        Routine.objects.filter(user=owner.row.user, deleted_at__isnull=True)
        .exclude(**_of(owner))
        .filter(effective_from__lte=owner.last_day)
        .select_related("goal", "checkpoint__objective")
        .order_by("-effective_from", "-created_at")[:20]
    )
    for version in previous:
        if any(lst["habit"] in habits for lst in version.lists):
            source = owner_of(version)
            title = version.goal.title if version.goal else source.row.objective.title
            return {"goal": version.goal_id, "checkpoint": version.checkpoint_id, "title": title}
    return None


def routine_for(user: Any, kind: Kind, owner_id: Any, week_of: date | None) -> dict[str, Any]:
    return routine_view(routine_owner(user, kind, owner_id), week_of)


# ---------------------------------------------------------------------- saving


def _editable(user: Any, kind: Kind, owner_id: Any) -> Owner:
    """Lock the owner after the change_seq lock (ADR 0013) and refuse a closed one."""
    from vision.services.checkpoints import plannable

    lock_change_seq()
    owner = owner_for(user, kind, owner_id, lock=True, subgoal_error=_needs_parent_goal)
    if owner.closed_at is not None:
        raise _closed()
    if kind == "checkpoint":
        plannable(user, owner_id)  # its planning window, a goal of its own, a half-year
    return owner


def _clean_lists(
    owner: Owner, data: list[dict[str, Any]], known: dict[str, dict[str, Any]]
) -> list[dict[str, Any]]:
    """The lists as they are stored. A list kept as it was is not checked against its habit:
    it may have changed since, and it must not block the rest (decision 4)."""
    habits = {str(h.id): h for h in linked_habits(owner)}
    items_known = {i["id"] for lst in known.values() for i in lst["items"]}
    errors = Errors()
    lists: list[dict[str, Any]] = []
    taken: set[tuple[str, int]] = set()
    seen: set[str] = set()

    def identity(value: Any, valid: Iterable[str]) -> str:
        """The id the client sends back for what it knows, or a new one."""
        key = str(value) if value else ""
        if key not in valid or key in seen:
            key = str(uuid.uuid4())
        seen.add(key)
        return key

    for index, lst in enumerate(data):
        at = f"lists.{index}"
        habit_id, weekday = str(lst["habit"]), lst["weekday"]
        list_id = identity(lst.get("id"), known)
        before = known.get(list_id)
        kept = before is not None and (before["habit"], before["weekday"]) == (habit_id, weekday)
        habit = habits.get(habit_id)
        if not kept and habit is None:
            errors.add(f"{at}.habit", "not_linked", _("Link the habit here first."))
        elif not kept and habit is not None and weekday not in weekdays_of(habit):
            errors.add(f"{at}.weekday", "not_due", _("The habit is not due on that day."))
        if (habit_id, weekday) in taken:
            errors.add(f"{at}.weekday", "duplicated", _("The habit already has a list that day."))
        taken.add((habit_id, weekday))
        name = " ".join(lst["name"].split())
        if not name:
            errors.add(f"{at}.name", "blank", _("Enter a name."))
        items = []
        for position, item in enumerate(lst["items"]):
            text = " ".join(item["text"].split())
            if not text:
                errors.add(f"{at}.items.{position}", "blank", _("Enter a text."))
            items.append({"id": identity(item.get("id"), items_known), "text": text})
        if not items:
            errors.add(f"{at}.items", "required", _("Add at least one item."))
        if len(items) > MAX_ITEMS:
            raise _limit(MAX_ITEMS)
        lists.append(
            {"id": list_id, "habit": habit_id, "weekday": weekday, "name": name, "items": items}
        )
    errors.raise_if_any()
    if any(n > MAX_LISTS_PER_DAY for n in Counter(lst["weekday"] for lst in lists).values()):
        raise _limit(MAX_LISTS_PER_DAY)
    return lists


def _save(owner: Owner, lists: list[dict[str, Any]], starts_on: date) -> None:
    version = Routine.objects.filter(
        effective_from=starts_on, deleted_at__isnull=True, **_of(owner)
    ).first()
    if version is None:
        Routine.objects.create(
            user=owner.row.user, effective_from=starts_on, lists=lists, **owner.link
        )
    else:
        version.lists = lists
        version.save(update_fields=["lists", "updated_at"])


@transaction.atomic
def save_routine(user: Any, kind: Kind, owner_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    owner = _editable(user, kind, owner_id)
    versions = versions_of(owner)
    starts_on = saves_on(owner, versions, local_today(user))
    if starts_on is None:
        raise ApiError(409, ErrorCode.ROUTINE_CLOSED, _("This period has no more weeks to change."))
    known = {lst["id"]: lst for version in versions[-2:] for lst in version.lists}
    _save(owner, _clean_lists(owner, data["lists"], known), starts_on)
    return routine_view(owner)


# ------------------------------------------------------------ copying and moving


def _copied(source: Owner, target: Owner) -> list[dict[str, Any]]:
    """The last lists of a routine whose habit is linked to the target and still due then."""
    versions = versions_of(source)
    habits = {str(h.id): h for h in linked_habits(target)}
    return [
        {
            **lst,
            "id": str(uuid.uuid4()),
            "items": [{"id": str(uuid.uuid4()), "text": i["text"]} for i in lst["items"]],
        }
        for lst in (versions[-1].lists if versions else [])
        if lst["habit"] in habits and lst["weekday"] in weekdays_of(habits[lst["habit"]])
    ]


def copy_routine(source: Owner, target: Owner) -> bool:
    """Start the target with the routine of an earlier period; it must have none yet."""
    lists = _copied(source, target)
    starts_on = saves_on(target, [], local_today(target.row.user))
    if not lists or starts_on is None:
        return False
    _save(target, lists, starts_on)
    return True


@transaction.atomic
def copy_from(user: Any, kind: Kind, owner_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    target = _editable(user, kind, owner_id)
    source_kind: Kind = "goal" if data.get("goal") else "checkpoint"
    source = routine_owner(user, source_kind, data.get("goal") or data.get("checkpoint"))
    errors = Errors()
    if versions_of(target):
        errors.add(source_kind, "not_empty", _("This routine already has lists."))
    elif not copy_routine(source, target):
        errors.add(source_kind, "nothing_to_copy", _("No list of that routine fits here."))
    errors.raise_if_any()
    return routine_view(target)


def adopt(source: Owner, target: Owner) -> None:
    """The whole routine changes owner with its habits, marks included (R34)."""
    for version in versions_of(source):
        version.checkpoint, version.goal = target.link["checkpoint"], target.link["goal"]
        version.save(update_fields=["checkpoint", "goal", "updated_at"])


def delete_routine(owner: Owner) -> None:
    for version in versions_of(owner):
        version.deleted_at = timezone.now()
        version.save(update_fields=["deleted_at", "updated_at"])


# ----------------------------------------------------------------------- marks


def push_mark(user: Any, values: dict[str, Any], ticked_at: datetime) -> tuple[RoutineMark, str]:
    """A tick of a device (R30). One mark per item and day: a new id for a day that has one
    changes that row, whose id the device takes. The latest tick wins."""
    routine = (
        Routine.objects.filter(user=user, id=values["routine"], deleted_at__isnull=True)
        .select_related("goal__user", "checkpoint__objective", "checkpoint__user", "user")
        .first()
    )
    day, item = values["local_date"], str(values["item"])
    lst = _list_with(routine, item) if routine else None
    if routine is None or lst is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    mark = RoutineMark.objects.filter(user=user, item=item, local_date=day).first()
    if mark is not None and ticked_at <= mark.ticked_at:
        return mark, "duplicate" if ticked_at == mark.ticked_at else "conflict"
    owner = owner_of(routine)
    closed_at = owner.closed_at
    if closed_at is not None and ticked_at >= closed_at:
        raise _closed()
    _check_day(owner, routine, lst["weekday"], day, local_date_of(user, ticked_at))
    if mark is None:
        mark = RoutineMark(id=values["id"], user=user, item=item, local_date=day)
    mark.routine, mark.done, mark.ticked_at = routine, values["done"], ticked_at
    mark.save()
    return mark, "applied"


def _list_with(routine: Routine, item: str) -> dict[str, Any] | None:
    return next((lst for lst in routine.lists if any(i["id"] == item for i in lst["items"])), None)


def _check_day(owner: Owner, routine: Routine, weekday: int, day: date, ticked_on: date) -> None:
    """A past day of the week it was ticked in, on the weekday of its list, while this
    version was in force (decision 7)."""
    in_force = version_on(versions_of(owner), day)
    if (
        day.isoweekday() != weekday
        or not day <= ticked_on <= _week_end(owner, day)
        or not owner.first_day <= day <= owner.last_day
        or in_force is None
        or in_force.id != routine.id
    ):
        raise _day_closed()
