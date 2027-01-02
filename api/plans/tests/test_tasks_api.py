"""Flow 22: the tasks of a checkpoint or a goal (R35)."""

import uuid
import zipfile
from datetime import UTC, datetime, timedelta

import pytest

from accounts.models import DataExport
from accounts.services.export import build_export
from gamification.models import CoinTransaction
from goals.models import Goal
from plans.models import Task, TaskStage
from plans.services.tasks import MAX_STAGES, MAX_TASKS
from vision.models import Checkpoint
from vision.tests.test_vision_api import achievement, clock, goal_body, objective, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1, Q2, Q3 = "2027-01-01", "2027-04-01", "2027-07-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21


def trip(client, *periods):
    """An achievement with a checkpoint per quarter; answers it and the checkpoint ids."""
    data = achievement(
        client,
        title="Conocer el mar",
        area="leisure",
        deadline="2027-12-31",
        checkpoints=[
            {"span": "quarter", "period_start": p, "expected_text": "Listo"}
            for p in (periods or (Q1, Q2))
        ],
    )
    return data, [c["id"] for c in data["checkpoints"]]


def add(client, owner, title="Comprar los pasajes", kind="checkpoints", **over):
    return client.post(f"{API}/{kind}/{owner}/tasks", {"title": title, **over})


def stored(checkpoint, title="Ya estaba", **over):
    """A task written before the lists waited for their window."""
    row = Checkpoint.objects.get(id=checkpoint)
    return str(Task.objects.create(user=row.user, checkpoint=row, title=title, **over).id)


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def titles(body):
    return [t["title"] for t in body["tasks"]]


def test_the_withdrawn_consent_refuses_every_plan(vision, auth_client, user):
    _data, ids = trip(auth_client)
    objective_id = _data["id"]
    user.sensitive_data_consent_at = None
    user.save()
    writes = [
        add(auth_client, ids[0]),
        auth_client.put(f"{API}/checkpoints/{ids[0]}/routine", {"lists": []}),
        auth_client.post(f"{API}/objectives/{objective_id}/savings-plans", {}),
    ]
    assert [r.json()["code"] for r in writes] == ["sensitive_consent_required"] * 3
    assert auth_client.get(f"{API}/checkpoints/{ids[0]}/tasks").status_code == 200


def progress(client, data):
    return client.get(f"{API}/objectives/{data['id']}").json()["progress_pct"]


def today_titles(client, day=None):
    query = f"?date={day}" if day else ""
    return [(t["title"], t["late"]) for t in client.get(f"{API}/today{query}").json()["tasks"]]


def push(client, task, at, op="upsert", **data):
    operation = {
        "entity": "task",
        "op": op,
        "data": {"id": task, "updated_at": at.isoformat(), **data},
    }
    response = client.post(
        f"{API}/sync/push",
        {"device_id": "phone", "operations": [operation]},
        headers={"Idempotency-Key": uuid.uuid4().hex},
    )
    return ok(response)["results"][0]


def quarter_goal(client, checkpoint, clock, **over):
    """The objective of the first quarter, created before it starts; then 10 January again."""
    clock(2026, 12, 28)
    goal = ok(client.post(f"{API}/goals", goal_body(checkpoint, **over)), 201)
    clock(2027, 1, 10)
    return goal


def next_quarter_goal(client, checkpoint, **over):
    return ok(client.post(f"{API}/goals", goal_body(checkpoint, **over)), 201)


class TestList:
    def test_a_checkpoint_takes_tasks_from_its_window(self, vision, auth_client, clock):
        _data, (first, second) = trip(auth_client)
        clock(2027, 3, 28)
        refused = add(auth_client, second)
        assert (refused.status_code, refused.json()["code"]) == (422, "checkpoint_not_open")
        assert refused.json()["opens_on"] == "2027-03-29"
        clock(2027, 3, 29)
        body = ok(add(auth_client, second, due_date="2027-04-10"), 201)
        assert body["checkpoint"] == second and body["goal"] is None and body["editable"]
        assert (body["first_day"], body["last_day"]) == (Q2, "2027-06-30")
        assert titles(body) == ["Comprar los pasajes"]
        assert ok(auth_client.get(f"{API}/checkpoints/{first}/tasks"))["tasks"] == []

    def test_a_half_year_takes_tasks(self, vision, auth_client, clock):
        data = achievement(
            auth_client,
            checkpoints=[{"span": "half_year", "period_start": Q3, "expected_text": "Listo"}],
        )
        half = data["checkpoints"][0]["id"]
        assert add(auth_client, half).json()["code"] == "checkpoint_not_open"
        clock(2027, 6, 28)
        ok(add(auth_client, half), 201)

    def test_the_tasks_of_a_locked_checkpoint_are_only_read(self, vision, auth_client, user):
        _data, (first, second) = trip(auth_client)
        task = stored(second, due_date="2027-04-10")
        pending = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        stage = TaskStage.objects.create(user=user, checkpoint_id=second, title="Viaje")
        url = f"{API}/checkpoints/{second}"
        order = {"stages": [str(stage.id)], "tasks": [{"id": task, "stage": None}]}
        for response in (
            auth_client.patch(f"{API}/tasks/{task}", {"title": "Otra"}),
            auth_client.patch(f"{API}/tasks/{task}", {"done": True}),
            auth_client.delete(f"{API}/tasks/{task}"),
            auth_client.post(f"{url}/task-stages", {"title": "Otra"}),
            auth_client.patch(f"{API}/task-stages/{stage.id}", {"title": "Otra"}),
            auth_client.delete(f"{API}/task-stages/{stage.id}"),
            auth_client.put(f"{url}/tasks/order", order),
            auth_client.post(f"{url}/tasks/move", {"tasks": [pending]}),
        ):
            assert (response.status_code, response.json()["code"]) == (422, "checkpoint_not_open")
        body = ok(auth_client.get(f"{url}/tasks"))
        assert titles(body) == ["Ya estaba"] and body["editable"] is False

    def test_another_users_locked_checkpoint_is_not_found(
        self, vision, auth_client, api_client, other_user
    ):
        _data, (_first, second) = trip(auth_client)
        api_client.force_login(other_user)
        assert add(api_client, second).status_code == 404

    def test_the_objective_of_a_coming_quarter_takes_them(self, vision, auth_client):
        """It is planned ahead (R34): its tasks do not wait, and it brings the stored ones."""
        _data, (_first, second) = trip(auth_client)
        stored(second)
        goal = next_quarter_goal(auth_client, second)["id"]
        body = ok(add(auth_client, goal, kind="goals"), 201)
        assert titles(body) == ["Ya estaba", "Comprar los pasajes"]

    @pytest.mark.parametrize(
        ("over", "field"),
        [
            ({"title": "  "}, "title"),
            ({"title": "x" * 121}, "title"),
            ({"due_date": "2026-12-31"}, "due_date"),
            ({"description": "x" * 281}, "description"),
            ({"due_date": "2027-04-01"}, "due_date"),
            ({"stage": str(uuid.uuid4())}, "stage"),
        ],
    )
    def test_refused_values(self, vision, auth_client, over, field):
        _data, (first, _second) = trip(auth_client)
        response = add(auth_client, first, **over)
        assert response.status_code == 400
        assert list(response.json()["errors"]) == [field]

    def test_the_deadline_bounds_the_date(self, vision, auth_client, clock):
        data = objective(auth_client, deadline="2027-08-15")
        clock(2027, 7, 1)
        response = add(auth_client, data["checkpoints"][0]["id"], due_date="2027-08-16")
        assert response.json()["errors"]["due_date"][0]["code"] == "outside_period"

    def test_edit_move_to_a_section_and_untick(self, vision, auth_client):
        _data, (first, _second) = trip(auth_client)
        stage = ok(
            auth_client.post(f"{API}/checkpoints/{first}/task-stages", {"title": "Viaje"}), 201
        )["stages"][0]
        task = ok(add(auth_client, first, due_date="2027-02-01"), 201)["tasks"][0]
        url = f"{API}/tasks/{task['id']}"
        body = ok(
            auth_client.patch(
                url, {"title": "Pasajes", "stage": stage["id"], "due_date": None, "done": True}
            )
        )["tasks"][0]
        assert (body["title"], body["stage"], body["due_date"]) == ("Pasajes", stage["id"], None)
        assert body["done_at"] is not None
        assert ok(auth_client.patch(url, {"done": False}))["tasks"][0]["done_at"] is None

    def test_its_description_is_optional_and_can_be_cleared(self, vision, auth_client):
        _data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]
        assert task["description"] is None
        url = f"{API}/tasks/{task['id']}"

        def described(value):
            return ok(auth_client.patch(url, {"description": value}))["tasks"][0]["description"]

        assert described("  Con equipaje.\nPreguntar por el seguro. ") == (
            "Con equipaje.\nPreguntar por el seguro."
        )
        kept = ok(auth_client.patch(url, {"title": "Pasajes"}))["tasks"][0]
        assert kept["description"] == "Con equipaje.\nPreguntar por el seguro."
        assert described("  ") is None
        assert described(None) is None

    def test_deleting_a_section_keeps_its_tasks(self, vision, auth_client):
        _data, (first, _second) = trip(auth_client)
        base = f"{API}/checkpoints/{first}"
        stage = ok(auth_client.post(f"{base}/task-stages", {"title": "Viaje"}), 201)["stages"][0]
        ok(add(auth_client, first, "Suelta"), 201)
        ok(add(auth_client, first, "Agrupada", stage=stage["id"]), 201)
        renamed = ok(auth_client.patch(f"{API}/task-stages/{stage['id']}", {"title": "Mar"}))
        assert renamed["stages"][0]["title"] == "Mar"
        body = ok(auth_client.delete(f"{API}/task-stages/{stage['id']}"))
        assert body["stages"] == []
        assert [(t["title"], t["stage"]) for t in body["tasks"]] == [
            ("Suelta", None),
            ("Agrupada", None),
        ]

    def test_the_whole_order_in_one_call(self, vision, auth_client):
        _data, (first, _second) = trip(auth_client)
        one = ok(add(auth_client, first, "Uno"), 201)["tasks"][0]["id"]
        two = ok(add(auth_client, first, "Dos"), 201)["tasks"][1]["id"]
        url = f"{API}/checkpoints/{first}/tasks/order"
        rows = [{"id": two, "stage": None}, {"id": one, "stage": None}]
        assert titles(ok(auth_client.put(url, {"stages": [], "tasks": rows}))) == ["Dos", "Uno"]
        partial = auth_client.put(url, {"stages": [], "tasks": rows[:1]})
        assert partial.status_code == 400 and "tasks" in partial.json()["errors"]
        foreign = [{"id": two, "stage": str(uuid.uuid4())}, rows[1]]
        assert auth_client.put(url, {"stages": [], "tasks": foreign}).status_code == 400

    def test_limits(self, vision, auth_client, user):
        _data, (first, _second) = trip(auth_client)
        owner = Checkpoint.objects.get(id=first)
        for index in range(MAX_TASKS):
            Task.objects.create(user=user, checkpoint=owner, title=f"T{index}", position=index)
        for index in range(MAX_STAGES):
            TaskStage.objects.create(user=user, checkpoint=owner, title=f"S{index}")
        for response, limit in (
            (add(auth_client, first), MAX_TASKS),
            (
                auth_client.post(f"{API}/checkpoints/{first}/task-stages", {"title": "Otra"}),
                MAX_STAGES,
            ),
        ):
            assert response.status_code == 422
            assert response.json()["code"] == "task_limit_reached"
            assert response.json()["limit"] == limit

    def test_the_objective_counts_the_tasks_of_each_checkpoint(self, vision, auth_client):
        data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        ok(add(auth_client, first, "Otra"), 201)
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        rows = auth_client.get(f"{API}/objectives/{data['id']}").json()["checkpoints"]
        assert [(c["tasks_count"], c["tasks_done"]) for c in rows] == [(2, 1), (0, 0)]


class TestToday:
    def test_its_day_late_and_done_late(self, vision, auth_client, clock):
        _data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first, due_date="2027-01-12"), 201)["tasks"][0]["id"]
        ok(add(auth_client, first, "Sin fecha"), 201)
        clock(2027, 1, 11)
        assert today_titles(auth_client) == []
        clock(2027, 1, 12)
        assert today_titles(auth_client) == [("Comprar los pasajes", False)]
        clock(2027, 1, 14)
        assert today_titles(auth_client) == [("Comprar los pasajes", True)]
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        assert today_titles(auth_client) == [("Comprar los pasajes", False)]
        clock(2027, 1, 15)
        assert today_titles(auth_client) == []
        assert today_titles(auth_client, "2027-01-12") == [("Comprar los pasajes", False)]

    def test_the_day_follows_the_users_timezone(self, vision, auth_client, clock):
        _data, (first, _second) = trip(auth_client)
        ok(add(auth_client, first, due_date="2027-01-12"), 201)
        clock(2027, 1, 12, hour=4)  # still 11 January in Bogota
        assert today_titles(auth_client) == []

    def test_what_it_belongs_to_and_the_habit_counter(self, vision, auth_client):
        data, (first, _second) = trip(auth_client)
        ok(add(auth_client, first, due_date="2027-01-10", description="Con equipaje"), 201)
        body = auth_client.get(f"{API}/today").json()
        task = body["tasks"][0]
        assert task["description"] == "Con equipaje"
        assert (task["owner_title"], task["area"]) == ("Conocer el mar", "leisure")
        assert (task["objective"], task["checkpoint"], task["goal"]) == (data["id"], first, None)
        assert body["summary"]["due"] == 0

    def test_a_dropped_objective_takes_its_tasks_out(self, vision, auth_client):
        data, (first, _second) = trip(auth_client)
        ok(add(auth_client, first, due_date="2027-01-10"), 201)
        ok(auth_client.post(f"{API}/objectives/{data['id']}/drop", {}))
        assert today_titles(auth_client) == []
        assert add(auth_client, first).json()["code"] == "tasks_closed"
        assert ok(auth_client.get(f"{API}/checkpoints/{first}/tasks"))["editable"] is False
        ok(auth_client.post(f"{API}/objectives/{data['id']}/reopen"))
        assert len(today_titles(auth_client)) == 1


class TestGoal:
    def test_the_checkpoint_that_becomes_the_goal_gives_it_its_tasks(
        self, vision, auth_client, clock
    ):
        _data, (first, _second) = trip(auth_client)
        ok(add(auth_client, first), 201)
        ok(auth_client.post(f"{API}/checkpoints/{first}/task-stages", {"title": "Viaje"}), 201)
        goal = quarter_goal(auth_client, first, clock)["id"]
        body = ok(auth_client.get(f"{API}/goals/{goal}/tasks"))
        assert titles(body) == ["Comprar los pasajes"] and len(body["stages"]) == 1
        assert ok(auth_client.get(f"{API}/checkpoints/{first}/tasks"))["editable"] is False
        assert add(auth_client, first).json()["code"] == "checkpoint_not_plannable"

    def test_deleting_that_goal_gives_them_back(self, vision, auth_client, clock):
        _data, (_first, second) = trip(auth_client)
        clock(2027, 3, 29)
        ok(add(auth_client, second), 201)
        goal = next_quarter_goal(auth_client, second)["id"]
        assert auth_client.delete(f"{API}/goals/{goal}").status_code == 204
        body = ok(auth_client.get(f"{API}/checkpoints/{second}/tasks"))
        assert titles(body) == ["Comprar los pasajes"] and body["editable"]

    def test_a_goal_without_a_vision_takes_tasks_and_deletes_them(self, clock, auth_client):
        goal = self.monthly(auth_client, period_start="2027-02-01")
        ok(add(auth_client, goal["id"], kind="goals"), 201)
        assert auth_client.delete(f"{API}/goals/{goal['id']}").status_code == 204
        assert not Task.objects.filter(deleted_at__isnull=True).exists()

    def test_a_subgoal_has_no_list(self, clock, auth_client):
        goal = self.monthly(auth_client)
        Goal.objects.create(**self._sub(goal))
        child = Goal.objects.get(subgoal_of=goal["id"])
        response = add(auth_client, child.id, kind="goals")
        assert response.status_code == 422
        assert response.json()["code"] == "tasks_need_parent_goal"

    def test_the_task_metric(self, clock, auth_client):
        metric = {
            "title": "Tareas",
            "kind": "process",
            "process_source": "task_progress",
            "minimum": 80,
            "target": 100,
        }
        goal = self.monthly(auth_client, metrics=[metric])
        first = ok(add(auth_client, goal["id"], kind="goals"), 201)["tasks"][0]["id"]
        ok(add(auth_client, goal["id"], "Otra", kind="goals"), 201)
        ok(auth_client.patch(f"{API}/tasks/{first}", {"done": True}))
        read = auth_client.get(f"{API}/goals/{goal['id']}").json()
        assert read["metrics"][0]["current_value"] == 50
        assert read["metrics"][0]["unit"] == "percent"
        ok(auth_client.delete(f"{API}/tasks/{first}"))
        read = auth_client.get(f"{API}/goals/{goal['id']}").json()
        assert read["metrics"][0]["current_value"] == 0

    def test_a_task_never_pays(self, clock, auth_client, user):
        goal = self.monthly(auth_client)
        task = ok(add(auth_client, goal["id"], kind="goals"), 201)["tasks"][0]["id"]
        before = CoinTransaction.objects.count()
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        assert CoinTransaction.objects.count() == before

    def test_rescheduling_takes_the_pending_ones_without_a_date(self, clock, auth_client):
        goal = self.monthly(auth_client)
        url = f"{API}/goals/{goal['id']}"
        stage = ok(auth_client.post(f"{url}/task-stages", {"title": "Viaje"}), 201)["stages"][0]
        done = ok(add(auth_client, goal["id"], "Hecha", kind="goals"), 201)["tasks"][0]["id"]
        ok(auth_client.patch(f"{API}/tasks/{done}", {"done": True}))
        ok(
            add(
                auth_client,
                goal["id"],
                "Pendiente",
                kind="goals",
                due_date="2027-01-20",
                stage=stage["id"],
            ),
            201,
        )
        Goal.objects.filter(id=goal["id"]).update(status="failed")
        clock(2027, 2, 5)
        new = self.monthly(auth_client, period_start="2027-02-01", rescheduled_from=goal["id"])
        body = ok(auth_client.get(f"{API}/goals/{new['id']}/tasks"))
        assert [(t["title"], t["due_date"]) for t in body["tasks"]] == [("Pendiente", None)]
        assert [s["title"] for s in body["stages"]] == ["Viaje"]
        assert body["tasks"][0]["stage"] == body["stages"][0]["id"]
        old = ok(auth_client.get(f"{url}/tasks"))
        assert titles(old) == ["Hecha"] and old["editable"] is False

    @staticmethod
    def monthly(client, **over):
        place = {"horizon": "monthly", "period_start": "2027-01-01", "area": "work"}
        data = goal_body(None, **{**place, **over})
        data.pop("checkpoint")
        return ok(client.post(f"{API}/goals", data), 201)

    @staticmethod
    def _sub(goal):
        owner = Goal.objects.get(id=goal["id"])
        return {
            "user": owner.user,
            "horizon": owner.horizon,
            "period_start": owner.period_start,
            "period_end": owner.period_end,
            "area": owner.area,
            "subgoal_of": owner,
            "title": "Parte",
            "why": "Parte",
            "verification": "Parte",
            "deadline": owner.deadline,
            "first_day": owner.first_day,
        }


class TestProgress:
    def test_an_achievement_moves_with_its_tasks(self, vision, auth_client):
        data, (first, _second) = trip(auth_client)
        assert progress(auth_client, data) == 0
        one = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        two = ok(add(auth_client, first), 201)["tasks"][1]["id"]
        ok(auth_client.patch(f"{API}/tasks/{one}", {"done": True}))
        assert progress(auth_client, data) == 50
        ok(auth_client.delete(f"{API}/tasks/{two}"))
        assert progress(auth_client, data) == 100
        assert auth_client.get(f"{API}/objectives/{data['id']}").json()["status"] == "planned"
        ok(auth_client.patch(f"{API}/tasks/{one}", {"done": False}))
        assert progress(auth_client, data) == 0

    def test_it_counts_the_tasks_of_the_goal_too(self, vision, auth_client, clock):
        data, (first, second) = trip(auth_client)
        stored(second)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        quarter_goal(auth_client, first, clock)
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        assert progress(auth_client, data) == 50

    def test_deleting_a_checkpoint_leaves_its_tasks_out(self, vision, auth_client):
        trip(auth_client)  # the quarter keeps one
        data, (first, second) = trip(auth_client)
        one = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        stored(second)
        ok(auth_client.patch(f"{API}/tasks/{one}", {"done": True}))
        assert auth_client.delete(f"{API}/checkpoints/{second}").status_code == 204
        assert progress(auth_client, data) == 100

    def test_a_measured_objective_does_not_move(self, vision, auth_client, clock):
        data = objective(auth_client)
        clock(2027, 7, 1)
        task = ok(add(auth_client, data["checkpoints"][0]["id"]), 201)["tasks"][0]["id"]
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        assert progress(auth_client, data) == 0


class TestAfterThePeriod:
    @pytest.fixture
    def ended(self, vision, auth_client, clock):
        """1 April: the first quarter ended with one task done and one pending."""
        data, (first, second) = trip(auth_client)
        done = ok(add(auth_client, first, "Hecha"), 201)["tasks"][0]["id"]
        ok(auth_client.patch(f"{API}/tasks/{done}", {"done": True}))
        pending = ok(add(auth_client, first, "Pendiente", due_date="2027-03-20"), 201)["tasks"][1]
        clock(2027, 4, 1)
        return data, first, second, done, pending["id"]

    def test_nothing_changes_or_shows_in_today(self, ended, auth_client):
        _data, first, _second, _done, pending = ended
        assert today_titles(auth_client) == []
        for response in (
            add(auth_client, first),
            auth_client.patch(f"{API}/tasks/{pending}", {"done": True}),
            auth_client.delete(f"{API}/tasks/{pending}"),
        ):
            assert response.status_code == 409
            assert response.json()["code"] == "tasks_closed"

    def test_pending_ones_move_to_a_later_checkpoint(self, ended, auth_client):
        _data, first, second, done, pending = ended
        url = f"{API}/checkpoints/{second}/tasks/move"
        body = ok(auth_client.post(url, {"tasks": [pending]}))
        assert [(t["title"], t["due_date"]) for t in body["tasks"]] == [("Pendiente", None)]
        assert titles(ok(auth_client.get(f"{API}/checkpoints/{first}/tasks"))) == ["Hecha"]
        assert auth_client.post(url, {"tasks": [done]}).status_code == 400
        assert auth_client.post(url, {"tasks": [pending]}).status_code == 400

    def test_they_go_to_the_goal_the_checkpoint_became(self, ended, auth_client, clock):
        _data, _first, second, _done, pending = ended
        clock(2027, 3, 29)
        goal = next_quarter_goal(auth_client, second)["id"]
        clock(2027, 4, 1)
        url = f"{API}/checkpoints/{second}/tasks/move"
        body = ok(auth_client.post(url, {"tasks": [pending]}))
        assert body["goal"] == goal and titles(body) == ["Pendiente"]

    def test_not_to_another_objective(self, ended, auth_client):
        _data, _first, _second, _done, pending = ended
        _other, (target, _late) = trip(auth_client, Q2, Q3)
        response = auth_client.post(f"{API}/checkpoints/{target}/tasks/move", {"tasks": [pending]})
        assert response.json()["errors"]["tasks"][0]["code"] == "not_movable"


class TestSync:
    def test_the_latest_tick_wins(self, vision, auth_client, clock):
        _data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        at = datetime(2027, 1, 10, 11, tzinfo=UTC)
        assert push(auth_client, task, at, done=True)["status"] == "applied"
        assert push(auth_client, task, at, done=True)["status"] == "duplicate"
        older = push(auth_client, task, at - timedelta(minutes=5), done=False)
        assert older["status"] == "conflict"
        assert older["server_version"]["done_at"] is not None
        # An edit of the text in between does not lose the tick.
        ok(auth_client.patch(f"{API}/tasks/{task}", {"title": "Otro nombre"}))
        later = push(auth_client, task, at + timedelta(minutes=5), done=False)
        assert later["status"] == "applied" and later["server_version"]["done_at"] is None

    def test_a_tick_made_before_the_close_is_accepted(self, vision, auth_client, clock):
        data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        clock(2027, 4, 2)
        after = push(auth_client, task, datetime(2027, 4, 2, 11, tzinfo=UTC), done=True)
        assert (after["status"], after["code"]) == ("rejected", "tasks_closed")
        before = push(auth_client, task, datetime(2027, 3, 31, 20, tzinfo=UTC), done=True)
        assert before["status"] == "applied"
        assert progress(auth_client, data) == 100

    def test_a_tick_made_before_the_window_is_refused(self, vision, auth_client, clock):
        _data, (_first, second) = trip(auth_client)
        task = stored(second)
        clock(2027, 4, 2)
        early = push(auth_client, task, datetime(2027, 3, 29, 4, tzinfo=UTC), done=True)
        assert (early["status"], early["code"]) == ("rejected", "checkpoint_not_open")
        on_time = push(auth_client, task, datetime(2027, 3, 29, 6, tzinfo=UTC), done=True)
        assert on_time["status"] == "applied"

    def test_a_task_is_not_deleted_by_push_nor_ticked_by_another_user(
        self, vision, auth_client, api_client, other_user
    ):
        _data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        now = datetime(2027, 1, 10, 11, tzinfo=UTC)
        assert push(auth_client, task, now, op="delete")["status"] == "rejected"
        api_client.force_login(other_user)
        assert push(api_client, task, now, done=True)["code"] == "not_found"

    def test_the_pull_has_the_rows_and_the_deletes(self, vision, auth_client):
        _data, (first, _second) = trip(auth_client)
        task = ok(add(auth_client, first), 201)["tasks"][0]["id"]
        ok(auth_client.post(f"{API}/checkpoints/{first}/task-stages", {"title": "Viaje"}), 201)
        page = auth_client.get(f"{API}/sync/pull").json()
        assert {"task", "task_stage"} <= {c["entity"] for c in page["changes"]}
        ok(auth_client.delete(f"{API}/tasks/{task}"))
        page = auth_client.get(f"{API}/sync/pull?cursor={page['next_cursor']}").json()
        assert ("task", "delete") in {(c["entity"], c["op"]) for c in page["changes"]}


class TestDataRights:
    def test_export_and_account_deletion(self, vision, auth_client, user):
        _data, (first, _second) = trip(auth_client)
        ok(add(auth_client, first, description="Con equipaje"), 201)
        export = build_export(DataExport.objects.create(user=user).id)
        with zipfile.ZipFile(export.file_path) as archive:
            assert {"tasks.csv", "task_stages.csv"} <= set(archive.namelist())
            assert "Con equipaje" in archive.read("tasks.csv").decode()
        user.delete()
        assert not Task.objects.exists()
