from rest_framework import serializers

from core.serializers import HabitCoinsSerializer
from gamification.models import (
    CoinReason,
    CoinTransaction,
    FreezeSource,
    FreezeStatus,
    StreakFreeze,
)
from tracking.serializers import PeriodResultSerializer


class WalletSerializer(serializers.Serializer):
    balance = serializers.IntegerField(min_value=0)
    available_freezes = serializers.IntegerField(min_value=0)
    streak_freeze_price = serializers.IntegerField()
    streak_freeze_max_available = serializers.IntegerField()
    habit_coins = HabitCoinsSerializer()
    horizon_bonus_coins = serializers.IntegerField(min_value=0)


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


class StreakFreezeApplySerializer(serializers.Serializer):
    period_start = serializers.DateField()


class StreakFreezeAppliedSerializer(serializers.Serializer):
    period = PeriodResultSerializer()
    freeze = StreakFreezeSerializer()
    current_streak = serializers.IntegerField(min_value=0)
