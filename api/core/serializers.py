from rest_framework import serializers

from core import enums


class HealthSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ok"])


class LimitsSerializer(serializers.Serializer):
    habits_max = serializers.IntegerField()
    subcategories_max = serializers.IntegerField()
    labels_max = serializers.IntegerField()
    habit_title_max = serializers.IntegerField()
    habit_description_max = serializers.IntegerField()
    note_max = serializers.IntegerField()
    reminders_per_habit_max = serializers.IntegerField()
    sync_max_operations = serializers.IntegerField()


class CoinAmountsSerializer(serializers.Serializer):
    """Coins of one closed period by result (flow 19 decision 1)."""

    minimum = serializers.IntegerField(min_value=0)
    partial = serializers.IntegerField(min_value=0)  # type: ignore[assignment]
    target = serializers.IntegerField(min_value=0)
    failed = serializers.IntegerField(max_value=0)


class HabitCoinsSerializer(serializers.Serializer):
    daily = CoinAmountsSerializer()
    weekly = CoinAmountsSerializer()
    biweekly = CoinAmountsSerializer()
    monthly = CoinAmountsSerializer()
    quarterly = CoinAmountsSerializer()


class GamificationSettingsSerializer(serializers.Serializer):
    habit_coins = HabitCoinsSerializer()
    horizon_bonus_coins = serializers.IntegerField(min_value=0)
    streak_freeze_price = serializers.IntegerField()
    streak_freeze_window_hours = serializers.IntegerField()
    streak_freeze_max_available = serializers.IntegerField()


class MilestoneThresholdsSerializer(serializers.Serializer):
    """R9: the thresholds of each milestone unit (flow 18)."""

    days = serializers.ListField(child=serializers.IntegerField(min_value=1))
    weeks = serializers.ListField(child=serializers.IntegerField(min_value=1))
    months = serializers.ListField(child=serializers.IntegerField(min_value=1))


class ProductLinksSerializer(serializers.Serializer):
    """The guide and legal pages of one locale."""

    guide = serializers.URLField()
    terms = serializers.URLField()
    privacy = serializers.URLField()
    data_protection = serializers.URLField()


class LocaleLinksSerializer(serializers.Serializer):
    es = ProductLinksSerializer()
    en = ProductLinksSerializer()


class EnumsSerializer(serializers.Serializer):
    units = serializers.ListField(child=serializers.ChoiceField(choices=enums.MeasureUnit.choices))
    frequencies = serializers.ListField(
        child=serializers.ChoiceField(choices=enums.Frequency.choices)
    )
    habit_kinds = serializers.ListField(
        child=serializers.ChoiceField(choices=enums.HabitKind.choices)
    )
    link_types = serializers.ListField(
        child=serializers.ChoiceField(choices=enums.LinkType.choices)
    )
    milestone_thresholds = MilestoneThresholdsSerializer()
    locales = serializers.ListField(
        child=serializers.ChoiceField(choices=[("es", "es"), ("en", "en")])
    )
    themes = serializers.ListField(
        child=serializers.ChoiceField(
            choices=[("light", "light"), ("dark", "dark"), ("system", "system")]
        )
    )
    notification_types = serializers.ListField(
        child=serializers.ChoiceField(choices=enums.NotificationType.choices)
    )
    limits = LimitsSerializer()
    gamification = GamificationSettingsSerializer()
    privacy_policy_version = serializers.CharField(min_length=1)
    links = LocaleLinksSerializer()
    support_email = serializers.CharField(allow_blank=True)
    currencies = serializers.ListField(
        child=serializers.ChoiceField(choices=enums.Currency.choices)
    )
    moments = serializers.ListField(child=serializers.ChoiceField(choices=enums.Moment.choices))
