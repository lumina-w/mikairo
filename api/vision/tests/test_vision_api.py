"""Flow 21: the vision, its objectives, checkpoints and planning window (R32 to R34)."""

import io
import zipfile
from datetime import UTC, date, datetime, timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from accounts.models import DataExport
from accounts.services.export import build_export
from categories.models import Subcategory
from core.models import SyncTombstone
from gamification.models import CoinTransaction
from goals.models import Goal
from habits.models import Habit, HabitHorizon
from notifications.models import Notification
from tracking.services.evaluation import evaluate_user
from tracking.tests.helpers import make_habit, subcategory
from vision.models import Checkpoint, Objective, VisionImage
from vision.services import images as image_service

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q3 = "2027-07-01"


@pytest.fixture
def clock(monkeypatch, auth_client, user):
    """Set "now" to 07:00 in Bogota of a day, with `clock(2027, 6, 28)`, and sign
    in again: a session does not last the months a test skips."""

    def set_day(year, month, day, hour=12):
        now = datetime(year, month, day, hour, tzinfo=UTC)
        monkeypatch.setattr("django.utils.timezone.now", lambda: now)
        auth_client.force_login(user)
        return now

    set_day(2027, 1, 10)
    subcategory()  # make sure the tree exists
    return set_day


@pytest.fixture
def vision(clock, auth_client):
    response = auth_client.put(f"{API}/visions/2027", {"phrase": "Mi año"})
    assert response.status_code == 201
    return response.json()


def body(**over):
    data = {
        "area": "work",
        "type": "measurable",
        "title": "Llegar a la meta de seguidores",
        "why": "Quiero vender por ese canal",
        "deadline": "2027-09-30",
        "unit": "times",
        "start_value": 1000,
        "minimum": 40000,
        "target": 50000,
        "checkpoints": [{"span": "quarter", "period_start": Q3, "expected_value": 50000}],
    }
    data.update(over)
    return data


KEYS = iter(range(10**6))


def create(client, year=2027, **over):
    return client.post(
        f"{API}/visions/{year}/objectives",
        body(**over),
        headers={"Idempotency-Key": f"objective-{next(KEYS):06d}"},
    )


def objective(client, **over):
    response = create(client, **over)
    assert response.status_code == 201, response.json()
    return response.json()


def achievement(client, **over):
    data = {
        "type": "achievement",
        "unit": None,
        "start_value": None,
        "minimum": None,
        "target": None,
        "checkpoints": [],
    }
    return objective(client, **{**data, **over})


def new_habit(client, sub=None, **over):
    sub = sub or subcategory()
    data = {
        "subcategory": str(sub.id),
        "title": "Publicar contenido",
        "link_type": "free",
        "unit": sub.allowed_units[0],
        "minimum": 1,
        "target": 1,
        "frequency": "daily",
        "schedule_days": [1, 2, 3, 4, 5, 6, 7],
        **over,
    }
    return client.post(
        f"{API}/habits", data, headers={"Idempotency-Key": f"habit-key-{next(KEYS):06d}"}
    )


def in_area(area, polarity="build", unit=None):
    rows = Subcategory.objects.live().filter(
        user__isnull=True, polarity=polarity, category__area__key=area
    )
    return next(s for s in rows if unit is None or unit in s.allowed_units)


def goal_body(checkpoint, **over):
    return {
        "checkpoint": checkpoint,
        "title": "Crecer en la red",
        "why": "Quiero vender por ese canal",
        "verification": "El perfil",
        "metrics": [
            {
                "title": "Seguidores",
                "kind": "outcome",
                "unit": "times",
                "start_value": 1000,
                "minimum": 40000,
                "target": 50000,
            }
        ],
        **over,
    }


def code(response):
    return response.json()["code"]


class TestVision:
    @pytest.mark.parametrize(
        ("year", "status"), [(2026, 422), (2027, 201), (2028, 201), (2029, 422)]
    )
    def test_only_the_current_and_the_next_year(self, clock, auth_client, year, status):
        response = auth_client.put(f"{API}/visions/{year}", {"phrase": "Uno"})
        assert response.status_code == status
        if status == 422:
            assert code(response) == "vision_year_invalid"

    def test_saving_again_edits_it(self, vision, auth_client):
        response = auth_client.put(f"{API}/visions/2027", {"phrase": "  Otra   frase "})
        assert (response.status_code, response.json()["phrase"]) == (200, "Otra frase")
        assert response.json()["id"] == vision["id"]

    def test_the_title_is_optional_and_one_line(self, vision, auth_client):
        assert vision["title"] is None
        body = {"title": "  Un   año  ", "phrase": "Con calma"}
        saved = auth_client.put(f"{API}/visions/2027", body).json()
        assert (saved["title"], saved["phrase"]) == ("Un año", "Con calma")
        saved = auth_client.put(f"{API}/visions/2027", {"title": " ", "phrase": "Otra"}).json()
        assert (saved["title"], saved["phrase"]) == (None, "Otra")

    def test_a_request_without_title_keeps_it(self, vision, auth_client):
        auth_client.put(f"{API}/visions/2027", {"title": "Un año", "phrase": "Con calma"})
        saved = auth_client.put(f"{API}/visions/2027", {"phrase": "Otra"}).json()
        assert (saved["title"], saved["phrase"]) == ("Un año", "Otra")

    def test_a_title_past_60_characters_is_refused(self, clock, auth_client):
        assert auth_client.put(f"{API}/visions/2027", {"title": "a" * 60}).status_code == 201
        response = auth_client.put(f"{API}/visions/2027", {"title": "a" * 61})
        assert (response.status_code, code(response)) == (400, "validation_error")

    def test_a_missing_vision_is_404(self, clock, auth_client):
        assert auth_client.get(f"{API}/visions/2027").status_code == 404

    def test_the_withdrawn_consent_refuses_writes(self, vision, auth_client, user):
        user.sensitive_data_consent_at = None
        user.save()
        assert code(create(auth_client)) == "sensitive_consent_required"
        assert auth_client.get(f"{API}/visions/2027").status_code == 200


class TestObjectives:
    def test_create_with_a_checkpoint(self, vision, auth_client):
        data = objective(auth_client)
        assert (data["current_value"], data["progress_pct"], data["status"]) == (1000, 0, "planned")
        [checkpoint] = data["checkpoints"]
        assert (checkpoint["period_end"], checkpoint["opens_on"], checkpoint["state"]) == (
            "2027-09-30",
            "2027-06-28",
            "locked",
        )
        assert len(auth_client.get(f"{API}/visions/2027").json()["objectives"]) == 1

    def test_a_retry_creates_one(self, vision, auth_client):
        headers = {"Idempotency-Key": "same-key-0001"}
        url = f"{API}/visions/2027/objectives"
        first = auth_client.post(url, body(), headers=headers)
        second = auth_client.post(url, body(), headers=headers)
        assert first.json()["id"] == second.json()["id"]
        assert Objective.objects.count() == 1

    def test_a_material_objective_counts_money_to_its_price(self, vision, auth_client):
        data = objective(
            auth_client,
            area="leisure",
            type="material",
            unit=None,
            start_value=None,
            minimum=None,
            target=1_200_000_000,
            item_model="Modelo de prueba",
            checkpoints=[],
        )
        assert (data["unit"], data["currency"], data["start_value"]) == ("money", "cop", 0)
        assert data["minimum"] == data["target"]

    @pytest.mark.parametrize(
        ("over", "field"),
        [
            ({"title": "Llegar a 50"}, "title"),
            ({"deadline": "2028-01-01"}, "deadline"),
            ({"deadline": "2027-01-09"}, "deadline"),
            ({"minimum": 500}, "minimum"),
            ({"unit": None}, "unit"),
            ({"type": "material", "unit": "times"}, "unit"),
            ({"type": "achievement"}, "target"),
            (
                {"checkpoints": [{"span": "quarter", "period_start": Q3, "expected_value": 1}]},
                "checkpoints.0.expected_value",
            ),
        ],
    )
    def test_refused_values(self, vision, auth_client, over, field):
        response = create(auth_client, **over)
        assert response.status_code == 400
        assert field in response.json()["errors"]
        assert not Objective.objects.exists()

    def test_five_active_per_area(self, vision, auth_client):
        rows = [achievement(auth_client, title=f"Logro {'abcde'[i]}") for i in range(5)]
        sixth = create(auth_client)
        assert (sixth.status_code, code(sixth)) == (422, "objective_limit_reached")
        assert sixth.json()["limit"] == 5
        other_area = objective(auth_client, area="health")
        moved = auth_client.patch(f"{API}/objectives/{other_area['id']}", {"area": "work"})
        assert code(moved) == "objective_limit_reached"
        auth_client.post(f"{API}/objectives/{rows[0]['id']}/achieve", {})
        assert create(auth_client).status_code == 201
        again = auth_client.post(f"{API}/objectives/{rows[0]['id']}/reopen")
        assert code(again) == "objective_limit_reached"

    def test_achieve_drop_and_reopen(self, vision, auth_client):
        url = f"{API}/objectives/{achievement(auth_client)['id']}"
        done = auth_client.post(f"{url}/achieve", {}).json()
        assert (done["status"], done["achieved_on"], done["progress_pct"]) == (
            "achieved",
            "2027-01-10",
            100,
        )
        assert auth_client.get(f"{API}/visions/2027").json()["progress_pct"] == 100
        assert code(auth_client.patch(url, {"title": "Otro nombre"})) == "objective_not_active"
        dropped = auth_client.post(f"{url}/drop", {"note": "Cambio de planes"}).json()
        assert (dropped["status"], dropped["achieved_on"]) == ("dropped", None)
        reopened = auth_client.post(f"{url}/reopen").json()
        assert (reopened["status"], reopened["drop_note"], reopened["progress_pct"]) == (
            "active",
            None,
            0,
        )

    def test_editing_keeps_the_checkpoints_valid(self, vision, auth_client):
        url = f"{API}/objectives/{objective(auth_client)['id']}"
        assert "target" in auth_client.patch(url, {"target": 45000}).json()["errors"]
        assert "deadline" in auth_client.patch(url, {"deadline": "2027-06-30"}).json()["errors"]
        assert auth_client.patch(url, {"target": 60000}).json()["target"] == 60000

    def test_a_stale_edit_is_refused(self, vision, auth_client):
        url = f"{API}/objectives/{objective(auth_client)['id']}"
        old = {"updated_at": "2027-01-01T00:00:00Z", "title": "Nombre viejo"}
        assert code(auth_client.patch(url, old)) == "stale_update"


class TestValues:
    def test_readings_move_the_progress(self, vision, auth_client):
        data = objective(auth_client)
        url = f"{API}/objectives/{data['id']}"
        first = auth_client.post(f"{url}/readings", {"local_date": "2027-01-10", "value": 3000})
        again = auth_client.post(f"{url}/readings", {"local_date": "2027-01-10", "value": 25500})
        assert (first.status_code, again.status_code) == (201, 200)
        assert auth_client.get(url).json()["progress_pct"] == 50
        assert len(auth_client.get(f"{url}/readings").json()) == 1
        assert "unit" in auth_client.patch(url, {"unit": "pages"}).json()["errors"]
        auth_client.delete(f"{API}/objective-readings/{again.json()['id']}")
        assert auth_client.get(url).json()["current_value"] == 1000

    def test_a_future_day_is_refused(self, vision, auth_client):
        url = f"{API}/objectives/{objective(auth_client)['id']}/readings"
        response = auth_client.post(url, {"local_date": "2027-01-11", "value": 1})
        assert "local_date" in response.json()["errors"]

    def test_a_measure_that_goes_down(self, vision, auth_client):
        data = objective(
            auth_client,
            type="physical",
            unit="grams",
            direction="down",
            start_value=70000,
            minimum=66000,
            target=64000,
            checkpoints=[],
        )
        url = f"{API}/objectives/{data['id']}"
        auth_client.post(f"{url}/readings", {"local_date": "2027-01-10", "value": 67000})
        assert auth_client.get(url).json()["progress_pct"] == 50

    def test_the_total_of_a_habit_is_the_value(self, vision, auth_client, user):
        habit = make_habit(user, date(2027, 1, 10), unit="times", repeatable=True)
        data = objective(
            auth_client, habit=str(habit.id), start_value=0, minimum=5, target=10, checkpoints=[]
        )
        assert (
            auth_client.post(
                f"{API}/logs",
                {
                    "habit": str(habit.id),
                    "local_date": "2027-01-10",
                    "value": 4,
                    "id": "11111111-1111-4111-8111-111111111111",
                    "source": "manual",
                    "client_created_at": "2027-01-10T12:00:00Z",
                    "updated_at": "2027-01-10T12:00:00Z",
                },
            ).status_code
            == 201
        )
        url = f"{API}/objectives/{data['id']}"
        assert auth_client.get(url).json()["current_value"] == 4
        refused = auth_client.post(f"{url}/readings", {"local_date": "2027-01-10", "value": 1})
        assert code(refused) == "objective_computed"

    def test_a_habit_of_another_unit_is_refused(self, vision, auth_client, user):
        habit = make_habit(user, date(2027, 1, 10), unit="minutes")
        assert "habit" in create(auth_client, habit=str(habit.id)).json()["errors"]


class TestCheckpoints:
    @pytest.mark.parametrize(
        ("span", "start", "status"),
        [
            ("half_year", "2027-01-01", 201),
            ("half_year", "2027-04-01", 422),
            ("quarter", "2027-04-01", 201),
            ("quarter", "2027-05-01", 422),
            ("quarter", "2027-10-01", 422),  # after the deadline
            ("quarter", Q3, 409),
            ("month", "2027-07-01", 201),  # inside the quarter it already has
            ("month", "2027-07-02", 422),
            ("month", "2027-10-01", 422),
        ],
    )
    def test_periods(self, vision, auth_client, span, start, status):
        url = f"{API}/objectives/{objective(auth_client)['id']}/checkpoints"
        data = {"span": span, "period_start": start, "expected_value": 20000}
        assert auth_client.post(url, data).status_code == status

    def test_edit_and_delete(self, vision, auth_client):
        [checkpoint] = objective(auth_client)["checkpoints"]
        url = f"{API}/checkpoints/{checkpoint['id']}"
        edited = auth_client.patch(url, {"expected_value": 45000}).json()
        assert edited["checkpoints"][0]["expected_value"] == 45000
        objective(auth_client)  # another one for the same quarter (R33)
        assert auth_client.delete(url).status_code == 204
        assert auth_client.delete(url).status_code == 404


MONTH = {"span": "month", "period_start": "2027-07-01", "expected_value": 20000}


class TestMonths:
    """R33: a month has its own window and plans, and the year keeps one in each period."""

    def test_its_plans_wait_for_its_own_window(self, vision, auth_client, clock):
        august = {"span": "month", "period_start": "2027-08-01", "expected_value": 30000}
        [row] = objective(auth_client, checkpoints=[august])["checkpoints"]
        assert (row["period_end"], row["opens_on"], row["state"]) == (
            "2027-08-31",
            "2027-07-29",
            "locked",
        )
        edited = auth_client.patch(f"{API}/checkpoints/{row['id']}", {"expected_value": 35000})
        assert edited.status_code == 200
        clock(2027, 7, 28)
        tasks = f"{API}/checkpoints/{row['id']}/tasks"
        assert code(new_habit(auth_client, checkpoint=row["id"])) == "checkpoint_not_open"
        assert code(auth_client.post(tasks, {"title": "Grabar"})) == "checkpoint_not_open"
        clock(2027, 7, 29)
        habit = new_habit(auth_client, checkpoint=row["id"]).json()
        assert (habit["start_date"], habit["checkpoint"]) == ("2027-08-01", row["id"])
        horizon = HabitHorizon.objects.get(habit_id=habit["id"])
        assert (horizon.start_date, horizon.end_date) == (date(2027, 8, 1), date(2027, 8, 31))
        assert auth_client.post(tasks, {"title": "Grabar"}).status_code == 201

    def test_several_are_added_at_once(self, vision, auth_client):
        data = objective(auth_client, checkpoints=[])
        rows = [MONTH, {**MONTH, "span": "quarter", "expected_value": 30000}]
        response = auth_client.post(
            f"{API}/objectives/{data['id']}/checkpoints/bulk", {"checkpoints": rows}
        )
        assert response.status_code == 201
        saved = {(c["span"], c["expected_value"]) for c in response.json()["checkpoints"]}
        assert saved == {("month", 20000), ("quarter", 30000)}

    @pytest.mark.parametrize(
        ("wrong", "status", "error"),
        [
            ({"expected_value": 60000}, 400, "validation_error"),
            ({"period_start": "2027-10-01"}, 422, "checkpoint_period_invalid"),
            ({"period_start": "2027-07-01"}, 409, "checkpoint_period_taken"),
        ],
    )
    def test_one_refused_adds_none(self, vision, auth_client, wrong, status, error):
        data = objective(auth_client, checkpoints=[])
        rows = [MONTH, {**MONTH, "period_start": "2027-08-01", **wrong}]
        response = auth_client.post(
            f"{API}/objectives/{data['id']}/checkpoints/bulk", {"checkpoints": rows}
        )
        assert (response.status_code, code(response)) == (status, error)
        if status == 400:
            assert list(response.json()["errors"]) == ["checkpoints.1.expected_value"]
        assert not Checkpoint.objects.filter(objective_id=data["id"]).exists()

    @pytest.mark.parametrize("size", [0, 19])
    def test_from_1_to_18_at_once(self, vision, auth_client, size):
        url = f"{API}/objectives/{objective(auth_client)['id']}/checkpoints/bulk"
        assert auth_client.post(url, {"checkpoints": [MONTH] * size}).status_code == 400

    def test_several_need_a_session_and_their_owner(
        self, vision, auth_client, api_client, other_user
    ):
        data = objective(auth_client, checkpoints=[])
        url = f"{API}/objectives/{data['id']}/checkpoints/bulk"
        assert api_client.post(url, {"checkpoints": [MONTH]}).status_code in (401, 403)
        api_client.force_login(other_user)
        assert api_client.post(url, {"checkpoints": [MONTH]}).status_code == 404
        assert not Checkpoint.objects.filter(objective_id=data["id"]).exists()

    def test_it_never_becomes_a_goal(self, vision, auth_client, clock):
        [row] = objective(auth_client, checkpoints=[MONTH])["checkpoints"]
        clock(2027, 6, 28)
        response = auth_client.post(
            f"{API}/goals", goal_body(row["id"]), headers={"Idempotency-Key": "month-goal-0001"}
        )
        assert code(response) == "checkpoint_not_plannable"

    @pytest.mark.parametrize("span", ["quarter", "month"])
    def test_the_last_one_of_a_period_stays(self, vision, auth_client, span):
        row = {**MONTH, "span": span}
        first, second = (
            objective(auth_client, checkpoints=[row])["checkpoints"][0]["id"] for _ in range(2)
        )
        assert auth_client.delete(f"{API}/checkpoints/{first}").status_code == 204
        response = auth_client.delete(f"{API}/checkpoints/{second}")
        assert (response.status_code, code(response)) == (409, "checkpoint_required")

    def test_a_dropped_objective_neither_counts_nor_waits(self, vision, auth_client):
        kept, dropped = (objective(auth_client, checkpoints=[MONTH]) for _ in range(2))
        auth_client.post(f"{API}/objectives/{dropped['id']}/drop", {})
        url = f"{API}/checkpoints/"
        response = auth_client.delete(f"{url}{kept['checkpoints'][0]['id']}")
        assert code(response) == "checkpoint_required"
        assert auth_client.delete(f"{url}{dropped['checkpoints'][0]['id']}").status_code == 204
        assert auth_client.delete(f"{API}/objectives/{kept['id']}").status_code == 204

    def test_a_half_year_is_not_required(self, vision, auth_client):
        row = {"span": "half_year", "period_start": "2027-01-01", "expected_value": 2000}
        [checkpoint] = objective(auth_client, checkpoints=[row])["checkpoints"]
        assert auth_client.delete(f"{API}/checkpoints/{checkpoint['id']}").status_code == 204

    def test_it_closes_on_its_own(self, vision, auth_client, clock, user):
        [row] = objective(auth_client, checkpoints=[MONTH])["checkpoints"]
        evaluate_user(user, clock(2027, 8, 1))
        found = Checkpoint.objects.get(id=row["id"])
        assert (found.result, found.closed_at is not None) == ("missed", True)


class TestWindow:
    """R33: closed on 27 June, open on 28 June, due from 1 July."""

    def test_the_day_before_the_window_is_refused(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 27)
        response = new_habit(auth_client, checkpoint=checkpoint["id"])
        assert (response.status_code, code(response)) == (422, "checkpoint_not_open")
        assert response.json()["opens_on"] == "2027-06-28"

    def test_the_window_follows_the_users_timezone(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 28, hour=3)  # still 27 June in Bogota
        assert code(new_habit(auth_client, checkpoint=checkpoint["id"])) == "checkpoint_not_open"

    def test_a_habit_planned_in_the_window_is_due_from_the_first_day(
        self, vision, auth_client, clock, user
    ):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 28)
        response = new_habit(auth_client, checkpoint=checkpoint["id"])
        assert response.status_code == 201, response.json()
        habit = response.json()
        assert (habit["start_date"], habit["checkpoint"], habit["goal"]) == (
            Q3,
            checkpoint["id"],
            None,
        )
        horizon = HabitHorizon.objects.get(habit_id=habit["id"])
        assert (horizon.start_date, horizon.end_date) == (date(2027, 7, 1), date(2027, 9, 30))
        assert auth_client.get(f"{API}/today").json()["habits"] == []
        evaluate_user(user, clock(2027, 7, 1))
        assert not CoinTransaction.objects.exists()
        assert len(auth_client.get(f"{API}/today").json()["habits"]) == 1

    def test_a_half_year_takes_no_plan(self, vision, auth_client):
        row = {"span": "half_year", "period_start": "2027-01-01", "expected_value": 2000}
        [checkpoint] = objective(auth_client, checkpoints=[row])["checkpoints"]
        assert checkpoint["state"] == "open"
        response = new_habit(auth_client, checkpoint=checkpoint["id"])
        assert code(response) == "checkpoint_not_plannable"

    def test_months_and_weeks_of_the_goal_have_their_window(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 28)
        parent = auth_client.post(f"{API}/goals", goal_body(checkpoint["id"])).json()["id"]
        clock(2027, 7, 1)

        def child(horizon, start, parent):
            data = goal_body(None, horizon=horizon, period_start=start, parent=parent)
            return auth_client.post(f"{API}/goals", data)

        month = child("monthly", "2027-07-01", parent)
        assert month.status_code == 201
        assert month.json()["checkpoint"] == checkpoint["id"]
        clock(2027, 7, 28)
        assert code(child("monthly", "2027-08-01", parent)) == "checkpoint_not_open"
        clock(2027, 7, 29)
        assert child("monthly", "2027-08-01", parent).status_code == 201
        clock(2027, 7, 16)  # Friday
        week = child("weekly", "2027-07-19", month.json()["id"])
        assert week.json()["opens_on"] == "2027-07-17"
        clock(2027, 7, 17)
        assert child("weekly", "2027-07-19", month.json()["id"]).status_code == 201

    def test_other_goals_keep_the_next_period(self, vision, auth_client, clock):
        data = goal_body(None, horizon="quarterly", period_start="2027-04-01", area="health")
        assert auth_client.post(f"{API}/goals", data).status_code == 201


class TestQuarterAhead:
    """R34: during the quarter before, at least 48 hours before its own starts."""

    @pytest.mark.parametrize(
        ("day", "status"),
        [((2027, 3, 31), 422), ((2027, 4, 1), 201), ((2027, 6, 28), 201), ((2027, 6, 29), 422)],
    )
    def test_a_checkpoint_becomes_one_only_on_time(self, vision, auth_client, clock, day, status):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(*day)
        response = auth_client.post(f"{API}/goals", goal_body(checkpoint["id"]))
        assert response.status_code == status, response.json()
        if status == 422:
            assert code(response) == "goal_period_invalid"

    @pytest.mark.parametrize("day", [(2027, 3, 30), (2027, 4, 1), (2027, 5, 10)])
    def test_one_on_its_own_is_late_too(self, vision, auth_client, clock, day):
        data = goal_body(None, horizon="quarterly", period_start="2027-04-01", area="health")
        clock(*day)
        response = auth_client.post(f"{API}/goals", data)
        assert (response.status_code, code(response)) == (422, "goal_period_invalid")
        assert response.json()["closes_on"] == "2027-03-29"

    def test_the_last_day_follows_the_users_timezone(self, vision, auth_client, clock):
        data = goal_body(None, horizon="quarterly", period_start="2027-04-01", area="health")
        clock(2027, 3, 30, hour=3)  # still 29 March in Bogota
        assert auth_client.post(f"{API}/goals", data).status_code == 201

    def test_its_texts_stay_once_the_quarter_ended(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 28)
        goal = auth_client.post(f"{API}/goals", goal_body(checkpoint["id"])).json()
        task = auth_client.post(f"{API}/goals/{goal['id']}/tasks", {"title": "Reservar"}).json()
        task = task["tasks"][0]["id"]
        url = f"{API}/goals/{goal['id']}"
        clock(2027, 9, 30)
        assert auth_client.patch(url, {"title": "Otro nombre"}).status_code == 200
        clock(2027, 10, 1)
        assert code(auth_client.patch(url, {"title": "Tarde"})) == "goal_not_open"
        assert code(auth_client.post(f"{url}/tasks", {"title": "Tarde"})) == "tasks_closed"
        assert code(auth_client.patch(f"{API}/tasks/{task}", {"title": "Tarde"})) == "tasks_closed"
        assert auth_client.patch(f"{API}/tasks/{task}", {"done": True}).status_code == 200


class TestEndedYear:
    """R32: a year that ended is only read; its review and its balance have their own tests."""

    def test_nothing_of_it_changes(self, vision, auth_client, clock):
        item = objective(auth_client)
        url = f"{API}/objectives/{item['id']}"
        clock(2027, 12, 31)
        assert auth_client.patch(url, {"title": "Otro nombre"}).status_code == 200
        clock(2028, 1, 1)
        for response in (
            auth_client.patch(url, {"title": "Tarde"}),
            auth_client.post(f"{url}/move", {"status": "active", "before": None}),
            auth_client.post(f"{url}/achieve", {}),
            auth_client.post(f"{url}/drop", {}),
            auth_client.post(f"{url}/reopen", {}),
            auth_client.post(f"{url}/readings", {"local_date": "2027-12-31", "value": 2000}),
            auth_client.delete(f"{API}/visions/2027/cover"),
            auth_client.delete(url),
        ):
            assert (response.status_code, code(response)) == (409, "vision_year_closed")
        assert auth_client.get(url).json()["title"] == "Otro nombre"

    def test_it_ends_in_the_users_timezone(self, vision, auth_client, clock):
        url = f"{API}/objectives/{objective(auth_client)['id']}"
        clock(2028, 1, 1, hour=3)  # still 31 December in Bogota
        assert auth_client.patch(url, {"title": "Otro nombre"}).status_code == 200


class TestGoalOfTheQuarter:
    @pytest.fixture
    def opened(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 6, 28)
        return checkpoint["id"]

    def test_it_takes_the_period_the_area_and_the_habits(self, opened, auth_client):
        habit = new_habit(auth_client, in_area("money"), checkpoint=opened).json()["id"]
        response = auth_client.post(f"{API}/goals", goal_body(opened))
        assert response.status_code == 201, response.json()
        goal = response.json()
        assert (goal["horizon"], goal["period_start"], goal["area"], goal["habits"]) == (
            "quarterly",
            Q3,
            "work",
            [habit],
        )
        stored = Habit.objects.get(id=habit)
        assert (stored.checkpoint_id, str(stored.goal_id)) == (None, goal["id"])
        [checkpoint] = auth_client.get(f"{API}/visions/2027").json()["objectives"][0]["checkpoints"]
        assert (checkpoint["goal"], checkpoint["habits"]) == (goal["id"], [])
        assert code(new_habit(auth_client, checkpoint=opened, title="Otro")) == (
            "checkpoint_not_plannable"
        )
        other = new_habit(auth_client, in_area("home"), goal=goal["id"], title="Otro habito")
        assert (other.status_code, other.json()["start_date"]) == (201, Q3)

    def test_deleting_it_gives_the_habits_back(self, opened, auth_client):
        habit = new_habit(auth_client, checkpoint=opened).json()["id"]
        goal = auth_client.post(f"{API}/goals", goal_body(opened)).json()["id"]
        assert auth_client.delete(f"{API}/goals/{goal}").status_code == 204
        assert str(Habit.objects.get(id=habit).checkpoint_id) == opened

    def test_three_quarterly_goals_pay(self, opened, auth_client, clock):
        rows = [opened] + [
            objective(auth_client, area=area)["checkpoints"][0]["id"]
            for area in ("health", "home", "money")
        ]
        for checkpoint in rows[:3]:
            assert auth_client.post(f"{API}/goals", goal_body(checkpoint)).status_code == 201
        assert code(auth_client.post(f"{API}/goals", goal_body(rows[3]))) == "goal_limit_reached"
        assert new_habit(auth_client, checkpoint=rows[3]).status_code == 201

    def test_a_different_area_or_period_is_refused(self, opened, auth_client):
        data = goal_body(opened, area="health", period_start="2027-04-01")
        assert {"area", "period_start"} <= auth_client.post(f"{API}/goals", data).json()[
            "errors"
        ].keys()

    def test_an_objective_with_an_active_goal_stays(self, opened, auth_client):
        auth_client.post(f"{API}/goals", goal_body(opened))
        row = Checkpoint.objects.get(id=opened)
        for url in (f"{API}/objectives/{row.objective_id}", f"{API}/checkpoints/{opened}"):
            response = auth_client.delete(url)
            assert (response.status_code, code(response)) == (409, "objective_in_use")
        auth_client.post(f"{API}/objectives/{row.objective_id}/drop", {})
        assert Goal.objects.get().status == "active"


class TestLinks:
    @pytest.fixture
    def opened(self, vision, auth_client, clock):
        [checkpoint] = objective(auth_client)["checkpoints"]
        clock(2027, 7, 5)
        return checkpoint["id"]

    def test_link_an_existing_habit_and_unlink_it(self, opened, auth_client, user):
        habit = make_habit(user, date(2027, 7, 1), subcategory=in_area("money"))
        url = f"{API}/habits/{habit.id}"
        assert auth_client.patch(url, {"checkpoint": opened}).json()["checkpoint"] == opened
        assert habit.horizons.order_by("-start_date").first().end_date == date(2027, 9, 30)
        assert auth_client.patch(url, {"checkpoint": None}).json()["checkpoint"] is None

    def test_a_goal_and_a_checkpoint_together_are_refused(self, opened, auth_client):
        goal = auth_client.post(
            f"{API}/goals",
            goal_body(None, horizon="monthly", period_start="2027-07-01", area="health"),
        ).json()["id"]
        response = new_habit(auth_client, checkpoint=opened, goal=goal)
        assert "checkpoint" in response.json()["errors"]

    def test_deleting_the_objective_frees_its_habits(self, opened, auth_client):
        habit = new_habit(auth_client, checkpoint=opened).json()["id"]
        parent = Checkpoint.objects.get(id=opened).objective_id
        assert auth_client.delete(f"{API}/objectives/{parent}").status_code == 204
        assert Habit.objects.get(id=habit).checkpoint_id is None
        assert auth_client.get(f"{API}/visions/2027").json()["objectives"] == []

    def test_a_calendar_habit_blocks_the_delete(self, opened, auth_client, user):
        habit = make_habit(user, date(2027, 7, 1), unit="minutes")
        Habit.objects.filter(id=habit.id).update(checkpoint=opened, link_type="calendar")
        parent = Checkpoint.objects.get(id=opened).objective_id
        response = auth_client.delete(f"{API}/objectives/{parent}")
        assert code(response) == "objective_in_use"


class TestJob:
    def test_a_checkpoint_closes_once_and_frees_its_habits(self, vision, auth_client, clock, user):
        data = objective(auth_client)
        url = f"{API}/objectives/{data['id']}"
        clock(2027, 9, 1)
        habit = new_habit(auth_client, checkpoint=data["checkpoints"][0]["id"]).json()["id"]
        auth_client.post(f"{url}/readings", {"local_date": "2027-09-01", "value": 50000})
        evaluate_user(user, clock(2027, 9, 30))
        assert auth_client.get(url).json()["checkpoints"][0]["state"] == "open"
        now = clock(2027, 10, 1)
        coins = CoinTransaction.objects.filter(reason__startswith="goal").count()
        evaluate_user(user, now)
        evaluate_user(user, now + timedelta(hours=1))
        [checkpoint] = auth_client.get(url).json()["checkpoints"]
        assert (checkpoint["state"], checkpoint["final_value"]) == ("reached", 50000)
        assert Checkpoint.objects.get().closed_at == now
        assert Habit.objects.get(id=habit).checkpoint_id is None
        assert CoinTransaction.objects.filter(reason__startswith="goal").count() == coins
        change = auth_client.patch(
            f"{API}/checkpoints/{checkpoint['id']}", {"expected_value": 2000}
        )
        assert code(change) == "checkpoint_closed"

    def test_a_closed_checkpoint_does_not_hold_the_target(self, vision, auth_client, clock, user):
        """Its value is history: it cannot be adjusted, so it never blocks a new target."""
        checkpoints = [
            {"span": "quarter", "period_start": "2027-01-01", "expected_value": 30000},
            {"span": "quarter", "period_start": Q3, "expected_value": 20000},
        ]
        data = objective(auth_client, checkpoints=checkpoints)
        url = f"{API}/objectives/{data['id']}"
        evaluate_user(user, clock(2027, 4, 1))
        refused = auth_client.patch(url, {"minimum": 12000, "target": 15000})
        assert refused.json()["errors"]["target"][0]["code"] == "leaves_checkpoint"
        lowered = auth_client.patch(url, {"minimum": 20000, "target": 25000})
        assert lowered.status_code == 200, lowered.json()
        closed = lowered.json()["checkpoints"][0]
        assert (closed["state"], closed["expected_value"]) == ("missed", 30000)

    def test_missed_and_done(self, vision, auth_client, clock, user):
        first = {"span": "quarter", "period_start": "2027-01-01", "expected_text": "Inscrita"}
        kept = achievement(auth_client, checkpoints=[first], title="Graduarme")
        lost = achievement(auth_client, checkpoints=[first], title="Viajar")
        url = f"{API}/checkpoints/{kept['checkpoints'][0]['id']}"
        assert auth_client.patch(url, {"done": True}).json()["checkpoints"][0]["done"] is True
        evaluate_user(user, clock(2027, 4, 1))
        states = [
            auth_client.get(f"{API}/objectives/{o['id']}").json()["checkpoints"][0]["state"]
            for o in (kept, lost)
        ]
        assert states == ["reached", "missed"]

    def test_notices(self, vision, auth_client, clock, user):
        first = objective(auth_client)["checkpoints"][0]["id"]
        second = objective(auth_client, area="health")["checkpoints"][0]["id"]

        def notices(kind):
            return [n.payload for n in Notification.objects.filter(user=user, type=kind)]

        evaluate_user(user, clock(2027, 6, 27))
        assert notices("checkpoint_window_open") == []
        for _ in range(2):
            evaluate_user(user, clock(2027, 6, 28))
        [payload] = notices("checkpoint_window_open")
        assert payload["period_start"] == Q3
        assert set(payload["checkpoint_ids"]) == {first, second}
        new_habit(auth_client, checkpoint=first)
        evaluate_user(user, clock(2027, 6, 30))
        [payload] = notices("checkpoint_unplanned")
        assert payload["checkpoint_ids"] == [second]


def picture(size=(2000, 1000), noise=False, **options) -> SimpleUploadedFile:
    output = io.BytesIO()
    image = Image.effect_noise(size, 90).convert("RGB") if noise else Image.new("RGB", size, "red")
    image.save(output, "JPEG", **options)
    return SimpleUploadedFile("photo.jpg", output.getvalue())


WORDS = {"title": "My guitar", "description": "The one I tried"}


class TestImages:
    def add(self, client, url, words=WORDS, **options):
        return client.post(url, {"image": picture(**options), **words}, format="multipart")

    def test_up_to_three_without_metadata(self, vision, auth_client):
        url = f"{API}/objectives/{objective(auth_client)['id']}/images"
        exif = Image.Exif()
        exif[0x010F] = "SecretCamera"
        for _ in range(3):
            response = self.add(auth_client, url, exif=exif)
            assert response.status_code == 201
        fourth = self.add(auth_client, url)
        assert (code(fourth), fourth.json()["limit"]) == ("image_limit_reached", 3)
        image = response.json()["images"][0]
        served = auth_client.get(image["url"])
        assert served["Content-Type"] == "image/webp"
        assert b"SecretCamera" not in served.content
        assert Image.open(io.BytesIO(served.content)).size == (1280, 640)
        assert auth_client.delete(image["url"]).status_code == 204
        assert VisionImage.objects.count() == 2

    def test_its_title_and_description(self, vision, auth_client, api_client, other_user):
        made = self.add(auth_client, f"{API}/objectives/{objective(auth_client)['id']}/images")
        image = made.json()["images"][0]
        assert {k: image[k] for k in WORDS} == WORDS
        saved = auth_client.patch(image["url"], {"title": "My first guitar"}, format="json")
        assert saved.status_code == 200
        changed = {**WORDS, "title": "My first guitar"}
        assert {k: saved.json()["images"][0][k] for k in WORDS} == changed
        for field, size in (("title", 80), ("description", 280)):
            for wrong in ("", "   ", None, "x" * (size + 1)):
                refused = auth_client.patch(image["url"], {field: wrong}, format="json")
                assert (refused.status_code, list(refused.json()["errors"])) == (400, [field])
        kept = VisionImage.objects.get(id=image["id"])
        assert {k: getattr(kept, k) for k in WORDS} == changed
        api_client.force_login(other_user)
        assert api_client.patch(image["url"], WORDS, format="json").status_code == 404

    def test_an_image_is_not_added_without_both_texts(self, vision, auth_client):
        url = f"{API}/objectives/{objective(auth_client)['id']}/images"
        missing = self.add(auth_client, url, words={})
        assert missing.status_code == 400
        assert set(missing.json()["errors"]) == {"title", "description"}
        for field, size in (("title", 80), ("description", 280)):
            for wrong in ("", "   ", "x" * (size + 1)):
                refused = self.add(auth_client, url, words={**WORDS, field: wrong})
                assert (refused.status_code, list(refused.json()["errors"])) == (400, [field])
        assert not VisionImage.objects.exists()

    def test_another_user_adds_no_image(self, vision, auth_client, api_client, other_user):
        url = f"{API}/objectives/{objective(auth_client)['id']}/images"
        api_client.force_login(other_user)
        assert self.add(api_client, url).status_code == 404

    def test_an_old_image_without_texts_stays_and_takes_both(self, vision, auth_client):
        row = Objective.objects.get(id=objective(auth_client)["id"])
        old = VisionImage.objects.create(
            user=row.user, vision=row.vision, objective=row, content=b"image"
        )
        shown = auth_client.get(f"{API}/objectives/{row.id}").json()["images"][0]
        assert (shown["title"], shown["description"]) == (None, None)
        half = auth_client.patch(shown["url"], {"title": "My guitar"}, format="json")
        assert (half.status_code, list(half.json()["errors"])) == (400, ["description"])
        old.refresh_from_db()
        assert old.title is None
        full = auth_client.patch(shown["url"], WORDS, format="json").json()["images"][0]
        assert {k: full[k] for k in WORDS} == WORDS

    def test_the_cover_takes_no_title(self, vision, auth_client):
        cover = auth_client.put(
            f"{API}/visions/2027/cover", {"image": picture()}, format="multipart"
        ).json()["cover_url"]
        assert auth_client.patch(cover, {"title": "No"}, format="json").status_code == 404

    def test_a_heavy_image_ends_under_the_limit(self):
        content = image_service.encode(picture((1600, 1600), noise=True, quality=60).read())
        assert len(content) <= image_service.MAX_STORED_BYTES

    def test_the_cover_is_replaced_and_removed(self, vision, auth_client):
        url = f"{API}/visions/2027/cover"
        for _ in range(2):
            data = auth_client.put(url, {"image": picture()}, format="multipart").json()
        assert VisionImage.objects.count() == 1
        assert auth_client.get(data["cover_url"]).status_code == 200
        assert auth_client.delete(url).json()["cover_url"] is None

    def test_a_wrong_or_large_file(self, vision, auth_client, monkeypatch):
        url = f"{API}/visions/2027/cover"
        wrong = {"image": SimpleUploadedFile("a.jpg", b"not an image")}
        assert "image" in auth_client.put(url, wrong, format="multipart").json()["errors"]
        monkeypatch.setattr(image_service, "MAX_UPLOAD_BYTES", 10)
        large = auth_client.put(url, {"image": picture()}, format="multipart")
        assert (large.status_code, code(large)) == (413, "payload_too_large")

    def test_another_user_never_sees_it(self, vision, auth_client, api_client, other_user):
        cover = auth_client.put(
            f"{API}/visions/2027/cover", {"image": picture()}, format="multipart"
        ).json()["cover_url"]
        api_client.force_login(other_user)
        assert api_client.get(cover).status_code == 404
        assert api_client.get(f"{API}/visions/2027").status_code == 404


class TestDataRights:
    def test_the_export_has_the_vision_and_its_images(self, vision, auth_client, user):
        data = objective(auth_client)
        url = f"{API}/objectives/{data['id']}/images"
        auth_client.post(url, {"image": picture(), **WORDS}, format="multipart")
        export = build_export(DataExport.objects.create(user=user).id)
        with zipfile.ZipFile(export.file_path) as archive:
            names = archive.namelist()
            assert {"visions.csv", "objectives.csv", "checkpoints.csv"} <= set(names)
            assert "objective_images.csv" in names
            assert any(n.startswith(f"vision-images/{data['id']}-") for n in names)

    def test_the_sync_pull_has_the_rows_and_the_deletes(self, vision, auth_client):
        data = objective(auth_client)

        def pulled(cursor=None):
            query = f"?cursor={cursor}" if cursor else ""
            page = auth_client.get(f"{API}/sync/pull{query}").json()
            return page, {(c["entity"], c["op"]) for c in page["changes"]}

        page, found = pulled()
        assert {("vision", "upsert"), ("objective", "upsert"), ("checkpoint", "upsert")} <= found
        auth_client.delete(f"{API}/objectives/{data['id']}")
        _page, found = pulled(page["next_cursor"])
        assert {("objective", "delete"), ("checkpoint", "delete")} <= found
        assert not SyncTombstone.objects.exists()

    def test_deleting_the_account_deletes_everything(self, vision, auth_client, user):
        objective(auth_client)
        user.delete()
        assert not Objective.objects.exists()
