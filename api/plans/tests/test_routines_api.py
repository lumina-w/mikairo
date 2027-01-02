"""Flow 23: the weekly routine of a goal or a checkpoint (R37)."""

import uuid
from datetime import UTC, date, datetime

import pytest

from gamification.models import CoinTransaction, GoalLock
from goals.models import Goal
from habits.models import Habit
from plans.models import Routine, RoutineMark
from plans.services.export import export_routine_marks, export_routines
from plans.services.routines import MAX_ITEMS, MAX_LISTS_PER_DAY
from tracking.models import HabitLog
from vision.models import Checkpoint, Objective
from vision.tests.test_vision_api import achievement, clock, goal_body, new_habit, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1, Q2, Q3 = "2027-01-01", "2027-04-01", "2027-07-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21
# 10-01-2027 is a Sunday: the week of the first save ends that day.


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def plan(client):
    """An achievement with two quarters; answers the ids of its checkpoints."""
    data = achievement(
        client,
        title="Ganar fuerza",
        area="leisure",
        deadline="2027-12-31",
        checkpoints=[
            {"span": "quarter", "period_start": p, "expected_text": "Listo"} for p in (Q1, Q2)
        ],
    )
    return [c["id"] for c in data["checkpoints"]]


def gym(client, **over):
    return ok(new_habit(client, **{"title": "Ir al gimnasio", **over}), 201)["id"]


def first_goal(client, clock, checkpoint, **over):
    """The objective of the first quarter, created before it starts; then 10 January again."""
    clock(2026, 12, 28)
    goal = ok(client.post(f"{API}/goals", goal_body(checkpoint, **over)), 201)["id"]
    clock(2027, 1, 10)
    return goal


def lst(habit, weekday=1, name="Pierna", items=("Sentadillas 3 x 12", "Zancadas"), **over):
    return {
        "habit": habit,
        "weekday": weekday,
        "name": name,
        "items": [{"text": text} for text in items],
        **over,
    }


def save(client, owner, *lists, kind="checkpoints"):
    return client.put(f"{API}/{kind}/{owner}/routine", {"lists": list(lists)})


def read(client, owner, kind="checkpoints", week=None):
    query = f"?week={week}" if week else ""
    return ok(client.get(f"{API}/{kind}/{owner}/routine{query}"))


def names(version):
    return [x["name"] for x in version["lists"]] if version else None


def today_routine(client, habit, day=None):
    query = f"?date={day}" if day else ""
    lines = ok(client.get(f"{API}/today{query}"))["habits"]
    return next(line["routine"] for line in lines if line["habit"]["id"] == habit)


def mark(client, routine, item, day, at, done=True, op="upsert", **over):
    data = {
        "id": str(uuid.uuid4()),
        "routine": routine,
        "item": item,
        "local_date": day,
        "done": done,
        "updated_at": at.isoformat(),
        **over,
    }
    response = client.post(
        f"{API}/sync/push",
        {
            "device_id": "phone",
            "operations": [{"entity": "routine_mark", "op": op, "data": data}],
        },
        headers={"Idempotency-Key": uuid.uuid4().hex},
    )
    return ok(response)["results"][0]


@pytest.fixture
def ready(vision, auth_client):
    """The first quarter with a daily habit linked to it."""
    first, second = plan(auth_client)
    return first, second, gym(auth_client, checkpoint=first)


class TestSaving:
    def test_empty_says_when_a_change_applies(self, ready, auth_client):
        body = read(auth_client, ready[0])
        assert body["editable"] and body["current"] is None and body["waiting"] is None
        assert body["saves_on"] == "2027-01-10"
        assert (body["week_start"], body["week_end"]) == ("2027-01-04", "2027-01-10")

    def test_the_first_version_starts_today_and_is_fixed_in_place(self, ready, auth_client):
        first, _second, habit = ready
        body = ok(save(auth_client, first, lst(habit)))
        assert body["current"]["effective_from"] == "2027-01-10"
        item = body["current"]["lists"][0]["items"][0]["id"]
        kept = body["current"]["lists"][0]
        kept["name"] = "Pierna y glúteo"
        body = ok(save(auth_client, first, kept))
        assert names(body["current"]) == ["Pierna y glúteo"] and body["waiting"] is None
        assert body["current"]["lists"][0]["items"][0]["id"] == item
        assert Routine.objects.count() == 1

    def test_a_later_change_waits_for_next_week(self, ready, auth_client, clock):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit)))
        clock(2027, 1, 13)
        body = ok(save(auth_client, first, lst(habit, name="Espalda")))
        assert names(body["current"]) == ["Pierna"] and names(body["waiting"]) == ["Espalda"]
        assert body["waiting"]["effective_from"] == body["saves_on"] == "2027-01-18"
        # A second change of the same week replaces the one that waits.
        body = ok(save(auth_client, first, lst(habit, name="Pecho")))
        assert names(body["waiting"]) == ["Pecho"] and Routine.objects.count() == 2
        clock(2027, 1, 18)
        assert names(read(auth_client, first)["current"]) == ["Pecho"]
        assert names(read(auth_client, first, week="2027-01-13")["current"]) == ["Pierna"]

    def test_the_last_week_takes_no_change(self, ready, auth_client, clock):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit)))
        clock(2027, 3, 30)
        assert read(auth_client, first)["saves_on"] is None
        response = save(auth_client, first, lst(habit, name="Otra"))
        assert (response.status_code, response.json()["code"]) == (409, "routine_closed")

    def test_a_planned_period_starts_on_its_first_day(self, vision, auth_client, clock):
        _first, second = plan(auth_client)
        clock(2027, 3, 30)
        habit = gym(auth_client, checkpoint=second)
        body = ok(save(auth_client, second, lst(habit)))
        assert body["saves_on"] == Q2 and body["current"]["effective_from"] == Q2

    @pytest.mark.parametrize(
        ("over", "field"),
        [
            ({"name": "  "}, "lists.0.name"),
            ({"items": []}, "lists.0.items"),
            ({"items": [{"text": " "}]}, "lists.0.items.0"),
            ({"habit": str(uuid.uuid4())}, "lists.0.habit"),
        ],
    )
    def test_refused_values(self, ready, auth_client, over, field):
        response = save(auth_client, ready[0], {**lst(ready[2]), **over})
        assert response.status_code == 400
        assert field.split(".")[0] in str(response.json()["errors"])
        assert not Routine.objects.exists()

    def test_only_weekdays_the_habit_is_due(self, vision, auth_client):
        first, _second = plan(auth_client)
        habit = gym(auth_client, checkpoint=first, schedule_days=[1, 3])
        response = save(auth_client, first, lst(habit, weekday=2))
        assert response.json()["errors"]["lists.0.weekday"][0]["code"] == "not_due"
        ok(save(auth_client, first, lst(habit, weekday=3)))

    def test_a_monthly_habit_of_any_day_takes_every_weekday(self, vision, auth_client):
        first, _second = plan(auth_client)
        habit = gym(
            auth_client,
            checkpoint=first,
            frequency="monthly",
            monthly_mode="any_day",
            times_per_period=4,
            schedule_days=None,
        )
        ok(save(auth_client, first, *(lst(habit, weekday=d) for d in range(1, 8))))

    def test_one_list_per_habit_and_day(self, ready, auth_client):
        response = save(auth_client, ready[0], lst(ready[2]), lst(ready[2], name="Otra"))
        assert response.json()["errors"]["lists.1.weekday"][0]["code"] == "duplicated"

    def test_limits(self, ready, auth_client):
        first, _second, habit = ready
        many = lst(habit, items=[f"Paso {n}" for n in range(MAX_ITEMS + 1)])
        response = save(auth_client, first, many)
        assert (response.status_code, response.json()["limit"]) == (422, MAX_ITEMS)
        habits = [habit] + [
            gym(auth_client, checkpoint=first, title=f"Hábito {word}")
            for word in ("uno", "dos", "tres")
        ]
        response = save(auth_client, first, *(lst(h) for h in habits))
        assert response.json()["code"] == "routine_limit_reached"
        assert response.json()["limit"] == MAX_LISTS_PER_DAY
        ok(save(auth_client, first, *(lst(h) for h in habits[:3])))

    def test_a_list_left_behind_by_its_habit_does_not_block_the_rest(
        self, ready, auth_client, clock
    ):
        first, _second, habit = ready
        body = ok(save(auth_client, first, lst(habit)))
        Habit.objects.filter(id=habit).update(schedule_days=[2])
        kept = read(auth_client, first)["current"]["lists"][0]
        assert kept["in_today"] is False
        other = gym(auth_client, checkpoint=first, title="Comer bien")
        body = ok(save(auth_client, first, kept, lst(other, weekday=2, name="Martes")))
        assert [x["in_today"] for x in body["current"]["lists"]] == [False, True]


class TestWhere:
    def test_a_locked_checkpoint_waits_for_its_window(self, ready, auth_client):
        response = save(auth_client, ready[1], lst(ready[2]))
        assert (response.status_code, response.json()["code"]) == (422, "checkpoint_not_open")
        assert read(auth_client, ready[1])["editable"] is False

    def test_closed_with_its_objective(self, ready, auth_client):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit)))
        Objective.objects.update(status="dropped")
        response = save(auth_client, first, lst(habit))
        assert (response.status_code, response.json()["code"]) == (409, "routine_closed")
        assert read(auth_client, first)["editable"] is False
        assert today_routine(auth_client, habit, "2027-01-11") is None

    def test_a_subgoal_has_none(self, ready, auth_client, clock):
        goal = Goal.objects.get(id=first_goal(auth_client, clock, ready[0]))
        goal.pk, goal.subgoal_of_id = uuid.uuid4(), goal.id
        goal._state.adding = True
        goal.save()
        response = auth_client.get(f"{API}/goals/{goal.pk}/routine")
        assert (response.status_code, response.json()["code"]) == (
            422,
            "routine_needs_parent_goal",
        )

    def test_it_goes_with_the_checkpoint_to_the_goal_and_back(self, ready, auth_client, clock):
        first, _second, habit = ready
        body = ok(save(auth_client, first, lst(habit)))
        goal = first_goal(auth_client, clock, first, habits=[habit])
        moved = read(auth_client, goal, "goals")
        assert moved["current"]["id"] == body["current"]["id"]
        response = save(auth_client, first, lst(habit))
        assert response.json()["code"] == "checkpoint_not_plannable"
        assert today_routine(auth_client, habit, "2027-01-11")["name"] == "Pierna"
        assert Routine.objects.get().goal_id is not None

    def test_the_checkpoint_counts_its_lists(self, ready, auth_client):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit), lst(habit, weekday=3, name="Espalda")))
        objective = Checkpoint.objects.get(id=first).objective_id
        rows = ok(auth_client.get(f"{API}/objectives/{objective}"))["checkpoints"]
        assert [c["routine_lists"] for c in rows] == [2, 0]

    def test_deleted_with_its_checkpoint(self, vision, auth_client):
        first, _second = plan(auth_client)
        plan(auth_client)  # the quarter keeps one
        habit = gym(auth_client, checkpoint=first)
        ok(save(auth_client, first, lst(habit)))
        assert auth_client.delete(f"{API}/checkpoints/{first}").status_code == 204
        assert Routine.objects.get().deleted_at is not None


class TestCopy:
    def test_the_next_period_offers_and_copies_the_last_lists(self, ready, auth_client, clock):
        first, second, habit = ready
        ok(save(auth_client, first, lst(habit), lst(habit, weekday=3, name="Espalda")))
        clock(2027, 3, 30)
        assert read(auth_client, second)["copy_from"] is None  # nothing linked there yet
        Habit.objects.filter(id=habit).update(checkpoint=second, schedule_days=[1])
        offer = read(auth_client, second)["copy_from"]
        assert (offer["checkpoint"], offer["title"]) == (first, "Ganar fuerza")
        source = {"checkpoint": first}
        body = ok(auth_client.post(f"{API}/checkpoints/{second}/routine/copy", source))
        assert names(body["current"]) == ["Pierna"]  # Wednesday is no longer a day of the habit
        assert body["current"]["effective_from"] == Q2 and body["copy_from"] is None
        again = auth_client.post(f"{API}/checkpoints/{second}/routine/copy", source)
        assert again.json()["errors"]["checkpoint"][0]["code"] == "not_empty"

    def test_refused_without_a_source_or_with_nothing_that_fits(self, ready, auth_client):
        first, second, _habit = ready
        url = f"{API}/checkpoints/{first}/routine/copy"
        assert auth_client.post(url, {}).status_code == 400
        response = auth_client.post(url, {"checkpoint": second})
        assert response.json()["errors"]["checkpoint"][0]["code"] == "nothing_to_copy"

    def test_a_rescheduled_goal_takes_a_copy(self, ready, auth_client, clock):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit)))
        goal = first_goal(auth_client, clock, first, habits=[habit])
        clock(2027, 4, 1)
        ok(auth_client.post(f"{API}/goals/{goal}/close"))
        GoalLock.objects.all().delete()  # its unpaid penalty
        response = auth_client.post(
            f"{API}/goals",
            {
                "rescheduled_from": goal,
                "horizon": "quarterly",
                "period_start": Q3,
                "area": Goal.objects.get(id=goal).area.key,
                **{k: v for k, v in goal_body(first, habits=[habit]).items() if k != "checkpoint"},
            },
        )
        new = ok(response, 201)["id"]
        clock(2027, 7, 1)
        assert names(read(auth_client, new, "goals")["current"]) == ["Pierna"]
        assert Routine.objects.count() == 2


class TestToday:
    def test_the_list_of_the_weekday(self, ready, auth_client):
        first, _second, habit = ready
        ok(save(auth_client, first, lst(habit)))
        assert today_routine(auth_client, habit) is None  # a Sunday
        monday = today_routine(auth_client, habit, "2027-01-11")
        assert monday["name"] == "Pierna"
        assert [i["done"] for i in monday["items"]] == [False, False]

    def test_not_in_the_off_week_of_a_biweekly_habit(self, vision, auth_client, clock):
        first, _second = plan(auth_client)
        habit = gym(auth_client, checkpoint=first, frequency="biweekly", schedule_days=[1])
        ok(save(auth_client, first, lst(habit)))
        clock(2027, 1, 11)
        assert today_routine(auth_client, habit) is not None
        clock(2027, 1, 18)
        assert today_routine(auth_client, habit) is None


class TestMarks:
    @pytest.fixture
    def monday(self, ready, auth_client, clock):
        first, _second, habit = ready
        version = ok(save(auth_client, first, lst(habit)))["current"]
        now = clock(2027, 1, 11)
        return habit, version["id"], version["lists"][0]["items"][0]["id"], now

    def test_a_tick_shows_and_never_touches_the_habit(self, monday, auth_client):
        habit, routine, item, now = monday
        result = mark(auth_client, routine, item, "2027-01-11", now)
        assert (result["status"], result["server_version"]["done"]) == ("applied", True)
        assert [i["done"] for i in today_routine(auth_client, habit)["items"]] == [True, False]
        assert not HabitLog.objects.exists() and not CoinTransaction.objects.exists()

    def test_one_row_per_item_and_day_and_the_latest_tick_wins(self, monday, auth_client):
        _habit, routine, item, now = monday
        first = mark(auth_client, routine, item, "2027-01-11", now)
        later = now.replace(minute=5)
        # Another device, with its own id for the same day.
        second = mark(auth_client, routine, item, "2027-01-11", later, done=False)
        assert second["id"] == first["id"] and second["server_version"]["done"] is False
        old = mark(auth_client, routine, item, "2027-01-11", now.replace(minute=2))
        assert old["status"] == "conflict" and old["server_version"]["done"] is False
        assert mark(auth_client, routine, item, "2027-01-11", later)["status"] == "duplicate"
        assert RoutineMark.objects.count() == 1

    def test_until_its_week_ends_even_if_it_arrives_later(self, monday, auth_client, clock):
        _habit, routine, item, _now = monday
        clock(2027, 1, 20)
        sunday = datetime(2027, 1, 17, 20, tzinfo=UTC)
        assert mark(auth_client, routine, item, "2027-01-11", sunday)["status"] == "applied"
        late = datetime(2027, 1, 18, 20, tzinfo=UTC)
        assert mark(auth_client, routine, item, "2027-01-11", late)["code"] == "routine_day_closed"

    @pytest.mark.parametrize("day", ["2027-01-12", "2027-01-18", "2027-01-04"])
    def test_refuses_another_weekday_the_future_and_days_before_it(self, monday, auth_client, day):
        _habit, routine, item, now = monday
        assert mark(auth_client, routine, item, day, now)["code"] == "routine_day_closed"

    def test_unknown_item_and_delete(self, monday, auth_client):
        _habit, routine, item, now = monday
        assert mark(auth_client, routine, str(uuid.uuid4()), "2027-01-11", now)["code"] == (
            "not_found"
        )
        assert mark(auth_client, routine, item, "2027-01-11", now, op="delete")["code"] == (
            "validation_error"
        )

    def test_after_the_objective_closed(self, monday, auth_client):
        _habit, routine, item, now = monday
        Objective.objects.update(status="dropped", updated_at=now)
        result = mark(auth_client, routine, item, "2027-01-11", now.replace(minute=1))
        assert result["code"] == "routine_closed"

    def test_pulled_and_exported(self, monday, auth_client, user):
        _habit, routine, item, now = monday
        mark(auth_client, routine, item, "2027-01-11", now)
        changes = ok(auth_client.get(f"{API}/sync/pull"))["changes"]
        rows = {c["entity"]: c["data"] for c in changes if c["entity"].startswith("routine")}
        assert rows["routine"]["lists"][0]["name"] == "Pierna"
        assert "in_today" not in rows["routine"]["lists"][0]
        assert rows["routine_mark"]["item"] == item
        assert export_routines(user)[0]["effective_from"] == date(2027, 1, 10)
        assert str(export_routine_marks(user)[0]["item"]) == item
