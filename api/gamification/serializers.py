from rest_framework import serializers

from core.serializers import HabitCoinsSerializer
from gamification.models import (
    CoinReason,
    CoinTransaction,
    FreezeEvent,
    FreezeRefusal,
    FreezeSource,
    FreezeStatus,
    StreakFreeze,
    TransactionKind,
)


class GoalCoinAmountsSerializer(serializers.Serializer):
    approved = serializers.IntegerField()
    failed = serializers.IntegerField()
    subgoal_approved = serializers.IntegerField()
    subgoal_failed = serializers.IntegerField()


class GoalCoinsSerializer(serializers.Serializer):
    weekly = GoalCoinAmountsSerializer()
    monthly = GoalCoinAmountsSerializer()
    quarterly = GoalCoinAmountsSerializer()


class WalletSerializer(serializers.Serializer):
    balance = serializers.IntegerField(min_value=0)
    available_freezes = serializers.IntegerField(min_value=0)
    streak_freeze_price = serializers.IntegerField()
    streak_freeze_max_available = serializers.IntegerField()
    habit_coins = HabitCoinsSerializer()
    goal_coins = GoalCoinsSerializer()
    horizon_bonus_coins = serializers.IntegerField(min_value=0)
    focus_leave_coins = serializers.IntegerField(min_value=0)


class CoinTransactionSerializer(serializers.ModelSerializer):
    reason = serializers.ChoiceField(choices=CoinReason.choices)
    habit = serializers.UUIDField(source="habit_id", allow_null=True)
    period_start = serializers.DateField(allow_null=True)
    goal = serializers.UUIDField(source="goal_id", allow_null=True)
    streak_freeze = serializers.UUIDField(source="streak_freeze_id", allow_null=True)
    horizon = serializers.UUIDField(source="horizon_id", allow_null=True)
    balance_after = serializers.IntegerField(min_value=0)

    class Meta:
        model = CoinTransaction
        fields = [
            "id",
            "amount",
            "reason",
            "habit",
            "period_start",
            "goal",
            "streak_freeze",
            "horizon",
            "balance_after",
            "created_at",
        ]
        read_only_fields = fields


class TransactionQuerySerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=TransactionKind.choices, required=False)


class StreakFreezeSerializer(serializers.ModelSerializer):
    status = serializers.ChoiceField(choices=FreezeStatus.choices)
    source = serializers.ChoiceField(choices=FreezeSource.choices)  # type: ignore[assignment]
    used_on_habit = serializers.UUIDField(source="used_on_habit_id", allow_null=True)
    used_on_date = serializers.DateField(allow_null=True)
    used_at = serializers.DateTimeField(allow_null=True)

    class Meta:
        model = StreakFreeze
        fields = [
            "id",
            "status",
            "source",
            "purchased_at",
            "used_on_habit",
            "used_on_date",
            "used_at",
        ]
        read_only_fields = fields


class StreakFreezePurchaseSerializer(serializers.Serializer):
    freeze = StreakFreezeSerializer()
    wallet = WalletSerializer()


class StreakFreezeEventSerializer(serializers.Serializer):
    freeze = serializers.UUIDField()
    event = serializers.ChoiceField(choices=FreezeEvent.choices)
    occurred_at = serializers.DateTimeField()
    habit = serializers.UUIDField(allow_null=True)
    date = serializers.DateField(allow_null=True)


class FreezeOptionSerializer(serializers.Serializer):
    habit = serializers.UUIDField(source="habit.id")
    title = serializers.CharField(source="habit.title")
    can_protect = serializers.BooleanField()
    reason = serializers.ChoiceField(choices=FreezeRefusal.choices, allow_null=True)


class FreezeDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    closes_at = serializers.DateTimeField()
    habits = FreezeOptionSerializer(source="options", many=True)


class StreakFreezeApplySerializer(serializers.Serializer):
    period_start = serializers.DateField()


class StreakFreezeAppliedSerializer(serializers.Serializer):
    freeze = StreakFreezeSerializer()
    current_streak = serializers.IntegerField(min_value=0)
