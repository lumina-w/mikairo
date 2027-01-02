"""Flow 28: the year at a glance, and the pace every view shares."""

from datetime import date

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from accounts.tests.factories import UserFactory
from tracking.services.evaluation import evaluate_user
from vision.models import Objective
from vision.tests.test_vision_api import achievement, clock, objective, vision

pytestmark = pytest.mark.django_db
API = "/api/v1"
Q1, Q2 = "2027-01-01", "2027-04-01"
__all__ = ["clock", "vision"]  # fixtures of flow 21


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def overview(client, year=2027):
    return ok(client.get(f"{API}/visions/{year}/overview"))


def counted(client, start=True, **over):
    """From 0 to 100 by 31 December, in progress unless told otherwise."""
    data = {
        "deadline": "2027-12-31",
        "start_value": 0,
        "minimum": 50,
        "target": 100,
        "checkpoints": [],
        **over,
    }
    item = objective(client, **data)["id"]
    if start:
        move(client, item, "active")
    return item


def move(client, item, status):
    ok(client.post(f"{API}/objectives/{item}/move", {"status": status, "before": None}))


def record(client, item, day, value):
    ok(
        client.post(f"{API}/objectives/{item}/readings", {"local_date": day, "value": value}),
        201,
    )


def read(client, item):
    return ok(client.get(f"{API}/objectives/{item}"))


def reasons(client):
    return [(line["title"], line["reason"]) for line in overview(client)["attention"]]


class TestStart:
    def test_the_pace_counts_from_the_day_it_started(self, vision, auth_client, clock):
        item = counted(auth_client, start=False)
        assert read(auth_client, item)["started_on"] is None
        clock(2027, 7, 1)
        move(auth_client, item, "active")
        found = read(auth_client, item)
        assert (found["started_on"], found["expected_pct"], found["pace"]) == (
            "2027-07-01",
            0,
            "on_pace",
        )
        clock(2027, 8, 1)
        found = read(auth_client, item)
        assert (found["expected_pct"], found["pace"]) == (16.85, "behind")  # 31 of 184 days

    def test_going_back_clears_it_and_dropping_keeps_it(self, vision, auth_client, clock):
        item = counted(auth_client)
        clock(2027, 2, 1)
        ok(auth_client.post(f"{API}/objectives/{item}/drop", {}))
        ok(auth_client.post(f"{API}/objectives/{item}/reopen", {}))
        assert read(auth_client, item)["started_on"] == "2027-01-10"
        move(auth_client, item, "planned")
        assert read(auth_client, item)["started_on"] is None
        move(auth_client, item, "active")
        assert read(auth_client, item)["started_on"] == "2027-02-01"


class TestPace:
    @pytest.mark.parametrize(("value", "pace"), [(40, "on_pace"), (39, "behind")])
    def test_more_than_ten_points_is_behind(self, vision, auth_client, clock, value, pace):
        item = counted(auth_client)
        Objective.objects.filter(id=item).update(
            started_on=date(2027, 1, 1), deadline=date(2027, 4, 10)
        )
        clock(2027, 2, 20)  # 50 of its 100 days are gone
        record(auth_client, item, "2027-02-20", value)
        found = read(auth_client, item)
        assert (found["expected_pct"], found["pace"]) == (50, pace)

    def test_an_achievement_has_a_pace_only_with_tasks(self, vision, auth_client, clock):
        row = achievement(
            auth_client,
            title="Viajar al mar",
            deadline="2027-12-31",
            checkpoints=[{"span": "quarter", "period_start": Q2, "expected_text": "Reserva"}],
        )
        move(auth_client, row["id"], "active")
        clock(2027, 3, 1)
        found = read(auth_client, row["id"])
        assert (found["expected_pct"], found["pace"]) == (0, None)
        checkpoint = row["checkpoints"][0]["id"]
        clock(2027, 3, 29)  # its window opens
        ok(auth_client.post(f"{API}/checkpoints/{checkpoint}/tasks", {"title": "Reservar"}), 201)
        assert read(auth_client, row["id"])["pace"] == "behind"


class TestYear:
    def test_an_empty_year(self, vision, auth_client):
        found = overview(auth_client)
        assert (found["progress_pct"], found["expected_pct"]) == (0, 0)
        assert found["counts"] == {"on_pace": 0, "behind": 0, "planned": 0, "achieved": 0}
        assert (found["attention"], found["upcoming"]) == ([], [])
        assert len(found["areas"]) == 8
        assert {(a["progress_pct"], a["pace"]) for a in found["areas"]} == {(None, None)}

    def test_only_what_started_counts(self, vision, auth_client):
        half = counted(auth_client)
        record(auth_client, half, "2027-01-10", 50)
        counted(auth_client, start=False)
        done = counted(auth_client, area="money")
        record(auth_client, done, "2027-01-10", 100)
        dropped = counted(auth_client)
        ok(auth_client.post(f"{API}/objectives/{dropped}/drop", {}))
        found = overview(auth_client)
        assert found["counts"] == {"on_pace": 1, "behind": 0, "planned": 1, "achieved": 1}
        assert (found["progress_pct"], found["expected_pct"]) == (75, 50)
        assert ok(auth_client.get(f"{API}/visions/2027"))["progress_pct"] == 75
        areas = {a["area"]: a for a in found["areas"]}
        assert areas["work"] == {
            "area": "work",
            "active": 1,
            "planned": 1,
            "achieved": 0,
            "progress_pct": 50,
            "expected_pct": 0,
            "pace": "on_pace",
        }
        assert (areas["money"]["achieved"], areas["money"]["progress_pct"]) == (1, 100)


class TestAttention:
    def test_the_reasons_and_their_order(self, vision, auth_client, user, clock):
        counted(auth_client, title="Atrasado")
        quiet = counted(auth_client, title="Quieto")
        clock(2027, 2, 10)
        record(auth_client, quiet, "2027-02-10", 99)
        clock(2027, 1, 10)
        missed = counted(
            auth_client,
            title="Etapa perdida",
            area="money",
            checkpoints=[{"span": "quarter", "period_start": Q1, "expected_value": 50}],
        )
        counted(auth_client, title="Vencido", area="money", deadline="2027-03-31")
        counted(auth_client, title="Por empezar", start=False)
        clock(2027, 4, 5)
        evaluate_user(user)
        found = overview(auth_client)["attention"]
        assert [(line["title"], line["reason"], line["since"]) for line in found] == [
            ("Vencido", "deadline_passed", "2027-03-31"),
            ("Etapa perdida", "checkpoint_missed", "2027-03-31"),
            ("Atrasado", "behind", None),
            ("Quieto", "quiet", "2027-02-10"),
        ]
        assert [line["quarter"] for line in found] == [None, 1, None, None]
        # Deciding in the review leaves only what still applies.
        ok(auth_client.put(f"{API}/objectives/{missed}/reviews/1", {"decision": "keep"}))
        assert ("Etapa perdida", "behind") in reasons(auth_client)

    def test_the_priority_goes_first_and_then_the_gap(self, vision, auth_client, clock):
        near = counted(auth_client, title="Cerca")
        counted(auth_client, title="Lejos")
        counted(auth_client, title="Importante", priority="high")
        record(auth_client, near, "2027-01-10", 5)
        clock(2027, 3, 1)
        assert [title for title, _reason in reasons(auth_client)] == [
            "Importante",
            "Lejos",
            "Cerca",
        ]

    def test_four_weeks_in_the_timezone_of_the_user(self, vision, auth_client, clock):
        item = counted(auth_client)
        record(auth_client, item, "2027-01-10", 99)
        clock(2027, 2, 7, 4)  # 23:00 of the 6th in Bogota: 27 days
        assert reasons(auth_client) == []
        clock(2027, 2, 7)
        assert [reason for _title, reason in reasons(auth_client)] == ["quiet"]
        record(auth_client, item, "2027-02-07", 100)
        assert reasons(auth_client) == []

    def test_a_done_task_is_a_record(self, vision, auth_client, clock):
        row = achievement(
            auth_client,
            deadline="2027-12-31",
            checkpoints=[{"span": "quarter", "period_start": Q1, "expected_text": "Reserva"}],
        )
        move(auth_client, row["id"], "active")
        url = f"{API}/checkpoints/{row['checkpoints'][0]['id']}/tasks"
        task = ok(auth_client.post(url, {"title": "Reservar"}), 201)["tasks"][0]["id"]
        clock(2027, 2, 1)
        ok(auth_client.patch(f"{API}/tasks/{task}", {"done": True}))
        clock(2027, 2, 20)
        assert reasons(auth_client) == []
        clock(2027, 3, 1)
        assert [reason for _title, reason in reasons(auth_client)] == ["quiet"]

    def test_another_year_has_nothing_to_decide(self, vision, auth_client, clock):
        counted(auth_client)
        clock(2028, 1, 5)
        found = overview(auth_client)
        assert (found["attention"], found["upcoming"]) == ([], [])


class TestUpcoming:
    def test_three_dates_and_one_line_a_day(self, vision, auth_client):
        spans = [
            {"span": "quarter", "period_start": Q1, "expected_value": 25},
            {"span": "quarter", "period_start": Q2, "expected_value": 50},
        ]
        counted(auth_client, title="Uno", checkpoints=spans)
        counted(auth_client, title="Dos", checkpoints=spans[:1], deadline="2027-03-31")
        assert overview(auth_client)["upcoming"] == [
            {
                "date": "2027-03-29",
                "events": [
                    {
                        "kind": "quarter_opens",
                        "count": 1,
                        "quarter": 2,
                        "month": None,
                        "title": "Uno",
                    }
                ],
            },
            {
                "date": "2027-03-31",
                "events": [
                    {
                        "kind": "checkpoints_close",
                        "count": 2,
                        "quarter": 1,
                        "month": None,
                        "title": None,
                    },
                    {
                        "kind": "deadline",
                        "count": 1,
                        "quarter": None,
                        "month": None,
                        "title": "Dos",
                    },
                ],
            },
            {
                "date": "2027-06-30",
                "events": [
                    {
                        "kind": "checkpoints_close",
                        "count": 1,
                        "quarter": 2,
                        "month": None,
                        "title": "Uno",
                    }
                ],
            },
        ]

    def test_a_month_closes_with_its_name_and_never_opens(self, vision, auth_client):
        months = [
            {"span": "month", "period_start": f"2027-0{m}-01", "expected_value": 10 * m}
            for m in (1, 2, 3)
        ]
        quarter = {"span": "quarter", "period_start": Q1, "expected_value": 30}
        counted(auth_client, title="Uno", checkpoints=[quarter, *months])
        found = [
            (day["date"], [(e["kind"], e["month"]) for e in day["events"]])
            for day in overview(auth_client)["upcoming"]
        ]
        assert found == [
            ("2027-01-31", [("checkpoints_close", 1)]),
            ("2027-02-28", [("checkpoints_close", 2)]),
            ("2027-03-31", [("checkpoints_close", None), ("checkpoints_close", 3)]),
        ]


class TestMissing:
    """R33: every quarter and month that has not ended needs a checkpoint of any objective."""

    def test_what_has_none_and_has_not_ended(self, vision, auth_client, clock):
        def missing():
            return [(m["span"], m["period_start"]) for m in overview(auth_client)["missing"]]

        assert len(missing()) == 16
        counted(
            auth_client,
            checkpoints=[
                {"span": "quarter", "period_start": "2027-10-01", "expected_value": 90},
                {"span": "month", "period_start": "2027-11-01", "expected_value": 80},
            ],
        )
        dropped = counted(
            auth_client,
            area="money",
            checkpoints=[{"span": "month", "period_start": "2027-12-01", "expected_value": 90}],
        )
        ok(auth_client.post(f"{API}/objectives/{dropped}/drop", {}))
        clock(2027, 9, 30)
        assert missing() == [
            ("quarter", "2027-07-01"),
            ("month", "2027-09-01"),
            ("month", "2027-10-01"),
            ("month", "2027-12-01"),
        ]


def test_queries_do_not_grow_with_the_objectives(vision, auth_client):
    def count():
        with CaptureQueriesContext(connection) as captured:
            overview(auth_client)
        return len(captured)

    counted(auth_client)
    before = count()
    for area in ("money", "leisure", "home"):
        counted(auth_client, area=area)
        row = achievement(auth_client, title=f"Viajar {area}", area=area, deadline="2027-12-31")
        move(auth_client, row["id"], "active")
    assert count() == before


def test_only_its_owner(vision, auth_client, api_client):
    assert auth_client.get(f"{API}/visions/2026/overview").status_code == 404
    api_client.force_login(UserFactory())
    assert api_client.get(f"{API}/visions/2027/overview").status_code == 404
    api_client.logout()
    assert api_client.get(f"{API}/visions/2027/overview").status_code in (401, 403)
