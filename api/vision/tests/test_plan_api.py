"""Flow 26: what a quarter of the vision has, objective by objective."""

import uuid

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from accounts.tests.factories import UserFactory
from vision.tests.test_vision_api import achievement, clock, goal_body, new_habit, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1, Q2 = "2027-01-01", "2027-04-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def plan(client, quarter=1, year=2027):
    return ok(client.get(f"{API}/visions/{year}/plan?quarter={quarter}"))


def trip(client, *spans, title="Viajar al mar", **over):
    spans = spans or (("quarter", Q1),)
    return achievement(
        client,
        title=title,
        area="leisure",
        deadline="2027-12-31",
        checkpoints=[{"span": s, "period_start": p, "expected_text": "Listo"} for s, p in spans],
        **over,
    )


def task(client, owner, kind="checkpoints", **over):
    body = {"title": "Reservar", **over}
    return ok(client.post(f"{API}/{kind}/{owner}/tasks", body), 201)["tasks"][-1]["id"]


def test_the_plans_of_a_checkpoint(vision, auth_client, clock):
    row = trip(auth_client)["checkpoints"][0]["id"]
    done = task(auth_client, row)
    task(auth_client, row, due_date="2027-01-12")
    ok(auth_client.patch(f"{API}/tasks/{done}", {"done": True}))
    clock(2027, 1, 13, 4)  # 23:00 of the 12th in Bogota: not late yet
    assert plan(auth_client)["objectives"][0]["checkpoints"][0]["tasks"]["late"] == 0
    clock(2027, 1, 13)
    body = plan(auth_client)
    assert (body["period_start"], body["period_end"]) == (Q1, "2027-03-31")
    entry = body["objectives"][0]
    line = entry["checkpoints"][0]
    assert entry["objective"]["title"] == "Viajar al mar" and entry["savings"] is None
    assert (line["state"], line["goal"], line["routine_lists"]) == ("open", None, 0)
    assert line["tasks"] == {"done": 1, "total": 2, "late": 1}


def test_the_plans_of_the_goal_it_became(vision, auth_client, clock):
    row = trip(auth_client)["checkpoints"][0]["id"]
    habit = ok(new_habit(auth_client, checkpoint=row), 201)["id"]
    task(auth_client, row)
    clock(2026, 12, 28)  # an objective of the quarter is created before it starts
    goal = ok(
        auth_client.post(
            f"{API}/goals", goal_body(row), headers={"Idempotency-Key": uuid.uuid4().hex}
        ),
        201,
    )
    clock(2027, 1, 10)
    lists = [{"habit": habit, "weekday": 1, "name": "Uno", "items": [{"text": "Uno"}]}]
    ok(auth_client.put(f"{API}/goals/{goal['id']}/routine", {"lists": lists}))
    line = plan(auth_client)["objectives"][0]["checkpoints"][0]
    assert (line["goal"]["id"], line["goal"]["status"]) == (goal["id"], "active")
    assert (line["tasks"]["total"], line["routine_lists"]) == (1, 1)


def test_half_years_show_in_both_quarters_and_the_rest_without_a_checkpoint(vision, auth_client):
    trip(auth_client, ("half_year", Q1), ("quarter", Q2))
    spans = {
        q: [c["checkpoint"]["span"] for c in plan(auth_client, q)["objectives"][0]["checkpoints"]]
        for q in (1, 2, 3)
    }
    assert spans[1] == ["half_year"]
    assert sorted(spans[2]) == ["half_year", "quarter"]
    assert spans[3] == []


def test_the_months_of_a_quarter_come_last(vision, auth_client):
    trip(
        auth_client,
        ("month", "2027-05-01"),
        ("month", Q2),
        ("quarter", Q2),
        ("half_year", Q1),
        ("month", "2027-07-01"),
    )
    found = plan(auth_client, 2)["objectives"][0]["checkpoints"]
    assert [(c["checkpoint"]["span"], c["checkpoint"]["period_start"]) for c in found] == [
        ("half_year", Q1),
        ("quarter", Q2),
        ("month", Q2),
        ("month", "2027-05-01"),
    ]


def saving(client, **over):
    target = ok(
        client.post(
            f"{API}/visions/2027/objectives",
            {
                "area": "leisure",
                "type": "material",
                "title": "Comprar la guitarra",
                "why": "Tocar",
                "deadline": "2027-12-31",
                "target": 2_400_000,
            },
            headers={"Idempotency-Key": uuid.uuid4().hex},
        ),
        201,
    )["id"]
    for deadline in ("2027-12-31", "2027-06-30"):
        ok(
            client.post(
                f"{API}/objectives/{target}/savings-plans",
                {
                    "name": "Fondo",
                    "total": 1_200_000,
                    "deadline": deadline,
                    "frequency": "monthly",
                    "day": 15,
                },
                headers={"Idempotency-Key": uuid.uuid4().hex},
            ),
            201,
        )
    return target


def test_savings_add_up_and_show_what_needs_a_look(vision, auth_client, clock):
    saving(auth_client)
    found = plan(auth_client)["objectives"][0]["savings"]
    assert found == {"plans": 2, "pending": 300_000, "balance": 0, "state": "on_time"}
    assert plan(auth_client, 3)["objectives"][0]["savings"]["plans"] == 1
    clock(2027, 2, 1)
    found = plan(auth_client)["objectives"][0]["savings"]
    assert (found["state"], found["balance"]) == ("behind", -300_000)


def test_queries_do_not_grow_with_the_objectives(vision, auth_client):
    def count():
        with CaptureQueriesContext(
            connection,
        ) as captured:
            plan(auth_client)
        return len(captured)

    task(auth_client, trip(auth_client)["checkpoints"][0]["id"])
    saving(auth_client)
    before = count()
    for name in ("Uno mas", "Otro mas"):
        task(auth_client, trip(auth_client, title=name)["checkpoints"][0]["id"])
    saving(auth_client)
    assert count() == before


def test_refusals(vision, auth_client, api_client):
    assert auth_client.get(f"{API}/visions/2028/plan?quarter=1").status_code == 404
    for query in ("", "?quarter=0", "?quarter=5", "?quarter=x"):
        assert auth_client.get(f"{API}/visions/2027/plan{query}").status_code == 400
    trip(auth_client)
    api_client.force_login(UserFactory())
    assert api_client.get(f"{API}/visions/2027/plan?quarter=1").status_code == 404
