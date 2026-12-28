"""The routine lists of a day, for Today (flow 23, step 5)."""

from datetime import date
from typing import Any

from core.enums import CheckpointResult, GoalStatus, ObjectiveStatus
from habits.models import Habit
from plans.models import Routine, RoutineMark
from plans.services.owners import owner_of
from plans.services.routines import version_on


def routines_of_day(user: Any, habits: list[Habit], day: date) -> dict[Any, dict[str, Any]]:
    """The list of each habit on `day`, from the goal or checkpoint it is linked to now."""
    goals = {h.goal_id for h in habits if h.goal_id}
    checkpoints = {h.checkpoint_id for h in habits if h.checkpoint_id}
    if not goals and not checkpoints:
        return {}
    from goals.models import Goal

    # A sub-goal's lists are in its goal.
    parents = {
        goal_id: parent or goal_id
        for goal_id, parent in Goal.objects.filter(id__in=goals).values_list("id", "subgoal_of_id")
    }
    versions: dict[Any, list[Routine]] = {}
    base = Routine.objects.filter(user=user, deleted_at__isnull=True, effective_from__lte=day)
    for version in [
        *base.filter(goal__in=parents.values(), goal__status=GoalStatus.ACTIVE).select_related(
            "goal"
        ),
        *base.filter(
            checkpoint__in=checkpoints,
            checkpoint__result=CheckpointResult.PENDING,
            checkpoint__objective__status=ObjectiveStatus.ACTIVE,
        ).select_related("checkpoint__objective"),
    ]:
        versions.setdefault(version.goal_id or version.checkpoint_id, []).append(version)
    found: dict[Any, tuple[Routine, dict[str, Any]]] = {}
    for habit in habits:
        owner_id = parents.get(habit.goal_id) if habit.goal_id else habit.checkpoint_id
        rows = sorted(versions.get(owner_id, []), key=lambda v: v.effective_from)
        current = version_on(rows, day)
        if current is None or not _covers(current, day):
            continue
        lst = next(
            (
                x
                for x in current.lists
                if x["habit"] == str(habit.id) and x["weekday"] == day.isoweekday()
            ),
            None,
        )
        if lst is not None:
            found[habit.id] = (current, lst)
    items = [i["id"] for _version, lst in found.values() for i in lst["items"]]
    done = {
        str(item)
        for item in RoutineMark.objects.filter(
            user=user, item__in=items, local_date=day, done=True
        ).values_list("item", flat=True)
    }
    return {
        habit_id: {
            "routine": version.id,
            "name": lst["name"],
            "items": [{**i, "done": i["id"] in done} for i in lst["items"]],
        }
        for habit_id, (version, lst) in found.items()
    }


def _covers(version: Routine, day: date) -> bool:
    owner = owner_of(version)
    return owner.first_day <= day <= owner.last_day
