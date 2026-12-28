"""Flow 18: milestone messages, revoked milestones, horizon and limit notices, purge."""

from datetime import date, timedelta

import pytest
from django.utils import timezone

from core.enums import NotificationType
from core.models import SyncTombstone
from core.registry import cleaners
from notifications.models import Notification
from notifications.serializers import MilestoneSerializer
from tracking.models import Milestone
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import NOW, days_before, log, make_habit

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _monday_weeks(user):
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()


@pytest.fixture
def run(django_capture_on_commit_callbacks):
    def evaluate(habit, now=NOW):
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_habit(habit, now)

    return evaluate


def notices(type_):
    return list(Notification.objects.filter(type=type_).order_by("created_at"))


class TestMessages:
    @pytest.mark.parametrize(
        ("kind", "unit", "locale", "expected"),
        [
            ("positive", "days", "en", "7 days in a row. Keep going!"),
            ("positive", "weeks", "en", "7 weeks in a row. Keep going!"),
            ("positive", "months", "en", "7 months in a row. Keep going!"),
            ("negative", "days", "en", "7 days clean. Keep it up!"),
            ("negative", "weeks", "en", "7 weeks clean. Keep it up!"),
            ("negative", "months", "en", "7 months clean. Keep it up!"),
            ("positive", "days", "es", "7 días seguidos. ¡Sigue así!"),
            ("positive", "weeks", "es", "7 semanas seguidas. ¡Sigue así!"),
            ("positive", "months", "es", "7 meses seguidos. ¡Sigue así!"),
            ("negative", "days", "es", "7 días limpios. ¡Sigue así!"),
            ("negative", "weeks", "es", "7 semanas limpias. ¡Sigue así!"),
            ("negative", "months", "es", "7 meses limpios. ¡Sigue así!"),
        ],
    )
    def test_by_kind_and_unit(self, user, kind, unit, locale, expected):
        from django.utils import translation

        habit = make_habit(user, days_before(1), kind=kind, unit="times", minimum=1)
        milestone = Milestone(
            user=user,
            habit=habit,
            threshold=7,
            threshold_unit=unit,
            streak_started_on=days_before(1),
            achieved_at=NOW,
        )
        with translation.override(locale):
            assert MilestoneSerializer(milestone).data["message"] == expected


class TestRevocation:
    def test_a_revoked_milestone_deletes_its_notice_and_a_new_run_earns_it(self, user, run):
        habit = make_habit(user, days_before(8), kind="negative", unit="times")
        run(habit)
        (notice,) = notices(NotificationType.MILESTONE)
        assert notice.payload["threshold"] == 7
        assert notice.payload["threshold_unit"] == "days"
        log(habit, days_before(5), 1)  # a relapse breaks the run
        run(habit)
        assert not notices(NotificationType.MILESTONE)
        assert SyncTombstone.objects.filter(entity="notification", object_id=notice.id).exists()
        assert Milestone.objects.get().revoked_at is not None
        later = NOW + timedelta(days=7)
        run(habit, later)
        live = Milestone.objects.filter(revoked_at__isnull=True)
        assert list(live.values_list("threshold", "streak_started_on")) == [(7, days_before(4))]
        assert len(notices(NotificationType.MILESTONE)) == 1


class TestStreakLost:
    @pytest.fixture
    def habit(self, user):
        return make_habit(user, days_before(6), minimum=1)

    def test_one_notice_when_the_closed_day_ends_the_run(self, habit, run):
        for back in (5, 4, 3, 2):
            log(habit, days_before(back), 1)
        run(habit)
        run(habit)
        (notice,) = notices(NotificationType.STREAK_LOST)
        assert notice.payload == {
            "habit_id": str(habit.id),
            "period_start": days_before(1).isoformat(),
            "length": 4,
            "length_unit": "days",
        }
        run(habit, NOW + timedelta(days=1))
        assert len(notices(NotificationType.STREAK_LOST)) == 1

    def test_a_late_log_takes_it_away(self, habit, run):
        for back in (4, 3, 2):
            log(habit, days_before(back), 1)
        run(habit)
        (notice,) = notices(NotificationType.STREAK_LOST)
        log(habit, days_before(1), 1)
        run(habit)
        assert not notices(NotificationType.STREAK_LOST)
        assert SyncTombstone.objects.filter(entity="notification", object_id=notice.id).exists()

    def test_a_freeze_takes_it_away(self, habit, run):
        for back in (4, 3, 2):
            log(habit, days_before(back), 1)
        run(habit)
        habit.period_results.filter(period_start=days_before(1), horizon="day").update(
            protected_by_freeze=True
        )
        run(habit)
        assert not notices(NotificationType.STREAK_LOST)

    def test_a_short_run_or_an_old_break_tells_nothing(self, habit, run):
        for back in (3, 2):
            log(habit, days_before(back), 1)
        run(habit)
        assert not notices(NotificationType.STREAK_LOST)
        log(habit, days_before(4), 1)
        run(habit, NOW + timedelta(days=1))  # the last closed day broke nothing
        assert not notices(NotificationType.STREAK_LOST)

    def test_a_relapse_of_a_quit_habit_counts(self, user, run):
        habit = make_habit(user, days_before(6), kind="negative", unit="times")
        log(habit, days_before(1), 1)
        run(habit)
        (notice,) = notices(NotificationType.STREAK_LOST)
        assert notice.payload["length"] == 5


class TestHorizonClosed:
    def test_one_notice_per_closed_horizon(self, user, run):
        habit = make_habit(user, days_before(40), kind="negative", unit="times")
        run(habit)
        run(habit)
        (notice,) = notices(NotificationType.HABIT_HORIZON_CLOSED)
        horizon = habit.horizons.order_by("start_date").first()
        assert notice.payload == {
            "habit_id": str(habit.id),
            "horizon_id": str(horizon.id),
            "result": "approved",
            "bonus": "freeze",  # flow 19 decision 3
        }

    def test_a_failed_horizon_notifies_too(self, user, run):
        habit = make_habit(user, days_before(40), minimum=1500)
        run(habit)
        (notice,) = notices(NotificationType.HABIT_HORIZON_CLOSED)
        assert notice.payload["result"] == "failed"


class TestLimitProposal:
    @pytest.fixture
    def habit(self, user):
        # Weeks start on Monday; the week of 02-11 to 08-11 closed on 08-11.
        return make_habit(
            user, date(2026, 10, 26), kind="negative", unit="times", minimum=5, target=1
        )

    def test_an_approved_week_below_the_limit_proposes_its_highest_day(self, habit, run):
        log(habit, date(2026, 11, 3), 3)
        log(habit, date(2026, 11, 5), 2)
        run(habit)
        run(habit)
        (notice,) = notices(NotificationType.LIMIT_PROPOSAL)
        assert notice.payload == {
            "habit_id": str(habit.id),
            "period_start": "2026-11-02",
            "current_limit": 5,
            "proposed_limit": 3,
        }

    @pytest.mark.parametrize(
        "values",
        [
            [5],  # at the limit
            [6],  # a relapse fails the week
            [0],  # below the target
        ],
    )
    def test_nothing_to_propose(self, habit, run, values):
        for value in values:
            log(habit, date(2026, 11, 4), value)
        run(habit)
        assert not notices(NotificationType.LIMIT_PROPOSAL)

    def test_a_new_proposal_replaces_the_unread_one(self, habit, run):
        log(habit, date(2026, 11, 3), 4)
        run(habit)
        (first,) = notices(NotificationType.LIMIT_PROPOSAL)
        log(habit, date(2026, 11, 10), 2)
        run(habit, NOW + timedelta(days=7))
        (second,) = notices(NotificationType.LIMIT_PROPOSAL)
        assert second.payload["period_start"] == "2026-11-09"
        assert second.payload["proposed_limit"] == 2
        assert SyncTombstone.objects.filter(entity="notification", object_id=first.id).exists()

    def test_a_read_proposal_stays(self, habit, run):
        log(habit, date(2026, 11, 3), 4)
        run(habit)
        Notification.objects.update(read_at=timezone.now())
        log(habit, date(2026, 11, 10), 2)
        run(habit, NOW + timedelta(days=7))
        assert len(notices(NotificationType.LIMIT_PROPOSAL)) == 2

    def test_a_build_habit_gets_no_proposal(self, user, run):
        habit = make_habit(user, date(2026, 10, 26), minimum=1)
        log(habit, date(2026, 11, 3), 3)
        run(habit)
        assert not notices(NotificationType.LIMIT_PROPOSAL)


def test_the_cleanup_purges_read_notices_older_than_90_days(user, other_user):
    old = timezone.now() - timedelta(days=91)
    young = timezone.now() - timedelta(days=89)
    stale = Notification.objects.create(user=user, type="report_ready", read_at=old)
    Notification.objects.create(user=user, type="report_ready", read_at=young)
    unread = Notification.objects.create(user=other_user, type="report_ready")
    Notification.objects.filter(id=unread.id).update(created_at=old)
    from notifications.services.receivers import purge_read_notifications

    assert purge_read_notifications in cleaners()
    assert purge_read_notifications() == 1
    assert not Notification.objects.filter(id=stale.id).exists()
    assert Notification.objects.count() == 2
    assert SyncTombstone.objects.filter(entity="notification", object_id=stale.id).exists()


def test_the_migration_keeps_daily_milestones_in_days(user):
    from importlib import import_module

    from django.apps import apps
    from django.db import connection, transaction

    daily = make_habit(user, days_before(10))
    weekly = make_habit(
        user, days_before(10), frequency="weekly", schedule_days=[1], times_per_period=1
    )
    kept, dropped = (
        Milestone.objects.create(
            user=user, habit=h, threshold=7, streak_started_on=days_before(10), achieved_at=NOW
        )
        for h in (daily, weekly)
    )
    for milestone in (kept, dropped):
        Notification.objects.create(
            user=user,
            type="milestone",
            payload={
                "habit_id": str(milestone.habit_id),
                "milestone_id": str(milestone.id),
                "threshold_days": 7,
            },
        )
    tracking = import_module("tracking.migrations.0005_milestone_threshold_by_unit")
    notifications = import_module("notifications.migrations.0005_add_flow_18_types")
    with transaction.atomic(), connection.schema_editor() as editor:
        tracking.drop_non_daily_milestones(apps, editor)
        notifications.convert_milestone_payloads(apps, editor)
    assert list(Milestone.objects.values_list("id", "threshold_unit")) == [(kept.id, "days")]
    (notice,) = Notification.objects.all()
    assert notice.payload == {
        "habit_id": str(daily.id),
        "milestone_id": str(kept.id),
        "threshold": 7,
        "threshold_unit": "days",
    }
