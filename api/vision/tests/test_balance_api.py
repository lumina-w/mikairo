"""Flow 28, second delivery: the projection, the balance of a year and carrying objectives."""

from datetime import date

import pytest

from accounts.tests.factories import UserFactory
from vision.models import Objective, Vision, VisionImage
from vision.tests.test_overview_api import counted, move, ok, record
from vision.tests.test_vision_api import API, KEYS, achievement, clock, objective, vision

pytestmark = pytest.mark.django_db
__all__ = ["clock", "vision"]  # fixtures of flow 21


def projection(client, item):
    return ok(client.get(f"{API}/objectives/{item}/progress"))["projection"]


def balance(client, year=2027):
    return ok(client.get(f"{API}/visions/{year}/balance"))


def write(client, text, year=2027):
    return client.put(f"{API}/visions/{year}/balance", {"learned": text})


def carry(client, item, **data):
    return client.post(
        f"{API}/objectives/{item}/carry",
        {"deadline": "2028-06-30", **data},
        headers={"Idempotency-Key": f"carry-{next(KEYS):06d}"},
    )


class TestProjection:
    def started(self, client, **over):
        """From 0 to 100, in progress since 10 January."""
        return counted(client, **over)

    def test_the_day_of_the_target(self, vision, auth_client, clock):
        item = self.started(auth_client)
        clock(2027, 2, 9)  # 30 days later
        record(auth_client, item, "2027-01-20", 5)
        record(auth_client, item, "2027-02-09", 20)
        # 80 more at 20 every 30 days: 120 days.
        assert projection(auth_client, item) == {"date": "2027-06-09", "value": None}

    def test_the_value_on_the_deadline_when_it_comes_too_late(self, vision, auth_client, clock):
        item = self.started(auth_client)
        clock(2027, 2, 9)
        record(auth_client, item, "2027-01-20", 1)
        record(auth_client, item, "2027-02-09", 3)
        # 325 days left at 0.1 a day.
        assert projection(auth_client, item) == {"date": None, "value": 36}

    def test_downwards(self, vision, auth_client, clock):
        item = self.started(auth_client, direction="down", start_value=100, minimum=60, target=50)
        clock(2027, 2, 9)
        record(auth_client, item, "2027-01-20", 95)
        record(auth_client, item, "2027-02-09", 90)
        assert projection(auth_client, item) == {"date": "2027-06-09", "value": None}

    @pytest.mark.parametrize(
        ("day", "values"),
        [
            ((2027, 2, 6), [5, 20]),  # 27 days
            ((2027, 2, 9), [20]),  # one value
            ((2027, 2, 9), [5, 0]),  # without change
            ((2027, 2, 9), [5, 100]),  # already there
        ],
    )
    def test_no_estimate(self, vision, auth_client, clock, day, values):
        item = self.started(auth_client)
        clock(*day)
        for index, value in enumerate(values):
            record(auth_client, item, f"2027-01-{20 + index}", value)
        assert projection(auth_client, item) is None

    def test_no_estimate_going_the_other_way(self, vision, auth_client, clock):
        item = self.started(auth_client, start_value=10)
        clock(2027, 2, 9)
        record(auth_client, item, "2027-01-20", 8)
        record(auth_client, item, "2027-02-09", 5)
        assert projection(auth_client, item) is None

    def test_an_achievement_or_one_to_start_has_none(self, vision, auth_client, clock):
        dream = achievement(auth_client, title="Viajar al mar", deadline="2027-12-31")["id"]
        waiting = counted(auth_client, start=False)
        clock(2027, 3, 1)
        assert projection(auth_client, dream) is None
        assert projection(auth_client, waiting) is None


class TestBalance:
    def test_what_the_year_leaves(self, vision, auth_client, clock):
        open_one = counted(auth_client, title="Correr una carrera")
        done = achievement(auth_client, title="Viajar al mar", deadline="2027-12-31")["id"]
        left = achievement(auth_client, title="Aprender alemán", deadline="2027-12-31")["id"]
        ok(auth_client.post(f"{API}/objectives/{done}/achieve", {}))
        ok(auth_client.post(f"{API}/objectives/{left}/drop", {"note": "Otro año"}))
        clock(2027, 12, 1)
        found = balance(auth_client)
        assert [line["id"] for line in found["achieved"]] == [done]
        assert found["achieved"][0]["achieved_on"] == "2027-01-10"
        assert [(line["id"], line["drop_note"]) for line in found["dropped"]] == [
            (left, "Otro año")
        ]
        assert [line["id"] for line in found["open"]] == [open_one]
        assert (found["editable"], found["final"], found["learned"]) == (True, False, None)
        assert (found["opens_on"], found["closes_on"]) == ("2027-12-01", "2028-03-31")
        assert len(found["areas"]) == 8

    @pytest.mark.parametrize(
        ("day", "status"),
        [
            ((2027, 11, 30), 409),
            ((2027, 12, 1), 200),
            ((2028, 3, 31), 200),
            ((2028, 4, 1), 409),
        ],
    )
    def test_when_it_can_be_written(self, vision, auth_client, clock, day, status):
        clock(*day)
        response = write(auth_client, "  Empezar por poco  ")
        assert response.status_code == status, response.json()
        if status == 200:
            assert response.json()["learned"] == "Empezar por poco"
        else:
            assert response.json()["code"] == "balance_closed"
            assert response.json()["opens_on"] == "2027-12-01"

    def test_it_is_read_afterwards_and_cleared_with_nothing(self, vision, auth_client, clock):
        clock(2027, 12, 5)
        ok(write(auth_client, "Empezar por poco"))
        ok(write(auth_client, ""))
        assert balance(auth_client)["learned"] is None
        ok(write(auth_client, "Empezar por poco"))
        clock(2028, 5, 1)
        found = balance(auth_client)
        assert (found["learned"], found["editable"], found["final"]) == (
            "Empezar por poco",
            False,
            True,
        )

    def test_a_text_too_long(self, vision, auth_client, clock):
        clock(2027, 12, 5)
        assert write(auth_client, "a" * 1001).status_code == 400


class TestCarry:
    def test_it_copies_the_definition_and_starts_from_today(self, vision, auth_client, clock):
        item = objective(
            auth_client,
            deadline="2027-12-31",
            start_value=0,
            minimum=50,
            target=100,
            why="Quiero lograrlo",
            verification="El registro",
            priority="high",
            checkpoints=[],
        )["id"]
        move(auth_client, item, "active")
        row = Objective.objects.get(id=item)
        VisionImage.objects.create(
            user=row.user, vision=row.vision, objective=row, content=b"image"
        )
        clock(2027, 12, 10)
        record(auth_client, item, "2027-12-10", 30)
        new = ok(carry(auth_client, item, target=120), 201)
        assert (new["year"], new["status"], new["started_on"]) == (2028, "planned", None)
        assert (new["first_day"], new["deadline"]) == ("2028-01-01", "2028-06-30")
        assert (new["start_value"], new["minimum"], new["target"]) == (30, 50, 120)
        assert (new["why"], new["verification"], new["priority"]) == (
            "Quiero lograrlo",
            "El registro",
            "high",
        )
        # An image saved before its texts were mandatory is carried as it is.
        assert [(i["title"], i["description"]) for i in new["images"]] == [(None, None)]
        assert new["checkpoints"] == []
        # The next vision did not exist: it has no phrase or cover.
        created = Vision.objects.get(user=row.user, year=2028)
        assert created.phrase is None
        # The original keeps its status and says where it went.
        went = {"objective": new["id"], "year": 2028}
        old = ok(auth_client.get(f"{API}/objectives/{item}"))
        assert old["status"] == "active"
        assert ok(auth_client.get(f"{API}/objectives/{item}/progress"))["carried_to"] == went
        assert balance(auth_client)["open"][0]["carried_to"] == went

    def test_a_minimum_already_passed_becomes_the_target(self, vision, auth_client, clock):
        item = counted(auth_client)
        clock(2027, 12, 10)
        record(auth_client, item, "2027-12-10", 60)
        new = ok(carry(auth_client, item, target=100), 201)
        assert (new["start_value"], new["minimum"]) == (60, 100)

    def test_the_target_is_required_and_beyond_today(self, vision, auth_client, clock):
        item = counted(auth_client)
        clock(2027, 12, 10)
        record(auth_client, item, "2027-12-10", 60)
        for data in ({}, {"target": 60}, {"target": 100, "deadline": "2027-12-31"}):
            response = carry(auth_client, item, **data)
            assert (response.status_code, response.json()["code"]) == (400, "validation_error")
        assert not Vision.objects.filter(year=2028).exists()

    def test_an_achievement_takes_no_target(self, vision, auth_client, clock):
        item = achievement(auth_client, title="Viajar al mar", deadline="2027-12-31")["id"]
        clock(2027, 12, 10)
        assert carry(auth_client, item, target=5).status_code == 400
        assert ok(carry(auth_client, item), 201)["target"] is None

    def test_once(self, vision, auth_client, clock):
        item = counted(auth_client)
        clock(2027, 12, 10)
        new = ok(carry(auth_client, item, target=100), 201)
        response = carry(auth_client, item, target=100)
        assert (response.status_code, response.json()["code"]) == (
            409,
            "objective_already_carried",
        )
        # Deleting the new one lets the user carry it again.
        assert auth_client.delete(f"{API}/objectives/{new['id']}").status_code == 204
        ok(carry(auth_client, item, target=100), 201)

    def test_only_open_and_in_its_dates(self, vision, auth_client, clock):
        item = counted(auth_client)
        response = carry(auth_client, item, target=100)
        assert (response.status_code, response.json()["code"]) == (409, "balance_closed")
        clock(2027, 12, 10)
        ok(auth_client.post(f"{API}/objectives/{item}/drop", {}))
        response = carry(auth_client, item, target=100)
        assert (response.status_code, response.json()["code"]) == (422, "objective_not_active")

    def test_a_full_area(self, vision, auth_client, clock):
        item = counted(auth_client)
        clock(2027, 12, 10)
        row = Objective.objects.get(id=item)
        following = Vision.objects.create(user=row.user, year=2028)
        for index in range(5):
            Objective.objects.create(
                user=row.user,
                vision=following,
                area=row.area,
                type="achievement",
                title=f"Otro {'x' * index}",
                why="Porque sí",
                first_day=date(2028, 1, 1),
                deadline=date(2028, 12, 31),
            )
        response = carry(auth_client, item, target=100)
        assert (response.status_code, response.json()["code"]) == (422, "objective_limit_reached")


class TestAccess:
    def test_anonymous(self, api_client):
        item = "7d1e2f3a-4b5c-4d6e-8f70-819203a4b5c6"
        assert api_client.get(f"{API}/visions/2027/balance").status_code in (401, 403)
        assert write(api_client, "Hola").status_code in (401, 403)
        assert carry(api_client, item, target=1).status_code in (401, 403)

    def test_another_user(self, vision, auth_client, api_client, clock):
        item = counted(auth_client)
        clock(2027, 12, 10)
        api_client.force_login(UserFactory())
        assert api_client.get(f"{API}/visions/2027/balance").status_code == 404
        assert write(api_client, "Hola").status_code == 404
        assert carry(api_client, item, target=100).status_code == 404
