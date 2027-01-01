"""Flow 19: coins by frequency and result, the horizon bonus, the freeze rules
of ADR 0019 section 6 and the goal lock repurchase."""

from datetime import date, datetime, timedelta

import pytest

from gamification.models import (
    CoinTransaction,
    FreezeSource,
    FreezeStatus,
    GoalLock,
    StreakFreeze,
)
from gamification.services.coins import result_level
from goals.services.goals import active_lock
from habits.models import HabitHorizon
from tracking.models import PeriodResult
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import NOW, days_before, log, make_habit

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _monday_weeks(user):
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()


def balance(user):
    user.refresh_from_db()
    return user.coin_balance


def week_habit(user, values):
    """A weekly habit, four times a week, with `values` logged from Monday 02-11."""
    habit = make_habit(
        user,
        date(2026, 11, 2),
        unit="minutes",
        minimum=20,
        target=30,
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=4,
    )
    for offset, value in enumerate(values):
        log(habit, date(2026, 11, 2) + timedelta(days=offset), value)
    return habit


class TestCoinsByFrequency:
    @pytest.mark.parametrize(
        ("values", "level", "coins"),
        [
            ([20, 20, 20, 20], "minimum", 6),
            ([30, 20, 20, 20], "minimum", 6),  # one of four at the target
            ([30, 30, 20, 20], "partial", 12),  # half of the needed occurrences
            ([30, 30, 30, 30], "target", 18),
        ],
    )
    def test_a_week_pays_by_its_result(self, user, values, level, coins):
        habit = week_habit(user, values)
        evaluate_habit(habit, NOW)
        week = PeriodResult.objects.get(habit=habit, horizon="week")
        assert result_level(week) == level
        assert balance(user) == coins
        assert week.coins == coins

    @pytest.mark.parametrize(
        ("at_target", "level", "coins"), [(5, "minimum", 24), (6, "partial", 48)]
    )
    def test_r18_a_month_of_any_day_needs_half_of_every_time(self, user, at_target, level, coins):
        """It asks for all its times (flow 23, decision 11), so half of 11 is 6, not half of 10."""
        habit = make_habit(
            user,
            date(2026, 10, 1),
            unit="minutes",
            minimum=20,
            target=30,
            frequency="monthly",
            monthly_mode="any_day",
            times_per_period=11,
        )
        for day in range(1, 12):
            log(habit, date(2026, 10, day), 30 if day <= at_target else 20)
        evaluate_habit(habit, NOW)
        month = PeriodResult.objects.get(
            habit=habit, horizon="month", period_start=date(2026, 10, 1)
        )
        assert (result_level(month), month.coins) == (level, coins)

    def test_a_failed_week_deducts_twice_the_minimum(self, user):
        user.coin_balance = 50
        user.save()
        habit = week_habit(user, [20, 20, 20])
        evaluate_habit(habit, NOW)
        assert balance(user) == 38
        assert CoinTransaction.objects.get().reason == "habit_failed"

    def test_a_quarter_pays_by_its_own_amounts(self, user):
        habit = make_habit(
            user, date(2026, 7, 1), kind="negative", unit="times", frequency="quarterly"
        )
        evaluate_habit(habit, NOW)
        tx = CoinTransaction.objects.get(reason="habit_target")
        assert (tx.amount, tx.period_start) == (216, date(2026, 7, 1))


def test_the_migration_renames_the_old_reasons(user):
    from importlib import import_module

    from django.apps import apps
    from django.db import connection, transaction

    for n, reason in enumerate(("minimum_met", "target_met", "streak_freeze_purchase")):
        CoinTransaction.objects.create(
            user=user, amount=5, reason=reason, idempotency_key=f"k{n}", balance_after=5 * (n + 1)
        )
    migration = import_module("gamification.migrations.0004_shop_reasons_freeze_rules_and_bonus")
    with transaction.atomic(), connection.schema_editor() as editor:
        migration.rename_reasons(apps, editor)
    assert sorted(CoinTransaction.objects.values_list("reason", flat=True)) == [
        "freeze_purchase",
        "habit_minimum",
        "habit_target",
    ]


class TestHorizonBonus:
    def habit(self, user):
        return make_habit(user, days_before(40), kind="negative", unit="times")

    def test_a_freeze_while_fewer_than_three(self, user):
        habit = self.habit(user)
        evaluate_habit(habit, NOW)
        evaluate_habit(habit, NOW)
        freeze = StreakFreeze.objects.get()
        assert (freeze.source, freeze.status) == (FreezeSource.BONUS, FreezeStatus.AVAILABLE)
        horizon = HabitHorizon.objects.filter(habit=habit).order_by("start_date").first()
        assert horizon.bonus == "freeze"
        assert not CoinTransaction.objects.filter(reason="horizon_bonus").exists()

    def test_coins_at_three_once_and_never_taken_back(self, user):
        for _ in range(3):
            StreakFreeze.objects.create(user=user)
        habit = self.habit(user)
        evaluate_habit(habit, NOW)
        horizon = HabitHorizon.objects.filter(habit=habit).order_by("start_date").first()
        bonus = CoinTransaction.objects.get(reason="horizon_bonus")
        assert (bonus.amount, bonus.horizon_id, horizon.bonus) == (100, horizon.id, "coins")
        for n in (30, 28, 26, 24):  # four relapses fail the closed horizon (90% rule)
            log(habit, days_before(n), 5)
        evaluate_habit(habit, NOW)
        horizon.refresh_from_db()
        assert horizon.result == "failed" and horizon.bonus == "coins"
        assert CoinTransaction.objects.filter(reason="horizon_bonus").count() == 1

    def test_a_failed_horizon_gives_nothing(self, user):
        habit = make_habit(user, days_before(40), minimum=1500)
        evaluate_habit(habit, NOW)
        assert not StreakFreeze.objects.exists()
        assert HabitHorizon.objects.filter(habit=habit, bonus__isnull=False).count() == 0


class TestRepurchase:
    URL = "/api/v1/store/goal-locks/{}/repurchase"

    @pytest.fixture
    def locks(self, auth_client, user, mid_month):
        from goals.tests.test_goal_follow_and_close import create

        goal = create(auth_client)
        return [
            GoalLock.objects.create(
                user=user, horizon="monthly", goal_id=goal["id"], uncovered_amount=amount
            )
            for amount in (150, 50)
        ]

    def post(self, client, horizon, key="lock-00000001"):
        return client.post(self.URL.format(horizon), HTTP_IDEMPOTENCY_KEY=key)

    def test_pays_the_sum_and_lifts_every_lock(self, auth_client, user, locks):
        user.coin_balance = 300
        user.save()
        first = self.post(auth_client, "monthly")
        replay = self.post(auth_client, "monthly")
        assert first.status_code == 200 and replay.json() == first.json()
        assert first.json()["balance"] == 100 and balance(user) == 100
        tx = CoinTransaction.objects.get(reason="goal_lock_repurchase")
        assert tx.amount == -200
        assert active_lock(user, "monthly") is None
        assert all(lock.repurchased_at for lock in GoalLock.objects.all())

    def test_all_or_nothing(self, auth_client, user, locks):
        user.coin_balance = 199
        user.save()
        response = self.post(auth_client, "monthly")
        assert response.status_code == 422 and response.json()["code"] == "insufficient_coins"
        assert balance(user) == 199 and active_lock(user, "monthly") is not None

    def test_a_horizon_without_locks_answers_404(self, auth_client, user, locks):
        user.coin_balance = 999
        user.save()
        assert self.post(auth_client, "quarterly").status_code == 404
        assert self.post(auth_client, "nonsense", key="lock-00000002").status_code == 404

    def test_needs_the_idempotency_key(self, auth_client):
        response = auth_client.post(self.URL.format("monthly"))
        assert response.json()["code"] == "idempotency_key_required"

    def test_another_users_lock_is_not_repurchased(self, auth_client, other_user, locks):
        for lock in locks:
            lock.user = other_user
            lock.save()
        assert self.post(auth_client, "monthly").status_code == 404


class TestFreezeHistory:
    """Flow 19 decision 10: the freezes bought, earned and used, apart from the coins."""

    URL = "/api/v1/store/streak-freezes/events"

    def freeze(self, user, day, source=FreezeSource.PURCHASE, **values):
        freeze = StreakFreeze.objects.create(user=user, source=source, **values)
        at = datetime(2026, 11, day, 15, tzinfo=NOW.tzinfo)
        StreakFreeze.objects.filter(pk=freeze.pk).update(purchased_at=at)
        return freeze

    def test_lists_each_freeze_when_obtained_and_when_used(self, auth_client, user):
        habit = make_habit(user, days_before(7))
        spent = self.freeze(
            user,
            1,
            status=FreezeStatus.USED,
            used_on_habit=habit,
            used_on_date=date(2026, 11, 3),
            used_at=datetime(2026, 11, 3, 20, tzinfo=NOW.tzinfo),
        )
        bonus = self.freeze(user, 2, source=FreezeSource.BONUS)
        body = auth_client.get(self.URL).json()
        assert body["count"] == 3
        assert [(row["event"], row["freeze"]) for row in body["results"]] == [
            ("used", str(spent.id)),
            ("bonus", str(bonus.id)),
            ("purchase", str(spent.id)),
        ]
        used, earned, _bought = body["results"]
        assert (used["habit"], used["date"]) == (str(habit.id), "2026-11-03")
        assert (earned["habit"], earned["date"]) == (None, None)
        assert not CoinTransaction.objects.exists()

    def test_pages_by_number(self, auth_client, user):
        for day in range(1, 13):
            self.freeze(user, day)
        first = auth_client.get(self.URL, {"page_size": 10}).json()
        last = auth_client.get(self.URL, {"page_size": 10, "page": 2}).json()
        assert (first["count"], len(first["results"]), len(last["results"])) == (12, 10, 2)
        seen = {row["freeze"] for row in first["results"] + last["results"]}
        assert len(seen) == 12
        assert auth_client.get(self.URL, {"page": 9}).status_code == 404

    def test_never_lists_the_freezes_of_another_user(self, auth_client, other_user):
        habit = make_habit(other_user, days_before(7))
        self.freeze(
            other_user,
            1,
            status=FreezeStatus.USED,
            used_on_habit=habit,
            used_on_date=date(2026, 11, 3),
        )
        assert auth_client.get(self.URL).json()["results"] == []

    def test_needs_a_session(self, client):
        assert client.get(self.URL).status_code == 401
