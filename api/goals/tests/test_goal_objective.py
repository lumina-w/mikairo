"""A month or a week for an objective of the vision, with or without its quarter (R34)."""

import uuid

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient

from categories.models import LifeCategory
from goals.models import Goal
from vision.models import Checkpoint, Objective
from vision.tests.test_vision_api import (  # noqa: F401
    API,
    clock,
    code,
    goal_body,
    in_area,
    new_habit,
    objective,
    vision,
)

pytestmark = pytest.mark.django_db
JULY = "2027-07-01"
WEEK = "2027-07-12"


@pytest.fixture
def july(vision, clock):  # noqa: F811
    return lambda: clock(2027, 7, 14)


def quarter_of(client, clock, target):  # noqa: F811
    """The checkpoint of the third quarter as its objective, created before it starts."""
    clock(2027, 6, 28)
    response = client.post(f"{API}/goals", goal_body(target["checkpoints"][0]["id"]))
    assert response.status_code == 201, response.json()
    return response.json()


def month(client, **over):
    data = {"horizon": "monthly", "period_start": JULY, **over}
    return client.post(f"{API}/goals", goal_body(None, **data))


def patch(client, goal, **data):
    return client.patch(f"{API}/goals/{goal['id']}", data)


class TestCreate:
    def test_it_takes_the_area_and_the_checkpoint(self, july, auth_client):
        target = objective(auth_client)
        july()
        goal = month(auth_client, objective=target["id"])
        assert goal.status_code == 201, goal.json()
        goal = goal.json()
        assert goal["area"] == "work"
        assert goal["objective"] == {"id": target["id"], "title": target["title"]}
        assert goal["checkpoint"] == target["checkpoints"][0]["id"]
        assert (goal["parent"], goal["parent_title"]) == (None, None)
        assert Objective.objects.get(id=target["id"]).status == "active"

    def test_the_checkpoint_keeps_its_own_plan(self, july, auth_client):
        target = objective(auth_client)
        july()
        checkpoint = target["checkpoints"][0]["id"]
        habit = new_habit(auth_client, checkpoint=checkpoint).json()["id"]
        assert month(auth_client, objective=target["id"]).json()["habits"] == []
        [row] = auth_client.get(f"{API}/visions/2027").json()["objectives"][0]["checkpoints"]
        assert (row["goal"], row["habits"]) == (None, [habit])

    def test_an_objective_without_that_quarter(self, july, auth_client):
        target = objective(auth_client, checkpoints=[])
        july()
        goal = month(auth_client, objective=target["id"]).json()
        assert (goal["objective"]["id"], goal["checkpoint"]) == (target["id"], None)

    def test_a_month_hangs_from_the_quarter_it_became(self, july, auth_client, clock):  # noqa: F811
        target = objective(auth_client)
        quarter = quarter_of(auth_client, clock, target)
        july()
        assert quarter["objective"]["id"] == target["id"]
        goal = month(auth_client, objective=target["id"]).json()
        assert (goal["parent"], goal["parent_title"]) == (quarter["id"], quarter["title"])
        week = goal_body(None, horizon="weekly", period_start=WEEK, parent=goal["id"])
        week = auth_client.post(f"{API}/goals", week).json()
        assert week["objective"]["id"] == target["id"]

    def test_refusals(self, july, clock, auth_client):  # noqa: F811
        target = objective(auth_client)
        clock(2027, 6, 28)  # a quarter is created before it starts
        quarter = month(auth_client, objective=target["id"], horizon="quarterly", area="work")
        assert "objective" in quarter.json()["errors"]
        july()
        wrong_area = month(auth_client, objective=target["id"], area="health")
        assert "area" in wrong_area.json()["errors"]
        assert month(auth_client, objective=str(uuid.uuid4())).status_code == 404
        Objective.objects.filter(id=target["id"]).update(deadline="2027-06-30")
        late = month(auth_client, objective=target["id"])
        assert late.json()["errors"]["objective"][0]["code"] == "outside_period"
        Objective.objects.filter(id=target["id"]).update(status="dropped")
        assert code(month(auth_client, objective=target["id"])) == "objective_not_active"

    def test_another_users_objective_is_not_found(self, july, auth_client, django_user_model):
        target = objective(auth_client)
        july()
        goal = month(auth_client, area="work").json()
        stranger = django_user_model.objects.create_user(email="otra@example.com", password="x")
        Objective.objects.filter(id=target["id"]).update(user=stranger)
        assert month(auth_client, objective=target["id"]).status_code == 404
        assert patch(auth_client, goal, objective=target["id"]).status_code == 404

    def test_requires_a_session(self, july):
        assert month(APIClient(), objective=str(uuid.uuid4())).status_code in (401, 403)


def expects(target, **stage):
    Checkpoint.objects.filter(id=target["checkpoints"][0]["id"]).update(
        **{"expected_value": None, "expected_text": None, **stage}
    )


def quarter_in(client, goal):
    """What the list and the goal itself say of its quarter."""
    [row] = [g for g in client.get(f"{API}/goals").json() if g["id"] == goal["id"]]
    assert row["quarter"] == client.get(f"{API}/goals/{goal['id']}").json()["quarter"]
    return row["quarter"]


class TestQuarter:
    """What each goal is for in its quarter."""

    def test_the_stage_of_its_objective_by_the_date(self, july, auth_client):
        target = objective(auth_client)
        july()
        goal = month(auth_client, objective=target["id"]).json()
        Goal.objects.filter(id=goal["id"]).update(checkpoint=None)
        expects(target, expected_text="Correr un medio maratón")
        assert quarter_in(auth_client, goal) == {
            "period_start": JULY,
            "goal": None,
            "checkpoint": target["checkpoints"][0]["id"],
            "title": "Correr un medio maratón",
            "expected_value": None,
            "unit": target["unit"],
            "currency": target["currency"],
        }
        expects(target, expected_value=5000)
        found = quarter_in(auth_client, goal)
        assert (found["title"], found["expected_value"], found["unit"]) == (None, 5000, "times")

    def test_nothing_expected_of_the_quarter(self, july, auth_client):
        target = objective(auth_client)
        july()
        goal = month(auth_client, objective=target["id"]).json()
        free = month(auth_client, area="work").json()
        expects(target)
        assert quarter_in(auth_client, goal) is None
        assert quarter_in(auth_client, free) is None
        expects(target, expected_text="Otra", span="half_year")
        assert quarter_in(auth_client, goal) is None

    def test_the_quarterly_objective_it_became(self, july, auth_client, clock):  # noqa: F811
        target = objective(auth_client)
        quarter = quarter_of(auth_client, clock, target)
        july()
        assert quarter["quarter"] is None
        goal = month(auth_client, objective=target["id"]).json()
        week = month(auth_client, horizon="weekly", period_start=WEEK, objective=target["id"])
        for row in (goal, week.json()):
            found = quarter_in(auth_client, row)
            assert (found["goal"], found["title"]) == (quarter["id"], quarter["title"])
            assert found["checkpoint"] == target["checkpoints"][0]["id"]

    def test_a_main_objective_of_no_year(self, july, auth_client, clock):  # noqa: F811
        clock(2027, 6, 28)
        main = month(auth_client, horizon="quarterly", area="work").json()
        july()
        goal = month(auth_client, parent=main["id"]).json()
        week = month(auth_client, horizon="weekly", period_start=WEEK, parent=goal["id"]).json()
        for row in (goal, week):
            assert row["objective"] is None
            found = quarter_in(auth_client, row)
            assert (found["goal"], found["checkpoint"]) == (main["id"], None)
        Goal.objects.filter(id=main["id"]).update(deleted_at=timezone.now())
        assert quarter_in(auth_client, goal) is None

    def test_a_main_objective_of_another_user(
        self, july, auth_client, clock, django_user_model  # noqa: F811
    ):
        clock(2027, 6, 28)
        main = month(auth_client, horizon="quarterly", area="work").json()
        stranger = django_user_model.objects.create_user(email="otra@example.com", password="x")
        Goal.objects.filter(id=main["id"]).update(user=stranger)
        july()
        assert month(auth_client, parent=main["id"]).status_code == 404

    def test_more_goals_take_no_more_queries(self, july, auth_client):
        target = objective(auth_client)
        july()
        month(auth_client, objective=target["id"])
        with CaptureQueriesContext(connection) as one:
            auth_client.get(f"{API}/goals")
        for over in ({}, {"horizon": "weekly", "period_start": WEEK}):
            assert month(auth_client, objective=target["id"], **over).status_code == 201
        with CaptureQueriesContext(connection) as many:
            auth_client.get(f"{API}/goals")
        assert len(many) == len(one)


class TestChange:
    def test_link_and_unlink(self, july, auth_client):
        target = objective(auth_client)
        july()
        category = LifeCategory.objects.filter(area__key="health").first()
        goal = month(auth_client, area="health", category=category.key).json()
        linked = patch(auth_client, goal, objective=target["id"]).json()
        assert (linked["area"], linked["category"]) == ("work", None)
        assert linked["checkpoint"] == target["checkpoints"][0]["id"]
        free = patch(auth_client, goal, objective=None).json()
        assert (free["objective"], free["checkpoint"], free["area"]) == (None, None, "work")

    def test_the_weeks_and_the_sub_goals_follow_it(self, july, auth_client):
        target = objective(auth_client)
        july()
        goal = month(auth_client, area="work").json()
        category = LifeCategory.objects.filter(area__key="work").first()
        sub = goal_body(None, subgoal_of=goal["id"], category=category.key)
        assert auth_client.post(f"{API}/goals", sub).status_code == 201
        week = goal_body(None, horizon="weekly", period_start=WEEK, parent=goal["id"])
        assert auth_client.post(f"{API}/goals", week).status_code == 201
        assert patch(auth_client, goal, objective=target["id"]).status_code == 200
        assert Goal.objects.filter(objective=target["id"]).count() == 3
        health = objective(auth_client, area="health")
        assert code(patch(auth_client, goal, objective=health["id"])) == "goal_branch_mismatch"

    def test_a_habit_of_another_area_keeps_the_link(self, july, auth_client):
        target = objective(auth_client)
        july()
        goal = month(auth_client, objective=target["id"]).json()
        assert new_habit(auth_client, in_area("home"), goal=goal["id"]).status_code == 201
        assert code(patch(auth_client, goal, objective=None)) == "goal_branch_mismatch"

    def test_a_quarter_and_a_closed_goal_stay(self, july, auth_client, clock):  # noqa: F811
        target = objective(auth_client)
        quarter = quarter_of(auth_client, clock, target)
        july()
        assert "objective" in patch(auth_client, quarter, objective=None).json()["errors"]
        goal = month(auth_client, area="work").json()
        Goal.objects.filter(id=goal["id"]).update(status="approved")
        assert code(patch(auth_client, goal, objective=target["id"])) == "goal_not_open"

    def test_an_objective_stays_while_active_goals_are_for_it(self, july, auth_client):
        target = objective(auth_client, checkpoints=[])
        july()
        goals = [
            month(auth_client, objective=target["id"], title=title).json()
            for title in ("Primer mes", "Segundo mes")
        ]
        refused = auth_client.delete(f"{API}/objectives/{target['id']}")
        assert (refused.status_code, code(refused)) == (409, "objective_in_use")
        assert "Primer mes, Segundo mes" in refused.json()["detail"]
        for goal in goals:
            assert patch(auth_client, goal, objective=None).status_code == 200
        assert auth_client.delete(f"{API}/objectives/{target['id']}").status_code == 204

    def test_a_deleted_objective_is_not_shown(self, july, auth_client):
        target = objective(auth_client, checkpoints=[])
        july()
        goal = month(auth_client, objective=target["id"]).json()
        Goal.objects.filter(id=goal["id"]).update(status="failed")
        assert auth_client.delete(f"{API}/objectives/{target['id']}").status_code == 204
        assert auth_client.get(f"{API}/goals/{goal['id']}").json()["objective"] is None
