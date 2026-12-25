"""Flow 15: the backlog of a calendar habit and the plan progress metric."""

from datetime import UTC, date, datetime, timedelta

import pytest
from django.contrib.auth import get_user_model

from core import registry
from focus.models import BacklogItem, BacklogStage
from focus.services import backlog as service
from habits.models import Habit
from tracking.services.sync import pull
from tracking.tests.helpers import make_habit, subcategory

pytestmark = pytest.mark.django_db
TODAY = date(2026, 11, 18)
GOALS = "/api/v1/goals"


@pytest.fixture(autouse=True)
def _now(mid_month):
    subcategory()


def health_sub():
    return (
        subcategory()
        .__class__.objects.live()
        .filter(user__isnull=True, polarity="build", category__area__key="health")
        .order_by("category__sort_order", "sort_order")
        .first()
    )


def calendar_habit(user, **config):
    return make_habit(
        user,
        TODAY - timedelta(days=10),
        subcategory=health_sub(),
        unit="minutes",
        minimum=30,
        link_type="calendar",
        **config,
    )


def url(habit, tail=""):
    return f"/api/v1/habits/{habit.id}/backlog{tail}"


def add_item(client, habit, title="Escribir el capítulo", **extra):
    response = client.post(url(habit, "/items"), {"title": title, **extra}, format="json")
    assert response.status_code == 201, response.json()
    return response.json()


def add_stage(client, habit, title="Borrador"):
    response = client.post(url(habit, "/stages"), {"title": title}, format="json")
    assert response.status_code == 201, response.json()
    return response.json()


def titles(body):
    return [(i["title"], i["stage"]) for i in body["items"]]


class TestBacklog:
    def test_a_new_calendar_habit_has_an_empty_backlog(self, auth_client, user):
        habit = calendar_habit(user)
        body = auth_client.get(url(habit)).json()
        assert body == {"habit": str(habit.id), "stages": [], "items": []}

    def test_items_go_to_the_end_of_their_stage(self, auth_client, user):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        add_item(auth_client, habit, "Uno")
        add_item(auth_client, habit, "Dos", stage=stage["id"])
        body = add_item(auth_client, habit, "  Tres   con espacios ", stage=stage["id"])
        assert titles(body) == [
            ("Uno", None),
            ("Dos", stage["id"]),
            ("Tres con espacios", stage["id"]),
        ]
        assert [i["position"] for i in body["items"]] == [0, 0, 1]

    def test_rename_and_delete_a_stage_keeps_its_items(self, auth_client, user):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        add_item(auth_client, habit, "Suelto")
        add_item(auth_client, habit, "Dentro", stage=stage["id"])
        renamed = auth_client.patch(
            f"/api/v1/backlog-stages/{stage['id']}", {"title": "Revisión"}, format="json"
        ).json()
        assert renamed["stages"][0]["title"] == "Revisión"
        body = auth_client.delete(f"/api/v1/backlog-stages/{stage['id']}").json()
        assert body["stages"] == []
        assert titles(body) == [("Suelto", None), ("Dentro", None)]
        assert BacklogStage.objects.get().deleted_at is not None

    def test_edit_move_and_mark_an_item_done(self, auth_client, user, mid_month):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        item = add_item(auth_client, habit)["items"][0]
        path = f"/api/v1/backlog-items/{item['id']}"
        body = auth_client.patch(
            path, {"title": "Corregir", "stage": stage["id"], "done": True}, format="json"
        ).json()
        assert body["items"][0]["title"] == "Corregir"
        assert body["items"][0]["stage"] == stage["id"]
        assert body["items"][0]["done_at"] == mid_month.isoformat().replace("+00:00", "Z")
        body = auth_client.patch(path, {"done": False, "stage": None}, format="json").json()
        assert (body["items"][0]["done_at"], body["items"][0]["stage"]) == (None, None)

    def test_deleting_an_item_is_soft(self, auth_client, user):
        habit = calendar_habit(user)
        item = add_item(auth_client, habit)["items"][0]
        body = auth_client.delete(f"/api/v1/backlog-items/{item['id']}").json()
        assert body["items"] == []
        assert BacklogItem.objects.get().deleted_at is not None
        assert auth_client.delete(f"/api/v1/backlog-items/{item['id']}").status_code == 404

    def test_the_whole_order_in_one_call(self, auth_client, user):
        habit = calendar_habit(user)
        add_stage(auth_client, habit, "A")
        stages = add_stage(auth_client, habit, "B")["stages"]
        add_item(auth_client, habit, "Uno")
        items = add_item(auth_client, habit, "Dos")["items"]
        b, a = stages[1]["id"], stages[0]["id"]
        order = {
            "stages": [b, a],
            "items": [{"id": items[1]["id"], "stage": b}, {"id": items[0]["id"], "stage": None}],
        }
        body = auth_client.put(url(habit, "/order"), order, format="json").json()
        assert [s["title"] for s in body["stages"]] == ["B", "A"]
        assert titles(body) == [("Dos", b), ("Uno", None)]

    def test_an_order_must_hold_the_whole_backlog(self, auth_client, user):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        items = add_item(auth_client, habit)["items"]
        other = calendar_habit(user)
        foreign = add_stage(auth_client, other)["stages"][0]
        partial = {"stages": [], "items": [{"id": items[0]["id"], "stage": None}]}
        response = auth_client.put(url(habit, "/order"), partial, format="json")
        assert response.status_code == 400
        assert set(response.json()["errors"]) == {"stages"}
        repeated = {
            "stages": [stage["id"]],
            "items": [{"id": items[0]["id"], "stage": foreign["id"]}],
        }
        response = auth_client.put(url(habit, "/order"), repeated, format="json")
        assert set(response.json()["errors"]) == {"items"}

    def test_titles_and_stages_are_validated(self, auth_client, user):
        habit = calendar_habit(user)
        other = calendar_habit(user)
        foreign = add_stage(auth_client, other)["stages"][0]
        blank = auth_client.post(url(habit, "/items"), {"title": "   "}, format="json")
        assert blank.status_code == 400 and "title" in blank.json()["errors"]
        long = auth_client.post(url(habit, "/stages"), {"title": "x" * 81}, format="json")
        assert long.status_code == 400 and "title" in long.json()["errors"]
        wrong = auth_client.post(
            url(habit, "/items"), {"title": "Uno", "stage": foreign["id"]}, format="json"
        )
        assert wrong.status_code == 400 and "stage" in wrong.json()["errors"]

    def test_limits(self, auth_client, user, monkeypatch):
        habit = calendar_habit(user)
        monkeypatch.setattr(service, "MAX_ITEMS", 2)
        monkeypatch.setattr(service, "MAX_STAGES", 1)
        add_item(auth_client, habit)
        add_item(auth_client, habit)
        full = auth_client.post(url(habit, "/items"), {"title": "Otro"}, format="json")
        assert full.status_code == 422
        assert (full.json()["code"], full.json()["limit"]) == ("backlog_limit_reached", 2)
        add_stage(auth_client, habit)
        full = auth_client.post(url(habit, "/stages"), {"title": "Otra"}, format="json")
        assert (full.status_code, full.json()["limit"]) == (422, 1)

    def test_free_and_archived_habits(self, auth_client, user):
        free = make_habit(user, TODAY - timedelta(days=3))
        response = auth_client.get(url(free))
        assert (response.status_code, response.json()["code"]) == (
            422,
            "backlog_needs_calendar_habit",
        )
        habit = calendar_habit(user)
        add_item(auth_client, habit)
        Habit.objects.filter(id=habit.id).update(status="archived")
        assert len(auth_client.get(url(habit)).json()["items"]) == 1
        refused = auth_client.post(url(habit, "/items"), {"title": "Otro"}, format="json")
        assert (refused.status_code, refused.json()["code"]) == (422, "habit_archived")
        Habit.objects.filter(id=habit.id).update(deleted_at=datetime.now(UTC))
        assert auth_client.get(url(habit)).status_code == 404

    def test_other_users_backlogs_are_not_found(self, auth_client, api_client, other_user, user):
        habit = calendar_habit(user)
        body = add_stage(auth_client, habit)
        body = add_item(auth_client, habit, stage=body["stages"][0]["id"])
        api_client.force_login(other_user)
        stage, item = body["stages"][0]["id"], body["items"][0]["id"]
        assert api_client.get(url(habit)).status_code == 404
        assert api_client.post(url(habit, "/items"), {"title": "x"}).status_code == 404
        assert api_client.delete(f"/api/v1/backlog-stages/{stage}").status_code == 404
        assert api_client.patch(f"/api/v1/backlog-items/{item}", {"done": True}).status_code == 404
        assert api_client.delete(f"/api/v1/backlog-items/{item}").status_code == 404
        assert BacklogItem.objects.get().done_at is None

    def test_pulled_by_sync_with_tombstones(self, auth_client, user):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        item = add_item(auth_client, habit, stage=stage["id"])["items"][0]
        snapshot = pull(user, None, 500)
        entities = {c["entity"] for c in snapshot["changes"]}
        assert {"backlog_stage", "backlog_item"} <= entities
        auth_client.delete(f"/api/v1/backlog-stages/{stage['id']}")
        auth_client.delete(f"/api/v1/backlog-items/{item['id']}")
        changes = pull(user, snapshot["next_cursor"], 500)["changes"]
        deletes = {(c["entity"], str(c["id"])) for c in changes if c["op"] == "delete"}
        assert deletes == {("backlog_stage", stage["id"]), ("backlog_item", item["id"])}

    def test_export_and_account_deletion(self, auth_client, user):
        habit = calendar_habit(user)
        stage = add_stage(auth_client, habit)["stages"][0]
        add_item(auth_client, habit, stage=stage["id"])
        exporters = registry.exporters()
        assert exporters["backlog_stages"](user)[0]["title"] == "Borrador"
        assert exporters["backlog_items"](user)[0]["stage"] == stage["id"]
        get_user_model().objects.filter(id=user.id).delete()
        assert not BacklogStage.objects.exists() and not BacklogItem.objects.exists()


def goal_body(**over):
    data = {
        "horizon": "monthly",
        "period_start": "2026-11-01",
        "area": "health",
        "title": "Terminar el libro",
        "why": "Lo quiero publicar",
        "verification": "El manuscrito",
        "metrics": [
            {
                "title": "Plan",
                "kind": "process",
                "process_source": "plan_progress",
                "minimum": 50,
                "target": 100,
            }
        ],
    }
    data.update(over)
    return data


def metric_of(client, goal_id):
    return client.get(f"{GOALS}/{goal_id}").json()["metrics"][0]


class TestPlanProgress:
    def test_refused_without_a_calendar_habit(self, auth_client, user):
        response = auth_client.post(GOALS, goal_body(), format="json")
        assert response.status_code == 400
        error = response.json()["errors"]["metrics.0.process_source"][0]
        assert error["code"] == "no_calendar_habit"

    def test_counts_only_the_goal_days(self, auth_client, user):
        habit = calendar_habit(user)
        goal = auth_client.post(GOALS, goal_body(habits=[str(habit.id)]), format="json").json()
        for title in ("A", "B", "C", "D", "Viejo", "Tarde", "Borrado"):
            body = add_item(auth_client, habit, title)
        ids = {i["title"]: i["id"] for i in body["items"]}
        assert metric_of(auth_client, goal["id"])["current_value"] == 0
        BacklogItem.objects.filter(id=ids["Viejo"]).update(
            created_at=datetime(2026, 11, 10, tzinfo=UTC),
            done_at=datetime(2026, 11, 15, tzinfo=UTC),
        )
        BacklogItem.objects.filter(id=ids["Tarde"]).update(
            created_at=datetime(2026, 12, 2, tzinfo=UTC)
        )
        auth_client.delete(f"/api/v1/backlog-items/{ids['Borrado']}")
        auth_client.patch(f"/api/v1/backlog-items/{ids['A']}", {"done": True}, format="json")
        metric = metric_of(auth_client, goal["id"])
        assert (metric["current_value"], metric["progress_pct"]) == (25, 25.0)

    def test_sub_goal_habits_count_for_the_parent(self, auth_client, user):
        from goals.tests.test_goal_follow_and_close import outcome, parent_category

        parent = auth_client.post(GOALS, goal_body(metrics=[outcome()]), format="json").json()
        sub = auth_client.post(
            GOALS,
            {
                "subgoal_of": parent["id"],
                "category": parent_category(),
                "title": "Primer borrador",
                "why": "Para avanzar",
                "verification": "El archivo",
                "metrics": [outcome(title="Páginas", start_value=0, minimum=10, target=20)],
            },
            format="json",
        ).json()["subgoals"][0]
        habit = calendar_habit(user)
        linked = auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": sub["id"]}, format="json")
        assert linked.status_code == 200, linked.json()
        plan = goal_body()["metrics"][0]
        added = auth_client.post(f"{GOALS}/{parent['id']}/metrics", plan, format="json")
        assert added.status_code == 201, added.json()
        item = add_item(auth_client, habit)["items"][0]
        add_item(auth_client, habit, "Otro")
        auth_client.patch(f"/api/v1/backlog-items/{item['id']}", {"done": True}, format="json")
        metrics = auth_client.get(f"{GOALS}/{parent['id']}").json()["metrics"]
        assert [m["current_value"] for m in metrics if m["kind"] == "process"] == [50]
