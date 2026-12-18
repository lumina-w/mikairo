from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from accounts.models import (
    DataExport,
    Locale,
    OnboardingAnswers,
    OnboardingDailyMinutes,
    OnboardingIntent,
    OnboardingObstacle,
    OnboardingTracking,
    Theme,
    User,
)
from accounts.validators import validate_timezone
from core.enums import LifeAreaKey


class UserSerializer(serializers.ModelSerializer):
    has_password = serializers.SerializerMethodField()
    sensitive_data_consent = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "display_name",
            "locale",
            "timezone",
            "week_start_day",
            "theme",
            "email_verified",
            "has_password",
            "sensitive_data_consent",
            "birth_date",
            "onboarding_completed_at",
            "notify_focus_phase_end",
            "notify_weekly_report",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_has_password(self, obj: User) -> bool:
        return obj.has_usable_password()

    def get_sensitive_data_consent(self, obj: User) -> bool:
        return obj.sensitive_data_consent_at is not None


class UserUpdateSerializer(serializers.Serializer):
    display_name = serializers.CharField(min_length=1, max_length=80, required=False)
    locale = serializers.ChoiceField(choices=Locale.choices, required=False)
    timezone = serializers.CharField(max_length=64, required=False, validators=[validate_timezone])
    week_start_day = serializers.IntegerField(min_value=0, max_value=6, required=False)
    theme = serializers.ChoiceField(choices=Theme.choices, required=False)
    sensitive_data_consent = serializers.BooleanField(required=False)
    birth_date = serializers.DateField(required=False)
    onboarding_completed = serializers.BooleanField(required=False)
    notify_focus_phase_end = serializers.BooleanField(required=False)
    notify_weekly_report = serializers.BooleanField(required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class OnboardingAnswersSerializer(serializers.ModelSerializer):
    focus_areas = serializers.ListField(
        source="focus_area_keys",
        child=serializers.ChoiceField(choices=LifeAreaKey.choices),
        min_length=1,
        max_length=3,
        allow_null=True,
    )
    updated_at = serializers.DateTimeField(read_only=True, allow_null=True)

    class Meta:
        model = OnboardingAnswers
        fields = [
            "intent",
            "focus_areas",
            "experience_level",
            "main_obstacle",
            "daily_minutes",
            "current_tracking",
            "updated_at",
        ]
        read_only_fields = fields


class OnboardingAnswersUpdateSerializer(serializers.Serializer):
    intent = serializers.ChoiceField(choices=OnboardingIntent.choices, required=False)
    focus_areas = serializers.ListField(
        source="focus_area_keys",
        child=serializers.ChoiceField(choices=LifeAreaKey.choices),
        min_length=1,
        max_length=3,
        required=False,
    )
    experience_level = serializers.IntegerField(min_value=1, max_value=10, required=False)
    main_obstacle = serializers.ChoiceField(choices=OnboardingObstacle.choices, required=False)
    daily_minutes = serializers.ChoiceField(choices=OnboardingDailyMinutes.choices, required=False)
    current_tracking = serializers.ChoiceField(choices=OnboardingTracking.choices, required=False)

    def validate_focus_areas(self, value: list[str]) -> list[str]:
        if len(set(value)) != len(value):
            raise serializers.ValidationError(_("Choose each area only once."), code="duplicate")
        return value


class AccountDeletionRequestSerializer(serializers.Serializer):
    confirm_email = serializers.EmailField()


class AccountDeletionSerializer(serializers.Serializer):
    deleted_at = serializers.DateTimeField()
    purge_after = serializers.DateTimeField()


class AccountRestoreSerializer(serializers.Serializer):
    purge_after = serializers.DateTimeField()


class DataExportSerializer(serializers.ModelSerializer):
    class Meta:
        model = DataExport
        fields = ["id", "status", "size_bytes", "created_at", "ready_at", "expires_at"]
        read_only_fields = fields


class CsrfTokenSerializer(serializers.Serializer):
    csrf_token = serializers.CharField()
