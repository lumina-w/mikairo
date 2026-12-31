"""Flow 13: create, edit and delete goals, their metrics and their linked habits."""

from datetime import date, timedelta

import pytest

from categories.models import LifeCategory
from core.enums import HorizonResult
from gamification.models import GoalLock
from goals.models import Goal, GoalMetric, MetricReading
from goals.services.goals import open_periods
from habits.models import Habit, HabitHorizon
from tracking.tests.helpers import make_habit, subcategory

pytestmark = pytest.mark.django_db
URL = "/api/v1/goals"
# mid_month pins "now" to Wednesday 18-11-2026 (07:00 in Bogota).
TODAY = date(2026, 11, 18)
MONTH = date(2026, 11, 1)
NEXT_MONTH = date(2026, 12, 1)
QUARTER = date(2026, 10, 1)


def outcome(**over):
    metric = {
        "title": "Seguidores",
        "kind": "outcome",
        "unit": "times",
        "direction": "up",
        "start_value": 1200,
        "minimum": 1500,
        "target": 2000,
    }
    metric.update(over)
    return metric


def body(**over):
    data = {
        "horizon": "monthly",
        "period_start": MONTH.isoformat(),
        "area": "health",
        "title": "Correr una carrera",
        "why": "Quiero sentirme fuerte",
        "verification": "El registro de la carrera",
        "metrics": [outcome()],
    }
    data.update(over)
    return data


def create(client, **over):
    return client.post(URL, body(**over), format="json")


def area_habit(user, area="health", **config):
    """A habit in the first build subcategory of `area`."""
    sub = (
        subcategory()
        .__class__.objects.live()
        .filter(user__isnull=True, polarity="build", category__area__key=area)
        .order_by("category__sort_order", "sort_order")
        .first()
    )
    return make_habit(user, TODAY - timedelta(days=10), subcategory=sub, **config)


@pytest.fixture(autouse=True)
def _now(mid_month):
    subcategory()  # make sure the tree exists


class TestCreate:
    def test_creates_a_goal_with_its_metric_and_starting_reading(self, auth_client, user):
        response = create(auth_client)
        assert response.status_code == 201, response.json()
        data = response.json()
        assert data["horizon"] == "monthly"
        assert data["period_start"] == "2026-11-01"
        assert data["period_end"] == "2026-11-30"
        assert data["deadline"] == "2026-11-30"
        assert data["area"] == "health"
        assert data["subgoals"] == [] and data["habits"] == []
        metric = data["metrics"][0]
        assert (metric["start_value"], metric["current_value"]) == (1200, 1200)
        reading = MetricReading.objects.get()
        assert (reading.value, reading.local_date) == (1200, TODAY)

    def test_requires_a_session(self, api_client):
        assert api_client.post(URL, body(), format="json").status_code in (401, 403)

    @pytest.mark.parametrize("horizon", ["weekly", "monthly"])
    def test_current_and_next_periods_only(self, auth_client, user, horizon):
        current, upcoming = open_periods(user, horizon, TODAY)
        assert create(auth_client, horizon=horizon, period_start=str(current)).status_code == 201
        assert create(auth_client, horizon=horizon, period_start=str(upcoming)).status_code == 201
        later = open_periods(user, horizon, upcoming)[1]
        past = open_periods(user, horizon, current - timedelta(days=1))[0]
        for day in (later, past, current + timedelta(days=1)):
            response = create(auth_client, horizon=horizon, period_start=str(day))
            assert response.json()["code"] == "goal_period_invalid"

    def test_a_quarter_only_ahead(self, auth_client):
        """R34: only the next one, never the one that is running."""
        for day, status in ((QUARTER, 422), (date(2027, 1, 1), 201), (date(2027, 4, 1), 422)):
            response = create(auth_client, horizon="quarterly", period_start=str(day))
            assert response.status_code == status, response.json()
            if status == 422:
                assert response.json()["code"] == "goal_period_invalid"

    def test_weeks_follow_the_week_start_day(self, auth_client, user):
        user.week_start_day = 6
        user.save()
        sunday = date(2026, 11, 15)
        assert create(auth_client, horizon="weekly", period_start=str(sunday)).status_code == 201

    def test_three_goals_per_period(self, auth_client):
        for _ in range(3):
            assert create(auth_client).status_code == 201
        response = create(auth_client, title="Otra meta distinta")
        assert response.status_code == 422
        assert response.json()["code"] == "goal_limit_reached"
        assert response.json()["limit"] == 3
        assert create(auth_client, period_start=str(NEXT_MONTH)).status_code == 201

    def test_an_optional_category_of_its_area(self, auth_client):
        category = LifeCategory.objects.filter(area__key="health").first()
        other = LifeCategory.objects.exclude(area__key="health").first()
        goal = create(auth_client, category=category.key).json()
        assert goal["category"] == category.key
        response = create(auth_client, category=other.key)
        assert response.json()["code"] == "subgoal_category_invalid"
        url = f"{URL}/{goal['id']}"
        patched = auth_client.patch(url, {"category": None}, format="json")
        assert patched.status_code == 200 and patched.json()["category"] is None
        patched = auth_client.patch(url, {"category": other.key}, format="json")
        assert patched.json()["code"] == "subgoal_category_invalid"

    def test_lists_several_statuses(self, auth_client):
        first, second = create(auth_client).json(), create(auth_client).json()
        Goal.objects.filter(id=first["id"]).update(status="failed")
        Goal.objects.filter(id=second["id"]).update(status="archived")
        create(auth_client)
        found = auth_client.get(f"{URL}?status=failed&status=archived").json()
        assert {g["id"] for g in found} == {first["id"], second["id"]}
        assert auth_client.get(f"{URL}?status=nope").status_code == 400

    def test_a_locked_horizon_refuses_new_goals(self, auth_client, user):
        old = Goal.objects.create(
            user=user,
            horizon="monthly",
            period_start=date(2026, 10, 1),
            period_end=date(2026, 10, 31),
            first_day=date(2026, 10, 1),
            deadline=date(2026, 10, 31),
            area_id=LifeCategory.objects.first().area_id,
            title="Vieja",
            why="x",
            verification="x",
            status="failed",
        )
        GoalLock.objects.create(user=user, horizon="monthly", goal=old, uncovered_amount=150)
        response = create(auth_client)
        assert response.status_code == 409
        assert response.json()["code"] == "goal_creation_locked"
        assert response.json()["price"] == 150
        week = open_periods(user, "weekly", TODAY)[0]
        assert create(auth_client, horizon="weekly", period_start=str(week)).status_code == 201
        assert auth_client.get(f"{URL}/locks").json()[0]["price"] == 150

    @pytest.mark.parametrize(
        ("over", "field", "code"),
        [
            ({"title": "Correr 5 km"}, "title", "title_has_digits"),
            ({"why": "   "}, "why", "blank"),
            ({"deadline": "2026-12-05"}, "deadline", "outside_period"),
            ({"deadline": "2026-11-10"}, "deadline", "outside_period"),
            ({"metrics": [outcome(start_value=1600)]}, "metrics.0.minimum", "out_of_order"),
            ({"metrics": [outcome(start_value=None)]}, "metrics.0.start_value", "required"),
            (
                {"metrics": [outcome(direction="down", start_value=80, minimum=78, target=79)]},
                "metrics.0.minimum",
                "out_of_order",
            ),
            (
                {"metrics": [outcome(unit="percent", start_value=10, minimum=50, target=150)]},
                "metrics.0.target",
                "max_value",
            ),
            (
                {"metrics": [outcome(currency="usd")]},
                "metrics.0.currency",
                "not_allowed",
            ),
        ],
    )
    def test_validation(self, auth_client, over, field, code):
        response = create(auth_client, **over)
        assert response.status_code == 400, response.json()
        assert response.json()["errors"][field][0]["code"] == code

    def test_metric_count(self, auth_client):
        assert create(auth_client, metrics=[]).status_code == 400
        assert create(auth_client, metrics=[outcome()] * 6).status_code == 400

    def test_a_down_metric_and_money(self, auth_client):
        metrics = [
            outcome(
                title="Peso",
                unit="grams",
                direction="down",
                start_value=82000,
                minimum=80000,
                target=78000,
            ),
            outcome(title="Ahorro", unit="money", start_value=0, minimum=100000, target=200000),
        ]
        data = create(auth_client, metrics=metrics).json()
        assert [m["direction"] for m in data["metrics"]] == ["down", "up"]
        assert data["metrics"][1]["currency"] == "cop"

    def test_process_metrics_read_linked_habits(self, auth_client, user):
        habit = area_habit(user, unit="minutes", minimum=30, target=60)
        metrics = [
            {
                "title": "Cumplimiento",
                "kind": "process",
                "process_source": "habit_compliance",
                "habit": str(habit.id),
                "minimum": 90,
                "target": 100,
            },
            {
                "title": "Total",
                "kind": "process",
                "process_source": "habit_total",
                "habit": str(habit.id),
                "minimum": 600,
                "target": 900,
            },
        ]
        data = create(auth_client, metrics=metrics, habits=[str(habit.id)]).json()
        assert [m["unit"] for m in data["metrics"]] == ["percent", "minutes"]
        assert [m["current_value"] for m in data["metrics"]] == [0, 0]
        assert data["habits"] == [str(habit.id)]
        assert MetricReading.objects.count() == 0

    def test_plan_progress_needs_a_calendar_habit(self, auth_client):
        metric = {
            "title": "Plan",
            "kind": "process",
            "process_source": "plan_progress",
            "minimum": 50,
            "target": 100,
        }
        response = create(auth_client, metrics=[metric])
        assert response.status_code == 400
        error = response.json()["errors"]["metrics.0.process_source"][0]
        assert error["code"] == "no_calendar_habit"

    def test_a_process_metric_needs_a_linked_habit(self, auth_client, user):
        habit = area_habit(user)
        metric = {
            "title": "Cumplimiento",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }
        response = create(auth_client, metrics=[metric])
        assert response.json()["errors"]["metrics.0.habit"][0]["code"] == "not_linked"


class TestHierarchy:
    def test_weekly_under_monthly_by_the_week_start(self, auth_client, user):
        month = create(auth_client).json()
        week = open_periods(user, "weekly", TODAY)[0]
        response = create(
            auth_client, horizon="weekly", period_start=str(week), area=None, parent=month["id"]
        )
        assert response.status_code == 201, response.json()
        assert response.json()["parent"] == month["id"]
        assert response.json()["area"] == "health"

    def test_the_parent_must_match(self, auth_client, user):
        quarter = create(auth_client, horizon="quarterly", period_start="2027-01-01").json()
        month = create(auth_client).json()
        week = str(open_periods(user, "weekly", TODAY)[0])
        cases = [
            {"horizon": "weekly", "period_start": week, "parent": quarter["id"]},
            {"horizon": "monthly", "period_start": str(NEXT_MONTH), "parent": month["id"]},
            {"horizon": "weekly", "period_start": week, "parent": month["id"], "area": "money"},
        ]
        for case in cases:
            response = create(auth_client, **case)
            assert response.json()["code"] == "goal_parent_invalid", case

    def test_sub_goals(self, auth_client, user):
        goal = create(auth_client).json()
        category = LifeCategory.objects.filter(area__key="health").first()
        sub = create(
            auth_client,
            horizon=None,
            period_start=None,
            area=None,
            subgoal_of=goal["id"],
            category=category.key,
            title="Entrenar la resistencia",
        )
        assert sub.status_code == 201, sub.json()
        data = sub.json()
        assert data["id"] == goal["id"]  # the parent comes back with its sub-goals
        assert data["subgoals"][0]["category"] == category.key
        other = LifeCategory.objects.exclude(area__key="health").first()
        response = create(
            auth_client, subgoal_of=goal["id"], category=other.key, title="Otra subdivision"
        )
        assert response.json()["code"] == "subgoal_category_invalid"

    def test_at_most_five_sub_goals(self, auth_client):
        goal = create(auth_client).json()
        category = LifeCategory.objects.filter(area__key="health").first()
        for _ in range(5):
            assert (
                create(auth_client, subgoal_of=goal["id"], category=category.key).status_code == 201
            )
        response = create(auth_client, subgoal_of=goal["id"], category=category.key)
        assert response.json()["code"] == "goal_limit_reached"
        assert response.json()["limit"] == 5

    def test_sub_goals_do_not_take_the_period(self, auth_client):
        goal = create(auth_client).json()
        category = LifeCategory.objects.filter(area__key="health").first()
        create(auth_client, subgoal_of=goal["id"], category=category.key)
        assert Goal.objects.live().filter(subgoal_of__isnull=True).count() == 1


class TestEditing:
    def test_before_the_period_everything_changes(self, auth_client):
        goal = create(auth_client, period_start=str(NEXT_MONTH)).json()
        metric = goal["metrics"][0]
        response = auth_client.patch(
            f"/api/v1/goal-metrics/{metric['id']}",
            {"minimum": 1600, "start_value": 1300},
            format="json",
        )
        assert response.status_code == 200, response.json()
        assert MetricReading.objects.get().value == 1300
        second = auth_client.post(
            f"{URL}/{goal['id']}/metrics", outcome(title="Otra"), format="json"
        )
        assert second.status_code == 201
        assert auth_client.delete(f"/api/v1/goal-metrics/{metric['id']}").status_code == 204
        last = auth_client.delete(f"/api/v1/goal-metrics/{second.json()['id']}")
        assert last.json()["code"] == "goal_metric_required"
        deadline = auth_client.patch(
            f"{URL}/{goal['id']}", {"deadline": "2026-12-10"}, format="json"
        )
        assert deadline.json()["deadline"] == "2026-12-10"
        assert auth_client.delete(f"{URL}/{goal['id']}").status_code == 204
        assert not Goal.objects.live().exists()
        assert create(auth_client, period_start=str(NEXT_MONTH)).status_code == 201

    def test_after_the_start_values_are_fixed(self, auth_client):
        goal = create(auth_client).json()
        metric = goal["metrics"][0]
        url = f"/api/v1/goal-metrics/{metric['id']}"
        assert (
            auth_client.patch(url, {"minimum": 1600}, format="json").json()["code"]
            == "goal_started"
        )
        assert auth_client.patch(url, {"title": "Fans"}, format="json").json()["title"] == "Fans"
        assert auth_client.delete(url).json()["code"] == "goal_started"
        assert auth_client.delete(f"{URL}/{goal['id']}").json()["code"] == "goal_started"
        added = auth_client.post(
            f"{URL}/{goal['id']}/metrics", outcome(title="Otra"), format="json"
        )
        assert added.status_code == 201
        texts = {"title": "Correr la media maraton", "why": "Por salud", "notes": "Con calma"}
        assert auth_client.patch(f"{URL}/{goal['id']}", texts, format="json").status_code == 200
        later = auth_client.patch(f"{URL}/{goal['id']}", {"deadline": "2026-11-25"}, format="json")
        assert later.json()["errors"]["deadline"][0]["code"] == "only_later"

    def test_stale_updates_are_refused(self, auth_client):
        goal = create(auth_client).json()
        response = auth_client.patch(
            f"{URL}/{goal['id']}",
            {"title": "Correr mucho", "updated_at": "2020-01-01T00:00:00Z"},
            format="json",
        )
        assert response.json()["code"] == "stale_update"


class TestHabits:
    def test_linking_replaces_the_horizon_with_the_goal_period(self, auth_client, user):
        habit = area_habit(user)
        goal = create(auth_client, habits=[str(habit.id)]).json()
        horizons = list(HabitHorizon.objects.filter(habit=habit).order_by("start_date"))
        assert horizons[0].result == HorizonResult.DROPPED
        assert horizons[0].end_date == TODAY - timedelta(days=1)
        assert (horizons[1].start_date, horizons[1].end_date) == (TODAY, date(2026, 11, 30))
        assert str(horizons[1].goal_id) == goal["id"]
        habit_data = auth_client.get(f"/api/v1/habits/{habit.id}").json()
        assert habit_data["goal"] == goal["id"]
        assert habit_data["current_horizon"]["goal"] == goal["id"]

    def test_a_future_goal_starts_its_horizon_on_the_period(self, auth_client, user):
        habit = area_habit(user)
        create(auth_client, period_start=str(NEXT_MONTH), habits=[str(habit.id)])
        last = HabitHorizon.objects.filter(habit=habit).order_by("start_date").last()
        assert (last.start_date, last.end_date) == (NEXT_MONTH, date(2026, 12, 31))

    def test_unlinking_starts_a_thirty_day_horizon(self, auth_client, user):
        habit = area_habit(user)
        create(auth_client, habits=[str(habit.id)])
        response = auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": None}, format="json")
        assert response.status_code == 200, response.json()
        last = HabitHorizon.objects.filter(habit=habit).order_by("start_date").last()
        assert last.goal_id is None
        assert (last.start_date, last.end_date) == (TODAY, TODAY + timedelta(days=29))

    def test_branch_rule(self, auth_client, user):
        goal = create(auth_client).json()
        money = area_habit(user, area="money")
        response = auth_client.patch(
            f"/api/v1/habits/{money.id}", {"goal": goal["id"]}, format="json"
        )
        assert response.json()["code"] == "goal_branch_mismatch"
        category = (
            LifeCategory.objects.filter(area__key="health")
            .exclude(id=area_habit(user).subcategory.category_id)
            .first()
        )
        parent = create(auth_client, period_start=str(NEXT_MONTH)).json()
        sub = create(auth_client, subgoal_of=parent["id"], category=category.key).json()[
            "subgoals"
        ][0]
        own = area_habit(user)
        response = auth_client.patch(f"/api/v1/habits/{own.id}", {"goal": sub["id"]}, format="json")
        assert response.json()["code"] == "goal_branch_mismatch"

    def test_closed_goals_take_no_habits(self, auth_client, user):
        goal = create(auth_client).json()
        Goal.objects.filter(id=goal["id"]).update(status="failed")
        habit = area_habit(user)
        response = auth_client.patch(
            f"/api/v1/habits/{habit.id}", {"goal": goal["id"]}, format="json"
        )
        assert response.json()["code"] == "goal_not_open"

    def test_deleting_a_goal_frees_its_habits(self, auth_client, user):
        habit = area_habit(user)
        goal = create(auth_client, period_start=str(NEXT_MONTH), habits=[str(habit.id)]).json()
        assert auth_client.delete(f"{URL}/{goal['id']}").status_code == 204
        habit.refresh_from_db()
        assert habit.goal_id is None

    def test_a_goal_with_calendar_habits_cannot_be_deleted(self, auth_client, user):
        habit = area_habit(user, unit="minutes", minimum=30, target=30)
        goal = create(auth_client, period_start=str(NEXT_MONTH), habits=[str(habit.id)]).json()
        Habit.objects.filter(id=habit.id).update(link_type="calendar")
        response = auth_client.delete(f"{URL}/{goal['id']}")
        assert response.json()["code"] == "goal_has_calendar_habits"
        unlink = auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": None}, format="json")
        assert unlink.json()["errors"]["goal"][0]["code"] == "required"

    def test_unlinking_clears_metrics_reading_the_habit(self, auth_client, user):
        habit = area_habit(user)
        metric = {
            "title": "Cumplimiento",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }
        next_month = NEXT_MONTH.isoformat()
        create(auth_client, period_start=next_month, metrics=[metric], habits=[str(habit.id)])
        auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": None}, format="json")
        assert GoalMetric.objects.get().habit_id is None

    def test_a_habit_feeding_a_metric_stays_once_the_period_started(self, auth_client, user):
        habit = area_habit(user)
        metric = {
            "title": "Cumplimiento",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }
        create(auth_client, metrics=[metric], habits=[str(habit.id)])
        response = auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": None}, format="json")
        assert response.status_code == 409
        assert response.json()["code"] == "habit_feeds_metric"
        assert GoalMetric.objects.get().habit_id == habit.id


class TestScoping:
    def test_other_users_see_nothing(self, auth_client, api_client, other_user):
        goal = create(auth_client).json()
        api_client.force_login(other_user)
        assert api_client.get(f"{URL}/{goal['id']}").status_code == 404
        assert api_client.delete(f"{URL}/{goal['id']}").status_code == 404
        metric = goal["metrics"][0]["id"]
        assert (
            api_client.patch(
                f"/api/v1/goal-metrics/{metric}", {"title": "X y"}, format="json"
            ).status_code
            == 404
        )
        assert api_client.get(URL).json() == []

    def test_lists_current_goals_and_filters(self, auth_client, user):
        create(auth_client)
        create(auth_client, period_start=str(NEXT_MONTH))
        assert len(auth_client.get(URL).json()) == 1
        listed = auth_client.get(
            URL, {"horizon": "monthly", "period_start": str(NEXT_MONTH)}
        ).json()
        assert [g["period_start"] for g in listed] == ["2026-12-01"]

    def test_export_includes_goals(self, user, auth_client):
        from core import registry

        create(auth_client)
        sections = registry.exporters()
        assert len(sections["goals"](user)) == 1
        assert len(sections["goal_metrics"](user)) == 1
        assert len(sections["metric_readings"](user)) == 1

    def test_sync_pulls_goals_and_metrics(self, auth_client):
        create(auth_client)
        changes = auth_client.get("/api/v1/sync/pull").json()["changes"]
        entities = {c["entity"] for c in changes}
        assert {"goal", "goal_metric"} <= entities
