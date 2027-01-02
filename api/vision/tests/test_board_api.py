"""Flow 27: the board of the vision, how an objective goes and the values of Today."""

import uuid

import pytest

from gamification.models import CoinTransaction
from habits.models import HabitConfigVersion
from plans.models import Task
from tracking.models import PeriodResult
from vision.models import Checkpoint, Objective, ObjectiveReading
from vision.tests.test_vision_api import (
    achievement,
    clock,
    code,
    goal_body,
    new_habit,
    objective,
    vision,
)

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1 = "2027-01-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21
QUARTER = [{"span": "quarter", "period_start": Q1, "expected_value": 20000}]
MONEY = {"unit": "money", "currency": "cop", "start_value": 0, "minimum": 1_200_000}


def move(client, item, status, before=None):
    return client.post(f"{API}/objectives/{item}/move", {"status": status, "before": before})


def column(client, status):
    rows = client.get(f"{API}/visions/2027").json()["objectives"]
    return [row["title"] for row in rows if row["status"] == status]


def money(client, **over):
    return objective(
        client, **{**MONEY, "target": 1_200_000, "area": "leisure", "checkpoints": [], **over}
    )


def plan_for(client, item, **over):
    data = {"name": "Guitarra", "total": 1_200_000, "frequency": "monthly", "day": 5, **over}
    return client.post(
        f"{API}/objectives/{item}/savings-plans",
        data,
        headers={"Idempotency-Key": str(uuid.uuid4())},
    )


@pytest.fixture
def three(vision, auth_client):
    return [
        achievement(auth_client, title=title, area=area)["id"]
        for title, area in (("Uno", "work"), ("Dos", "health"), ("Tres", "home"))
    ]


class TestMove:
    def test_a_new_card_goes_last_in_to_start(self, three, auth_client):
        assert column(auth_client, "planned") == ["Uno", "Dos", "Tres"]

    def test_inside_a_column(self, three, auth_client):
        one, _, last = three
        assert move(auth_client, last, "planned", one).status_code == 200
        assert column(auth_client, "planned") == ["Tres", "Uno", "Dos"]
        move(auth_client, last, "planned")
        assert column(auth_client, "planned") == ["Uno", "Dos", "Tres"]

    def test_between_columns_keeps_the_order_of_both(self, three, auth_client):
        one, two, last = three
        move(auth_client, two, "active")
        move(auth_client, last, "active", two)
        assert column(auth_client, "active") == ["Tres", "Dos"]
        assert column(auth_client, "planned") == ["Uno"]
        move(auth_client, two, "planned", one)
        assert column(auth_client, "planned") == ["Dos", "Uno"]

    def test_achieved_sets_its_date_and_leaving_takes_it_away(self, three, auth_client):
        move(auth_client, three[0], "achieved")
        row = Objective.objects.get(id=three[0])
        assert (row.status, str(row.achieved_on)) == ("achieved", "2027-01-10")
        move(auth_client, three[0], "active")
        row.refresh_from_db()
        assert (row.status, row.achieved_on) == ("active", None)
        assert not CoinTransaction.objects.exists()

    def test_a_dropped_one_comes_back(self, three, auth_client):
        auth_client.post(f"{API}/objectives/{three[0]}/drop", {"note": "No"})
        move(auth_client, three[0], "planned", three[2])
        assert column(auth_client, "planned") == ["Dos", "Uno", "Tres"]
        assert Objective.objects.get(id=three[0]).drop_note is None

    def test_before_a_card_of_another_column(self, three, auth_client):
        response = move(auth_client, three[0], "active", three[1])
        assert (response.status_code, list(response.json()["errors"])) == (400, ["before"])
        assert column(auth_client, "planned") == ["Uno", "Dos", "Tres"]  # nothing moved

    def test_to_start_counts_for_the_area(self, vision, auth_client):
        ids = [achievement(auth_client, title=f"Algo {c}")["id"] for c in "abcde"]
        move(auth_client, ids[0], "achieved")
        achievement(auth_client, title="Otro")
        assert code(move(auth_client, ids[0], "planned")) == "objective_limit_reached"

    def test_dropped_is_not_a_column(self, three, auth_client):
        assert move(auth_client, three[0], "dropped").status_code == 400

    def test_of_another_user(self, three, api_client, other_user):
        api_client.force_login(other_user)
        assert move(api_client, three[0], "active").status_code == 404


class TestStart:
    def status(self, item):
        return Objective.objects.get(id=item).status

    def test_a_planned_one_is_never_late(self, vision, auth_client, clock):
        item = objective(auth_client)
        clock(2027, 5, 1)
        url = f"{API}/objectives/{item['id']}"
        assert auth_client.get(url).json()["expected_pct"] == 0
        move(auth_client, item["id"], "active")
        assert auth_client.get(url).json()["expected_pct"] == 0  # its pace counts from today
        clock(2027, 6, 1)
        assert auth_client.get(url).json()["expected_pct"] > 0

    def test_its_first_habit_starts_it(self, vision, auth_client):
        item = objective(auth_client, checkpoints=QUARTER)
        checkpoint = item["checkpoints"][0]["id"]
        assert new_habit(auth_client, checkpoint=checkpoint, minimum=0).status_code == 400
        assert self.status(item["id"]) == "planned"  # a refused habit starts nothing
        assert new_habit(auth_client, checkpoint=checkpoint).status_code == 201
        assert self.status(item["id"]) == "active"

    def test_its_goal_starts_it(self, vision, auth_client, clock):
        item = objective(auth_client, checkpoints=QUARTER)
        clock(2026, 12, 28)
        response = auth_client.post(f"{API}/goals", goal_body(item["checkpoints"][0]["id"]))
        assert response.status_code == 201, response.json()
        assert self.status(item["id"]) == "active"

    def test_its_savings_start_it(self, vision, auth_client):
        item = money(auth_client)["id"]
        assert plan_for(auth_client, item).status_code == 201
        assert self.status(item) == "active"

    def test_what_the_user_counts_on(self, vision, auth_client):
        item = objective(auth_client, resources=" Tengo dos horas al día ")
        assert item["resources"] == "Tengo dos horas al día"
        url = f"{API}/objectives/{item['id']}"
        assert auth_client.patch(url, {"resources": ""}).json()["resources"] is None


class TestProgress:
    def read(self, client, item):
        return client.get(f"{API}/objectives/{item}/progress").json()

    def test_empty(self, three, auth_client):
        assert self.read(auth_client, three[0]) == {
            "habits": [],
            "goals": [],
            "tasks": {"done": 0, "total": 0, "late": 0},
            "savings": None,
            "last": None,
            "projection": None,
            "carried_to": None,
        }

    def test_what_each_module_recorded(self, vision, auth_client, clock, user):
        item = objective(auth_client, checkpoints=QUARTER)
        checkpoint = item["checkpoints"][0]["id"]
        habit = new_habit(auth_client, checkpoint=checkpoint).json()["id"]
        for day, met in ((10, True), (11, False), (12, True)):
            PeriodResult.objects.create(
                user=user,
                habit_id=habit,
                horizon="day",
                period_start=f"2027-01-{day}",
                period_end=f"2027-01-{day}",
                is_primary=True,
                due_occurrences=1,
                met_occurrences=int(met),
                target_occurrences=int(met),
                state="target" if met else "failed",
                total_value=1,
                met_minimum=met,
                compliance_pct=100 if met else 0,
                met_target=met,
                evaluated_at="2027-01-13T12:00:00Z",
                config_version=HabitConfigVersion.objects.filter(habit=habit).first(),
            )
        task = auth_client.post(
            f"{API}/checkpoints/{checkpoint}/tasks",
            {"title": "Llamar"},
            headers={"Idempotency-Key": str(uuid.uuid4())},
        )
        assert task.status_code == 201, task.json()
        auth_client.post(
            f"{API}/objectives/{item['id']}/readings", {"local_date": "2027-01-09", "value": 5}
        )
        clock(2027, 1, 13)
        found = self.read(auth_client, item["id"])
        assert [(h["title"], h["due"], h["met"]) for h in found["habits"]] == [
            ("Publicar contenido", 3, 2)
        ]
        assert found["tasks"] == {"done": 0, "total": 1, "late": 0}

    def test_the_last_record(self, vision, auth_client, clock):
        item = money(auth_client)["id"]
        url = f"{API}/objectives/{item}/readings"
        auth_client.post(url, {"local_date": "2027-01-10", "value": 5000})
        last = self.read(auth_client, item)["last"]
        assert (last["kind"], last["value"], last["currency"]) == ("value", 5000, "cop")

    def test_of_another_user(self, three, api_client, other_user):
        api_client.force_login(other_user)
        assert api_client.get(f"{API}/objectives/{three[0]}/progress").status_code == 404


class TestToday:
    def read(self, client, day=""):
        return client.get(f"{API}/today{day}").json()

    def test_measures_are_the_values_nobody_counts(self, vision, auth_client):
        weight = objective(auth_client)
        achievement(auth_client, title="Sin medida")
        plan_for(auth_client, money(auth_client)["id"])
        [line] = self.read(auth_client)["measures"]
        assert (line["objective"], line["value"], line["last_date"]) == (weight["id"], 1000, None)
        auth_client.post(
            f"{API}/objectives/{weight['id']}/readings",
            {"local_date": "2027-01-10", "value": 1500},
        )
        [line] = self.read(auth_client)["measures"]
        assert (line["value"], line["last_date"]) == (1500, "2027-01-10")
        assert self.read(auth_client, "?date=2027-01-09")["measures"] == []
        auth_client.post(f"{API}/objectives/{weight['id']}/drop", {})
        assert self.read(auth_client)["measures"] == []

    def test_every_running_plan_is_there(self, vision, auth_client):
        plan_for(auth_client, money(auth_client)["id"], day=25)
        data = self.read(auth_client)
        assert data["contributions"] == []  # not due until the 25th
        [line] = data["savings"]
        assert (line["name"], line["saved"], line["total"]) == ("Guitarra", 0, 1_200_000)

    def test_undated_tasks_of_a_started_period(self, vision, auth_client):
        item = objective(
            auth_client,
            checkpoints=[
                *QUARTER,
                {"span": "quarter", "period_start": "2027-04-01", "expected_value": 30000},
            ],
        )
        for checkpoint, title, due in (
            (0, "Ahora", None),
            (0, "Con fecha", "2027-01-20"),
        ):
            url = f"{API}/checkpoints/{item['checkpoints'][checkpoint]['id']}/tasks"
            data = {"title": title, "due_date": due}
            auth_client.post(url, data, headers={"Idempotency-Key": str(uuid.uuid4())})
        later = Checkpoint.objects.get(id=item["checkpoints"][1]["id"])
        Task.objects.create(user=later.user, checkpoint=later, title="Despues")
        data = self.read(auth_client)
        assert [task["title"] for task in data["undated_tasks"]] == ["Ahora"]
        assert data["undated_tasks"][0]["due_date"] is None


class TestPush:
    def push(self, client, item, value, at, op="upsert", day="2027-01-10", **over):
        data = {
            "id": str(uuid.uuid4()),
            "objective": item,
            "local_date": day,
            "value": value,
            "updated_at": at,
            **over,
        }
        body = {
            "device_id": "phone",
            "operations": [{"entity": "objective_reading", "op": op, "data": data}],
        }
        key = {"Idempotency-Key": str(uuid.uuid4())}
        [result] = client.post(f"{API}/sync/push", body, headers=key).json()["results"]
        return data, result

    def test_a_day_keeps_the_newest_value(self, vision, auth_client):
        item = objective(auth_client)["id"]
        data, result = self.push(auth_client, item, 1500, "2027-01-10T10:00:00Z")
        assert (result["status"], result["id"]) == ("applied", data["id"])
        assert Objective.objects.get(id=item).current_value == 1500
        _, again = self.push(auth_client, item, 1500, "2027-01-10T10:00:00Z", id=data["id"])
        assert again["status"] == "duplicate"
        _, newer = self.push(auth_client, item, 1700, "2027-01-10T11:00:00Z")
        assert (newer["status"], newer["id"]) == ("applied", data["id"])
        _, older = self.push(auth_client, item, 1, "2027-01-10T09:00:00Z")
        assert older["status"] == "conflict"
        assert ObjectiveReading.objects.get().value == 1700

    def test_refused_values(self, vision, auth_client, other_user):
        item = objective(auth_client)["id"]
        at = "2027-01-10T10:00:00Z"
        assert self.push(auth_client, item, 5, at, day="2027-01-11")[1]["code"] == (
            "validation_error"
        )
        assert self.push(auth_client, item, 5, at, op="delete")[1]["status"] == "rejected"
        assert not ObjectiveReading.objects.exists()
        auth_client.force_login(other_user)
        assert self.push(auth_client, item, 5, at)[1]["status"] == "rejected"

    def test_a_computed_objective_takes_none(self, vision, auth_client):
        item = money(auth_client)["id"]
        plan_for(auth_client, item)
        result = self.push(auth_client, item, 5, "2027-01-10T10:00:00Z")[1]
        assert (result["status"], result["code"]) == ("rejected", "objective_computed")
