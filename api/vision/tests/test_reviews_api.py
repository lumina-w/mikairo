"""Flow 25: the quarterly review of the vision (R38)."""

import uuid

import pytest

from accounts.tests.factories import UserFactory
from gamification.models import CoinTransaction
from notifications.models import Notification
from plans.models import Task
from tracking.services.evaluation import evaluate_user
from vision.models import Checkpoint, Objective, ObjectiveReview
from vision.services.export import export_reviews
from vision.tests.test_vision_api import achievement, clock, code, goal_body, objective, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1, Q2, Q3, Q4 = "2027-01-01", "2027-04-01", "2027-07-01", "2027-10-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def field(response):
    assert response.status_code == 400, response.json()
    return {name: items[0]["code"] for name, items in response.json()["errors"].items()}


def guitar(client, **over):
    """2,400,000 COP by the end of the year, 600,000 more each quarter."""
    return objective(
        client,
        **{
            "type": "material",
            "title": "Comprar la guitarra",
            "area": "leisure",
            "deadline": "2027-12-31",
            "unit": "money",
            "start_value": 0,
            "minimum": 2_400_000,
            "target": 2_400_000,
            "checkpoints": [
                {"span": "quarter", "period_start": p, "expected_value": 600_000 * n}
                for n, p in enumerate((Q1, Q2, Q3, Q4), 1)
            ],
            **over,
        },
    )["id"]


def trip(client, *starts):
    return achievement(
        client,
        title="Viajar al mar",
        area="leisure",
        deadline="2027-12-31",
        checkpoints=[
            {"span": "quarter", "period_start": p, "expected_text": f"Paso {i}"}
            for i, p in enumerate(starts, 1)
        ],
    )["id"]


def reading(client, target, value, day="2027-01-10"):
    body = {"local_date": day, "value": value}
    ok(client.post(f"{API}/objectives/{target}/readings", body), 201)


def read(client, quarter=1, year=2027):
    return client.get(f"{API}/visions/{year}/reviews/{quarter}")


def decide(client, target, quarter=1, **body):
    return client.put(f"{API}/objectives/{target}/reviews/{quarter}", body)


def current(client):
    return ok(client.get(f"{API}/vision-reviews/current"))["review"]


def expected(target):
    rows = Checkpoint.objects.filter(objective=target, deleted_at=None).order_by("period_start")
    return [c.expected_value for c in rows]


class TestWindow:
    def test_opens_the_day_after_the_quarter_where_the_user_lives(self, vision, auth_client, clock):
        guitar(auth_client)
        clock(2027, 4, 1, 4)  # 23:00 of 31 March in Bogota
        response = read(auth_client)
        assert (response.status_code, code(response)) == (422, "review_not_open")
        assert response.json()["opens_on"] == Q2
        clock(2027, 4, 1, 6)
        body = ok(read(auth_client))
        assert (body["editable"], body["closes_on"]) == (True, "2027-06-30")
        # The checkpoints are closed even if the hourly job has not run.
        assert body["objectives"][0]["checkpoints"][0]["result"] == "missed"

    def test_only_read_after_the_next_quarter(self, vision, auth_client, clock):
        target = guitar(auth_client)
        clock(2027, 7, 1)
        assert not ok(read(auth_client))["editable"]
        response = decide(auth_client, target, decision="keep")
        assert (response.status_code, code(response)) == (409, "review_closed")

    def test_current_counts_what_is_decided(self, vision, auth_client, clock):
        assert current(auth_client) is None
        target = guitar(auth_client)
        trip(auth_client, Q1)
        clock(2027, 4, 2)
        found = current(auth_client)
        assert (found["year"], found["quarter"], found["decided"], found["total"]) == (
            2027,
            1,
            0,
            2,
        )
        ok(decide(auth_client, target, decision="keep"))
        assert current(auth_client)["decided"] == 1

    def test_the_last_quarter_is_reviewed_the_next_year(self, vision, auth_client, clock):
        target = guitar(auth_client)
        url = f"{API}/objectives/{target}"
        ok(
            auth_client.post(f"{url}/readings", {"local_date": "2027-01-10", "value": 2_400_000}),
            201,
        )
        ok(auth_client.post(f"{url}/reopen"))
        clock(2028, 1, 2)
        assert (current(auth_client)["year"], current(auth_client)["quarter"]) == (2027, 4)
        item = ok(read(auth_client, 4))["objectives"][0]
        assert item["later"] == []
        assert field(decide(auth_client, target, 4, decision="adjust", missing="spread")) == {
            "missing": "not_available"
        }
        ok(decide(auth_client, target, 4, decision="achieve"))
        assert Objective.objects.get(id=target).status == "achieved"

    def test_an_objective_of_later_is_not_in_it(self, vision, auth_client, clock):
        guitar(auth_client)
        clock(2027, 4, 2)
        late = guitar(auth_client, title="Otra guitarra", checkpoints=[])
        assert len(ok(read(auth_client))["objectives"]) == 1
        assert decide(auth_client, late, decision="keep").status_code == 422

    @pytest.mark.parametrize("quarter", [0, 5, "x"])
    def test_no_such_quarter(self, vision, auth_client, quarter):
        assert read(auth_client, quarter).status_code == 404


class TestMissing:
    def test_it_is_said_and_never_added_twice(self, vision, auth_client, clock):
        target = guitar(auth_client)
        reading(auth_client, target, 400_000)
        clock(2027, 4, 2)
        body = ok(read(auth_client))
        item = body["objectives"][0]
        assert (body["reached"], body["missed"]) == (0, 1)
        assert item["checkpoints"][0]["missing"] == 200_000
        assert [row["spread_value"] for row in item["later"]] == [1_067_000, 1_733_000, 2_400_000]
        ok(decide(auth_client, target, decision="adjust", missing="catch_up"))
        assert expected(target) == [600_000, 1_200_000, 1_800_000, 2_400_000]

    def test_spread(self, vision, auth_client, clock):
        target = guitar(auth_client)
        reading(auth_client, target, 400_000)
        clock(2027, 4, 2)
        ok(decide(auth_client, target, decision="adjust", missing="spread"))
        assert expected(target) == [600_000, 1_067_000, 1_733_000, 2_400_000]
        first = Checkpoint.objects.filter(objective=target).order_by("period_start")[0]
        assert (first.result, first.final_value) == ("missed", 400_000)

    def test_spread_going_down_with_a_half_year(self, vision, auth_client, clock):
        target = objective(
            auth_client,
            area="health",
            type="physical",
            title="Bajar de peso",
            deadline="2027-12-31",
            unit="grams",
            direction="down",
            start_value=80_000,
            minimum=71_000,
            target=70_000,
            checkpoints=[
                {"span": "quarter", "period_start": Q1, "expected_value": 77_000},
                {"span": "quarter", "period_start": Q2, "expected_value": 75_000},
                {"span": "half_year", "period_start": Q3, "expected_value": 70_000},
            ],
        )["id"]
        reading(auth_client, target, 79_000)
        clock(2027, 4, 2)
        body = ok(decide(auth_client, target, decision="adjust", missing="spread"))
        assert body["objectives"][0]["checkpoints"][0]["missing"] == 2_000
        assert expected(target) == [77_000, 76_000, 70_000]

    def test_months_are_not_in_it_and_the_later_ones_are_spread(self, vision, auth_client, clock):
        months = [("2027-03-01", 300_000), ("2027-04-01", 900_000), ("2027-05-01", 1_000_000)]
        target = guitar(
            auth_client,
            checkpoints=[
                {"span": "quarter", "period_start": Q1, "expected_value": 600_000},
                {"span": "quarter", "period_start": "2027-10-01", "expected_value": 2_400_000},
                *(
                    {"span": "month", "period_start": start, "expected_value": value}
                    for start, value in months
                ),
            ],
        )
        reading(auth_client, target, 600_000)
        march = Checkpoint.objects.get(objective=target, span="month", period_start="2027-03-01")
        Task.objects.create(user=march.user, checkpoint=march, title="Reservar")
        clock(2027, 4, 2)
        [item] = ok(read(auth_client))["objectives"]
        assert [c["checkpoint"]["span"] for c in item["checkpoints"]] == ["quarter"]
        assert [t["title"] for t in item["pending_tasks"]] == ["Reservar"]
        ok(decide(auth_client, target, decision="adjust", missing="spread"))
        later = {
            str(c.period_start): c.expected_value
            for c in Checkpoint.objects.filter(objective=target, period_start__gte=Q2)
        }
        assert later == {  # 200,000 a month, from April to December
            "2027-04-01": 800_000,
            "2027-05-01": 1_000_000,
            "2027-10-01": 2_400_000,
        }

    def test_spread_stops_at_the_deadline(self, vision, auth_client, clock):
        target = guitar(
            auth_client,
            deadline="2027-09-15",
            checkpoints=[
                {"span": "quarter", "period_start": p, "expected_value": v}
                for p, v in ((Q1, 800_000), (Q2, 1_600_000), (Q3, 2_400_000))
            ],
        )
        clock(2027, 4, 2)
        ok(decide(auth_client, target, decision="adjust", missing="spread"))
        assert expected(target) == [800_000, 1_200_000, 2_400_000]

    def test_with_savings_it_follows_the_plans(self, vision, auth_client, clock):
        target = guitar(auth_client)
        ok(
            auth_client.post(
                f"{API}/objectives/{target}/savings-plans",
                {"name": "Guitarra", "total": 2_400_000, "frequency": "monthly", "day": 1},
                headers={"Idempotency-Key": uuid.uuid4().hex},
            ),
            201,
        )
        clock(2027, 4, 2)
        item = ok(read(auth_client))["objectives"][0]
        assert item["savings"]["state"] == "behind"
        # 2,400,000 in the nine months left: 267,000 a month.
        assert [row["spread_value"] for row in item["later"]] == [801_000, 1_602_000, 2_400_000]

    def test_choices_that_do_not_fit(self, vision, auth_client, clock):
        money, sea = guitar(auth_client), trip(auth_client, Q1)
        clock(2027, 4, 2)
        no = {"missing": "not_available"}
        assert field(decide(auth_client, sea, decision="adjust", missing="spread")) == no
        assert field(decide(auth_client, sea, decision="adjust", missing="catch_up")) == no
        assert field(decide(auth_client, money, decision="adjust", missing="copy_text")) == no
        assert field(decide(auth_client, money, decision="keep", missing="spread")) == {
            "missing": "not_allowed"
        }
        assert not ObjectiveReview.objects.exists()

    def test_the_text_of_an_achievement_moves_on(self, vision, auth_client, clock):
        target = trip(auth_client, Q1, Q2)
        clock(2027, 4, 2)
        copy = {"decision": "adjust", "missing": "copy_text"}
        assert field(decide(auth_client, target, **copy)) == {"target_period_start": "required"}
        for _again in range(2):
            ok(decide(auth_client, target, **copy, target_period_start=Q2))
        ok(decide(auth_client, target, **copy, target_period_start=Q3))
        rows = Checkpoint.objects.filter(objective=target).order_by("period_start")
        assert [c.expected_text for c in rows] == ["Paso 1", "Paso 2. Paso 1", "Paso 1"]
        assert rows[0].result == "missed"


class TestDeciding:
    @pytest.fixture
    def ready(self, vision, auth_client, clock):
        target = guitar(auth_client)
        clock(2027, 4, 2)
        return target

    def test_the_ones_that_missed_come_first(self, vision, auth_client, clock):
        guitar(auth_client, checkpoints=[])
        missed = trip(auth_client, Q1)
        clock(2027, 4, 2)
        items = ok(read(auth_client))["objectives"]
        assert [item["objective"]["id"] == missed for item in items] == [True, False]

    def test_drop_keeps_it_in_the_review_and_can_change(self, ready, auth_client):
        body = ok(decide(auth_client, ready, decision="drop", note=" Ya no "))
        item = body["objectives"][0]
        assert (item["decision"]["decision"], item["decision"]["note"]) == ("drop", "Ya no")
        row = Objective.objects.get(id=ready)
        assert (row.status, row.drop_note) == ("dropped", "Ya no")
        ok(decide(auth_client, ready, decision="keep"))
        assert Objective.objects.get(id=ready).status == "active"
        assert ObjectiveReview.objects.get().decision == "keep"

    def test_closed_outside_the_review(self, ready, auth_client):
        ok(auth_client.post(f"{API}/objectives/{ready}/drop", {}))
        assert code(decide(auth_client, ready, decision="keep")) == "objective_not_active"
        assert current(auth_client) is None

    def test_pending_tasks_of_the_checkpoint_or_its_goal(self, vision, auth_client, clock):
        target = trip(auth_client, Q1, Q2)
        other = guitar(auth_client)
        rows = {
            o: Checkpoint.objects.filter(objective=o).order_by("period_start")[0].id
            for o in (target, other)
        }
        for owner in rows.values():
            ok(auth_client.post(f"{API}/checkpoints/{owner}/tasks", {"title": "Reservar"}), 201)
        key = {"Idempotency-Key": uuid.uuid4().hex}
        clock(2026, 12, 28)
        ok(auth_client.post(f"{API}/goals", goal_body(str(rows[target])), headers=key), 201)
        clock(2027, 4, 2)
        items = ok(read(auth_client))["objectives"]
        assert [[t["title"] for t in item["pending_tasks"]] for item in items] == [
            ["Reservar"],
            ["Reservar"],
        ]
        item = next(i for i in items if i["objective"]["id"] == target)
        ids = [t["id"] for t in item["pending_tasks"]]
        later = item["later"][0]["checkpoint"]["id"]
        ok(auth_client.post(f"{API}/checkpoints/{later}/tasks/move", {"tasks": ids}))
        items = ok(read(auth_client))["objectives"]
        assert next(i for i in items if i["objective"]["id"] == target)["pending_tasks"] == []

    def test_no_coins_and_one_notice(self, ready, auth_client, user, clock):
        coins = CoinTransaction.objects.count()
        for day in (2, 3):
            evaluate_user(user, clock(2027, 4, day))
        notices = Notification.objects.filter(user=user, type="review_open")
        assert [n.payload["period_start"] for n in notices] == [Q1]
        ok(decide(auth_client, ready, decision="adjust", missing="spread"))
        assert CoinTransaction.objects.count() == coins

    def test_no_notice_without_anything_to_review(self, vision, user, clock):
        evaluate_user(user, clock(2027, 4, 2))
        assert not Notification.objects.filter(type="review_open").exists()

    def test_pull_and_export(self, ready, auth_client, user):
        ok(decide(auth_client, ready, decision="keep"))
        changes = ok(auth_client.get(f"{API}/sync/pull"))["changes"]
        [found] = [c["data"] for c in changes if c["entity"] == "objective_review"]
        assert (found["objective"], found["decision"]) == (ready, "keep")
        assert [r["decision"] for r in export_reviews(user)] == ["keep"]

    def test_another_user(self, ready, api_client):
        api_client.force_login(UserFactory())
        assert read(api_client).status_code == 404
        assert decide(api_client, ready, decision="keep").status_code == 404
        assert current(api_client) is None
