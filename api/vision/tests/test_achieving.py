"""Flow 27, decision 3: an objective is achieved only when it is met (R32)."""

import uuid

import pytest

from plans.tests.test_savings_api import create as new_plan
from plans.tests.test_savings_api import guitar
from plans.tests.test_savings_api import move as save
from plans.tests.test_savings_api import push as push_saving
from tracking.tests.helpers import make_habit
from vision.models import Objective
from vision.tests.test_reviews_api import decide
from vision.tests.test_vision_api import achievement, clock, code, objective, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
TODAY = "2027-01-10"
TRIP = [{"span": "quarter", "period_start": "2027-01-01", "expected_text": "Comprar pasajes"}]
__all__ = ["clock", "vision"]  # fixtures of flow 21


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def books(client, **over):
    """From 0 to 12 by 31 December; 6 is enough for the minimum."""
    return objective(
        client,
        **{
            "title": "Leer libros",
            "deadline": "2027-12-31",
            "start_value": 0,
            "minimum": 6,
            "target": 12,
            "checkpoints": [],
            **over,
        },
    )["id"]


def weight(client):
    return books(
        client, title="Bajar de peso", direction="down", start_value=90, minimum=85, target=80
    )


def move(client, item, status="achieved", **extra):
    body = {"status": status, "before": None}
    return client.post(f"{API}/objectives/{item}/move", body, **extra)


def record(client, item, value, day=TODAY):
    return client.post(f"{API}/objectives/{item}/readings", {"local_date": day, "value": value})


def state(item):
    row = Objective.objects.get(id=item)
    return row.status, str(row.achieved_on) if row.achieved_on else None


def met(client, item):
    return ok(client.get(f"{API}/objectives/{item}"))["met"]


def push_reading(client, item, value, at, day=TODAY):
    data = {
        "id": str(uuid.uuid4()),
        "objective": item,
        "local_date": day,
        "value": value,
        "client_created_at": at,
        "updated_at": at,
    }
    operation = {"entity": "objective_reading", "op": "upsert", "data": data}
    body = {"device_id": "phone", "operations": [operation]}
    headers = {"Idempotency-Key": uuid.uuid4().hex}
    return ok(client.post(f"{API}/sync/push", body, headers=headers))["results"][0]


def log(client, habit, value, day=TODAY):
    at = f"{day}T12:00:00Z"
    data = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "local_date": day,
        "value": value,
        "source": "manual",
        "client_created_at": at,
        "updated_at": at,
    }
    ok(client.post(f"{API}/logs", data), 201)
    return data["id"]


class TestRefused:
    def test_by_every_way_and_nothing_changes(self, vision, auth_client, clock):
        item = books(auth_client)
        ok(move(auth_client, item, "active"))
        ok(record(auth_client, item, 6), 201)  # the minimum is not the target
        clock(2027, 4, 2)
        for response in (
            move(auth_client, item),
            auth_client.post(f"{API}/objectives/{item}/achieve", {}),
            decide(auth_client, item, decision="achieve"),
        ):
            assert (response.status_code, code(response)) == (422, "objective_not_met")
            assert "50%" in response.json()["detail"]
        assert state(item) == ("active", None)
        assert met(auth_client, item) is False

    def test_the_detail_is_translated(self, vision, auth_client, user):
        item = books(auth_client)
        found = []
        for language in ("es", "en"):
            user.locale = language
            user.save()
            response = move(auth_client, item, headers={"Accept-Language": language})
            found.append(response.json()["detail"])
        assert found == ["Todavía no se cumple: va en 0%.", "It is not met yet: it is at 0%."]

    def test_free_between_the_other_columns(self, vision, auth_client):
        item = books(auth_client)
        for status in ("active", "planned", "active"):
            ok(move(auth_client, item, status))
            assert state(item) == (status, None)


class TestByItself:
    def test_a_value_on_its_day_and_last_in_the_column(self, vision, auth_client, clock):
        first = books(auth_client)
        ok(record(auth_client, first, 12), 201)
        item = books(auth_client, title="Escribir cuentos")
        clock(2027, 2, 1)
        ok(record(auth_client, item, 11, "2027-01-20"), 201)
        assert state(item) == ("planned", None)
        ok(record(auth_client, item, 13, "2027-01-25"), 201)
        assert state(item) == ("achieved", "2027-01-25")
        rows = ok(auth_client.get(f"{API}/visions/2027"))["objectives"]
        assert [r["id"] for r in rows if r["status"] == "achieved"] == [first, item]

    def test_downwards(self, vision, auth_client):
        item = weight(auth_client)
        ok(record(auth_client, item, 81), 201)
        assert state(item) == ("planned", None)
        assert code(move(auth_client, item)) == "objective_not_met"
        assert record(auth_client, item, 80).status_code == 200
        assert state(item) == ("achieved", TODAY)

    def test_an_old_value_under_a_newer_one_does_not(self, vision, auth_client, clock):
        item = books(auth_client)
        clock(2027, 2, 1)
        ok(record(auth_client, item, 5, "2027-01-20"), 201)
        ok(record(auth_client, item, 12, "2027-01-15"), 201)
        assert state(item) == ("planned", None)

    def test_a_contribution(self, vision, auth_client, clock):
        item = guitar(auth_client)["id"]
        plan = ok(new_plan(auth_client, item), 201)["plans"][0]["id"]
        clock(2027, 1, 20)
        ok(save(auth_client, plan, 2_000_000, "2027-01-15"), 201)
        assert state(item) == ("active", None)
        ok(save(auth_client, plan, 400_000, "2027-01-12"), 201)
        # Put aside on the 12th, but the target was complete on the 15th.
        assert state(item) == ("achieved", "2027-01-15")

    def test_what_a_new_plan_already_had(self, vision, auth_client):
        item = guitar(auth_client)["id"]
        ok(new_plan(auth_client, item, total=3_000_000, starting_amount=2_400_000), 201)
        assert state(item) == ("achieved", TODAY)

    def test_the_habit_that_counts_it(self, vision, auth_client, user, clock):
        habit = make_habit(user, clock(2027, 1, 10).date(), unit="times", repeatable=True)
        item = books(auth_client, habit=str(habit.id))
        log(auth_client, habit, 7)
        clock(2027, 1, 12)
        assert state(item) == ("planned", None)
        log(auth_client, habit, 5, "2027-01-11")
        assert state(item) == ("achieved", "2027-01-11")

    def test_linking_a_habit_that_already_reached_it_waits(self, vision, auth_client, user, clock):
        habit = make_habit(user, clock(2027, 1, 10).date(), unit="times", repeatable=True)
        item = books(auth_client)
        log(auth_client, habit, 12)
        ok(auth_client.patch(f"{API}/objectives/{item}", {"habit": str(habit.id)}))
        assert state(item) == ("planned", None)
        assert met(auth_client, item) is True
        ok(move(auth_client, item))
        assert state(item) == ("achieved", TODAY)

    def test_the_offline_queue_and_what_comes_after_it(self, vision, auth_client, clock):
        item = books(auth_client)
        clock(2027, 1, 12)
        for value, hour, day in ((12, 10, "2027-01-11"), (11, 11, "2027-01-12")):
            at = f"2027-01-12T{hour}:00:00Z"
            assert push_reading(auth_client, item, value, at, day)["status"] == "applied"
        assert state(item) == ("achieved", "2027-01-11")
        assert Objective.objects.get(id=item).current_value == 11

    def test_an_offline_contribution(self, vision, auth_client):
        item = guitar(auth_client)["id"]
        plan = ok(new_plan(auth_client, item), 201)["plans"][0]["id"]
        for amount, hour in ((2_400_000, 10), (1_000, 11)):
            at = f"2027-01-10T{hour}:00:00Z"
            data = {"id": str(uuid.uuid4()), "plan": plan, "amount": amount, "local_date": TODAY}
            result = push_saving(auth_client, **data, client_created_at=at, updated_at=at)
            assert result["status"] == "applied", result
        assert state(item) == ("achieved", TODAY)

    def test_not_in_a_year_that_ended(self, vision, auth_client, clock):
        item = books(auth_client)
        clock(2028, 1, 2)
        result = push_reading(auth_client, item, 12, "2027-12-31T15:00:00Z", "2027-12-31")
        assert result["status"] == "applied"
        assert state(item) == ("planned", None)
        ok(decide(auth_client, item, 4, decision="achieve"))
        assert state(item)[0] == "achieved"


class TestTakenBack:
    def test_it_waits_for_the_next_record(self, vision, auth_client):
        item = books(auth_client)
        ok(record(auth_client, item, 12), 201)
        ok(move(auth_client, item, "active"))
        ok(auth_client.get(f"{API}/objectives/{item}"))
        ok(auth_client.patch(f"{API}/objectives/{item}", {"why": "Otra razón"}))
        assert state(item) == ("active", None)
        assert record(auth_client, item, 13).status_code == 200
        assert state(item) == ("achieved", TODAY)

    def test_editing_the_target_moves_nothing(self, vision, auth_client):
        item = books(auth_client)
        ok(record(auth_client, item, 8), 201)
        ok(auth_client.patch(f"{API}/objectives/{item}", {"target": 8}))
        assert state(item) == ("planned", None)
        ok(move(auth_client, item))

    def test_deleting_a_value_moves_nothing(self, vision, auth_client, clock):
        item = books(auth_client)
        clock(2027, 1, 12)
        ok(record(auth_client, item, 5, "2027-01-12"), 201)
        ok(record(auth_client, item, 12, "2027-01-11"), 201)
        last = Objective.objects.get(id=item).readings.get(local_date="2027-01-12")
        assert auth_client.delete(f"{API}/objective-readings/{last.id}").status_code == 204
        assert state(item) == ("planned", None)

    def test_it_stays_when_the_value_changes(self, vision, auth_client, user, clock):
        habit = make_habit(user, clock(2027, 1, 10).date(), unit="times", repeatable=True)
        item = books(auth_client, habit=str(habit.id))
        entry = log(auth_client, habit, 12)
        assert auth_client.delete(f"{API}/logs/{entry}").status_code == 204
        assert state(item) == ("achieved", TODAY)


class TestAchievement:
    def test_without_tasks_only_the_user_can_tell(self, vision, auth_client):
        item = achievement(auth_client)["id"]
        assert met(auth_client, item) is None
        ok(move(auth_client, item))
        assert state(item) == ("achieved", TODAY)

    def test_with_tasks_it_needs_them_all_and_the_user(self, vision, auth_client):
        data = achievement(auth_client, checkpoints=TRIP)
        item, checkpoint = data["id"], data["checkpoints"][0]["id"]
        url = f"{API}/checkpoints/{checkpoint}/tasks"
        for title in ("Comprar los pasajes", "Reservar el hotel"):
            ok(auth_client.post(url, {"title": title}), 201)
        first, second = (task["id"] for task in ok(auth_client.get(url))["tasks"])
        ok(auth_client.patch(f"{API}/tasks/{first}", {"done": True}))
        refused = move(auth_client, item)
        assert code(refused) == "objective_not_met"
        assert "1" in refused.json()["detail"] and "2" in refused.json()["detail"]
        assert met(auth_client, item) is False
        ok(auth_client.patch(f"{API}/tasks/{second}", {"done": True}))
        assert state(item) == ("planned", None)
        assert met(auth_client, item) is True
        ok(move(auth_client, item))
        assert state(item) == ("achieved", TODAY)
