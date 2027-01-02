"""Coins (R18) and streak freezes (R19)."""

from datetime import timedelta

import pytest
from django.test import override_settings

from core.time import local_today
from gamification.models import CoinReason, CoinTransaction, FreezeStatus, StreakFreeze
from gamification.selectors.transactions import REASONS_OF
from gamification.services.coins import purchase_freeze
from tracking.models import HabitLog, PeriodResult
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import log, make_habit

pytestmark = pytest.mark.django_db
PURCHASE = "/api/v1/store/streak-freezes/purchase"


@pytest.fixture
def today(user):
    return local_today(user)


@pytest.fixture
def water(user, today):
    return make_habit(user, today - timedelta(days=4), minimum=1500, target=2000)


def balance(user):
    user.refresh_from_db()
    return user.coin_balance


def goal_amounts(goal, subgoal):
    """R18: a failure deducts twice what the goal pays."""
    return {
        "approved": goal,
        "failed": -2 * goal,
        "subgoal_approved": subgoal,
        "subgoal_failed": -2 * subgoal,
    }


class TestCoins:
    def test_each_day_pays_or_deducts_once_by_result(self, user, water, today):
        log(water, today - timedelta(days=1), 2000)  # target: 6
        log(water, today - timedelta(days=2), 1500)  # minimum: 2
        evaluate_habit(water)  # the two empty days fail with an empty balance first
        evaluate_habit(water)
        assert balance(user) == 8
        assert CoinTransaction.objects.filter(user=user).count() == 2

    def test_retroactive_edit_adjusts_without_going_negative(self, user, water, today):
        entry = log(water, today - timedelta(days=1), 2000)
        evaluate_habit(water)
        assert balance(user) == 6
        HabitLog.objects.filter(id=entry.id).update(value=1000)
        evaluate_habit(water)
        assert balance(user) == 0
        reasons = sorted(CoinTransaction.objects.filter(user=user).values_list("reason", flat=True))
        assert reasons == ["adjustment", "habit_target"]
        evaluate_habit(water)  # the capped part of the penalty is not chased
        assert balance(user) == 0
        HabitLog.objects.filter(id=entry.id).update(value=2000)
        evaluate_habit(water)
        assert balance(user) == 6

    def test_wallet_and_transactions(self, auth_client, user, water, today):
        log(water, today - timedelta(days=1), 2000)
        evaluate_habit(water)
        wallet = auth_client.get("/api/v1/wallet").json()
        assert wallet == {
            "balance": 6,
            "available_freezes": 0,
            "streak_freeze_price": 100,
            "streak_freeze_max_available": 3,
            "habit_coins": {
                "daily": {"minimum": 2, "partial": 4, "target": 6, "failed": -4},
                "weekly": {"minimum": 6, "partial": 12, "target": 18, "failed": -12},
                "biweekly": {"minimum": 12, "partial": 24, "target": 36, "failed": -24},
                "monthly": {"minimum": 24, "partial": 48, "target": 72, "failed": -48},
                "quarterly": {"minimum": 72, "partial": 144, "target": 216, "failed": -144},
            },
            "goal_coins": {
                "weekly": goal_amounts(20, 6),
                "monthly": goal_amounts(100, 30),
                "quarterly": goal_amounts(300, 90),
            },
            "horizon_bonus_coins": 100,
            "focus_leave_coins": 2,
        }
        page = auth_client.get("/api/v1/wallet/transactions").json()
        assert set(page) == {"count", "next", "previous", "results"} and page["count"] == 1
        assert page["results"][0]["reason"] == "habit_target"
        assert page["results"][0]["horizon"] is None


class TestHistory:
    URL = "/api/v1/wallet/transactions"

    @pytest.fixture
    def rows(self, user, other_user):
        reasons = [
            "habit_target",
            "habit_failed",
            "goal_approved",
            "freeze_purchase",
            "goal_lock_repurchase",
            "horizon_bonus",
            "adjustment",
        ]
        for owner in (user, other_user):
            for n, reason in enumerate(reasons):
                CoinTransaction.objects.create(
                    user=owner,
                    amount=n + 1,
                    reason=reason,
                    idempotency_key=f"h-{n}",
                    balance_after=n,
                )

    def test_pages_count_every_movement_newest_first(self, auth_client, rows):
        first = auth_client.get(self.URL, {"page_size": 5}).json()
        second = auth_client.get(self.URL, {"page_size": 5, "page": 2}).json()
        assert first["count"] == 7 and len(first["results"]) == 5 and len(second["results"]) == 2
        amounts = [row["amount"] for row in first["results"] + second["results"]]
        assert amounts == [7, 6, 5, 4, 3, 2, 1]

    @pytest.mark.parametrize(
        ("kind", "amounts"),
        [("habits", [2, 1]), ("goals", [3]), ("purchases", [5, 4]), ("bonuses", [7, 6])],
    )
    def test_filters_by_kind(self, auth_client, rows, kind, amounts):
        body = auth_client.get(self.URL, {"kind": kind}).json()
        assert [row["amount"] for row in body["results"]] == amounts

    def test_every_reason_has_one_kind(self):
        reasons = [reason for group in REASONS_OF.values() for reason in group]
        assert sorted(reasons) == sorted(CoinReason.values)

    def test_an_unknown_kind_is_refused(self, auth_client):
        response = auth_client.get(self.URL, {"kind": "gifts"})
        assert response.status_code == 400 and response.json()["code"] == "validation_error"

    def test_needs_a_session(self, client):
        assert client.get(self.URL).status_code == 401


class TestPurchase:
    def test_needs_enough_coins(self, auth_client):
        response = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-00000001")
        assert response.status_code == 422 and response.json()["code"] == "insufficient_coins"

    def test_purchase_is_idempotent(self, auth_client, user):
        user.coin_balance = 250
        user.save()
        first = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-00000002")
        replay = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-00000002")
        assert first.status_code == 201 and replay.status_code == 201
        assert first.json()["wallet"]["balance"] == 150
        assert first.json()["wallet"]["available_freezes"] == 1
        assert StreakFreeze.objects.filter(user=user).count() == 1 and balance(user) == 150

    def test_requires_the_idempotency_key(self, auth_client):
        assert auth_client.post(PURCHASE).json()["code"] == "idempotency_key_required"


def test_frozen_period_earns_nothing(user, water, today):
    evaluate_habit(water)
    result = PeriodResult.objects.get(habit=water, period_start=today - timedelta(days=1))
    result.protected_by_freeze = True
    result.met_minimum = True
    result.save()
    from gamification.services.coins import settle_period

    settle_period(result)
    assert balance(user) == 0


class TestFreezeLimit:
    def test_r19_purchase_at_the_limit_charges_nothing(self, auth_client, user):
        user.coin_balance = 1000
        user.save()
        for n in range(3):
            assert (
                auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY=f"buy-limit-{n}").status_code == 201
            )
        transactions = CoinTransaction.objects.filter(user=user).count()
        response = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-limit-3")
        assert response.status_code == 422
        assert response.json()["code"] == "freeze_limit_reached"
        assert balance(user) == 700
        assert CoinTransaction.objects.filter(user=user).count() == transactions
        assert StreakFreeze.objects.filter(user=user, status=FreezeStatus.AVAILABLE).count() == 3

    def test_r19_replay_of_an_earlier_purchase_still_answers_201(self, auth_client, user):
        user.coin_balance = 1000
        user.save()
        first = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-replay-0")
        for n in range(1, 3):
            auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY=f"buy-replay-{n}")
        replay = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-replay-0")
        assert replay.status_code == 201 and replay.json() == first.json()
        assert StreakFreeze.objects.filter(user=user).count() == 3

    def test_r19_used_freezes_do_not_count(self, user):
        user.coin_balance = 1000
        user.save()
        StreakFreeze.objects.bulk_create(
            [StreakFreeze(user=user, status=FreezeStatus.USED) for _ in range(5)]
        )
        purchase_freeze(user, "k-used")
        assert StreakFreeze.objects.filter(user=user, status=FreezeStatus.AVAILABLE).count() == 1

    def test_r19_limit_follows_the_setting(self, auth_client, user):
        user.coin_balance = 1000
        user.save()
        with override_settings(STREAK_FREEZE_MAX_AVAILABLE=1):
            assert auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-set-0").status_code == 201
            refused = auth_client.post(PURCHASE, HTTP_IDEMPOTENCY_KEY="buy-set-1")
            assert refused.json()["code"] == "freeze_limit_reached"
            assert auth_client.get("/api/v1/wallet").json()["streak_freeze_max_available"] == 1
