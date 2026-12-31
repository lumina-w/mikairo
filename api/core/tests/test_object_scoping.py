"""IDOR guard: every `{id}` route answers 404 for another user's object (SR-2)."""

import re
import uuid
from datetime import timedelta
from typing import Any

import pytest
from django.utils import timezone

from accounts.models import DataExport
from categories.models import Label
from core.tests.test_route_protection import METHODS, _routes
from core.time import local_today
from focus.models import BacklogItem, BacklogStage, FocusPreset, FocusSession
from goals.models import GoalMetric, MetricReading
from goals.tests.helpers import make_goal
from habits.models import Reminder
from integrations.models import CalendarConnection, CalendarSource
from notifications.models import Notification
from plans.models import SavingsMovement, SavingsPlan, Task, TaskStage
from tracking.models import Milestone, StopwatchRun
from tracking.tests.helpers import log, make_habit, subcategory
from vision.models import Checkpoint, Objective, ObjectiveReading, Vision, VisionImage

pytestmark = pytest.mark.django_db

ID_ROUTES = [(route, view) for route, view in _routes("api/v1/") if "<uuid:id>" in route]


def _theirs(owner: Any) -> dict[str, Any]:
    """One object of every kind an `{id}` route addresses, owned by `owner`."""
    today = local_today(owner)
    now = timezone.now()
    habit = make_habit(owner, today - timedelta(days=2), minimum=1)
    goal = make_goal(owner, subcategory())
    metric = GoalMetric.objects.create(
        user=owner, goal=goal, title="Pages", kind="outcome", unit="count", minimum=1, target=2
    )
    connection = CalendarConnection.objects.create(user=owner, access_token="x")
    vision = Vision.objects.create(user=owner, year=today.year)
    objective = Objective.objects.create(
        user=owner,
        vision=vision,
        area=goal.area,
        type="achievement",
        title="Theirs",
        why="Theirs",
        first_day=today,
        deadline=today,
    )
    savings = SavingsPlan.objects.create(
        user=owner,
        objective=objective,
        name="Theirs",
        total=10,
        first_day=today,
        deadline=today,
        frequency="monthly",
        day=1,
    )
    return {
        "objectives": objective,
        "savings-plans": savings,
        "savings-movements": SavingsMovement.objects.create(
            user=owner, plan=savings, amount=1, local_date=today
        ),
        "objective-readings": ObjectiveReading.objects.create(
            user=owner, objective=objective, local_date=today, value=1
        ),
        "checkpoints": Checkpoint.objects.create(
            user=owner,
            objective=objective,
            span="quarter",
            period_start=today,
            period_end=today,
        ),
        "tasks": Task.objects.create(user=owner, goal=goal, title="Theirs"),
        "task-stages": TaskStage.objects.create(user=owner, goal=goal, title="Theirs"),
        "vision-images": VisionImage.objects.create(user=owner, vision=vision, content=b"x"),
        "me/exports": DataExport.objects.create(user=owner),
        "subcategories": None,  # covered by habits/tests/test_habits_api.py
        "labels": Label.objects.create(user=owner, name="Work", name_key="work"),
        "habits": habit,
        "calendar/days/<isodate:date>/habits": habit,
        "reminders": Reminder.objects.create(user=owner, habit=habit, local_time="08:00"),
        "goals": goal,
        "goal-metrics": metric,
        "metric-readings": MetricReading.objects.create(
            user=owner, metric=metric, local_date=today, value=1
        ),
        "logs": log(habit, today, 1),
        "stopwatch-runs": StopwatchRun.objects.create(
            user=owner,
            habit=habit,
            local_date=today,
            started_at=now,
            status="running",
            updated_at=now,
        ),
        "integrations/calendar/sources": CalendarSource.objects.create(
            user=owner, connection=connection, external_id="primary", name="Primary"
        ),
        "focus/presets": FocusPreset.objects.create(
            user=owner, name="Mine", work_minutes=25, break_minutes=5, cycles=4
        ),
        "focus/sessions": FocusSession.objects.create(
            user=owner,
            habit=habit,
            config={},
            started_at=now,
            status="completed",
            source="manual",
            updated_at=now,
        ),
        "backlog-stages": BacklogStage.objects.create(user=owner, habit=habit, title="Next"),
        "backlog-items": BacklogItem.objects.create(user=owner, habit=habit, title="Chapter"),
        "notifications": Notification.objects.create(user=owner, type="milestone"),
        "milestones": Milestone.objects.create(
            user=owner, habit=habit, threshold=7, streak_started_on=today, achieved_at=now
        ),
    }


def _kind(route: str) -> str:
    return re.sub(r"^api/v1/(.+?)/<uuid:id>.*$", r"\1", route)


def test_every_id_route_has_an_object_kind(other_user):
    kinds = _theirs(other_user)
    missing = {_kind(route) for route, _ in ID_ROUTES} - kinds.keys()
    assert not missing


def test_another_users_object_answers_404_on_every_method(auth_client, other_user):
    kinds = _theirs(other_user)
    leaks = []
    for route, view in ID_ROUTES:
        target = kinds[_kind(route)]
        if target is None:
            continue
        url = "/" + (
            route.replace("<uuid:id>", str(target.id))
            .replace("<quarter:quarter>", "1")
            .replace("<isodate:date>", local_today(other_user).isoformat())
        )
        for method in (m for m in METHODS if hasattr(view, m)):
            response = getattr(auth_client, method)(
                url, {}, format="json", HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex
            )
            if response.status_code != 404:
                leaks.append(f"{method.upper()} {route}: {response.status_code}")
    assert not leaks
