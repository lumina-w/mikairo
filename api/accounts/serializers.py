from datetime import date
from typing import Any

from django.urls import reverse
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from accounts.models import (
    DataExport,
    ExportStatus,
    Locale,
    OnboardingAnswers,
    OnboardingDailyMinutes,
    OnboardingIntent,
    OnboardingObstacle,
    OnboardingTracking,
    Theme,
    User,
)
from accounts.services.consent import policy_is_current
from accounts.services.email_change import pending_email
from accounts.validators import validate_timezone
from core.enums import LifeAreaKey


class WeekStartSerializer(serializers.Serializer):
    """From `effective_on` on, weeks start on `day` (0 = Monday)."""

    effective_on = serializers.DateField()
    day = serializers.IntegerField(min_value=0, max_value=6)


class UserSerializer(serializers.ModelSerializer):
    has_password = serializers.SerializerMethodField()
    week_starts = serializers.SerializerMethodField()
    sensitive_data_consent = serializers.SerializerMethodField()
    privacy_policy_current = serializers.SerializerMethodField()
    pending_email = serializers.SerializerMethodField()
    photo_url = serializers.SerializerMethodField()
    default_focus_preset = serializers.UUIDField(source="default_focus_preset_id", allow_null=True)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "pending_email",
            "display_name",
            "photo_url",
            "locale",
            "timezone",
            "week_start_day",
            "week_starts",
            "theme",
            "email_verified",
            "has_password",
            "sensitive_data_consent",
            "privacy_policy_version",
            "privacy_policy_current",
            "birth_date",
            "google_profile_fields",
            "onboarding_completed_at",
            "notify_focus_phase_end",
            "notify_reports",
            "default_focus_preset",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(WeekStartSerializer(many=True))
    def get_week_starts(self, obj: User) -> list[dict[str, Any]]:
        """The week start history, oldest first; the last one may still be
        pending (flow 04, decision 3). Empty until the first change."""
        return [
            {"effective_on": effective_on, "day": day}
            for effective_on, day in obj.weeks.changes
            if effective_on != date.min
        ]

    @extend_schema_field(serializers.EmailField(allow_null=True))
    def get_pending_email(self, obj: User) -> str | None:
        return pending_email(obj)

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_photo_url(self, obj: User) -> str | None:
        """Changes with every upload, so the browser never shows the previous photo."""
        if obj.photo_updated_at is None:
            return None
        return f"{reverse('me-photo')}?v={int(obj.photo_updated_at.timestamp() * 1000)}"

    def get_has_password(self, obj: User) -> bool:
        return obj.has_usable_password()

    def get_sensitive_data_consent(self, obj: User) -> bool:
        return obj.sensitive_data_consent_at is not None

    def get_privacy_policy_current(self, obj: User) -> bool:
        """Whether the accepted version is the one in force; when false the PWA
        asks to accept the new policy before anything else (flow 05)."""
        return policy_is_current(obj)


class PrivacyAcceptanceSerializer(serializers.Serializer):
    version = serializers.CharField(max_length=16)


class EmailChangeRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)


class EmailChangeConfirmSerializer(serializers.Serializer):
    key = serializers.CharField(max_length=128)


class ProfilePhotoSerializer(serializers.Serializer):
    photo = serializers.FileField()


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
    notify_reports = serializers.BooleanField(required=False)
    default_focus_preset = serializers.UUIDField(required=False, allow_null=True)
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

    def to_representation(self, instance: DataExport) -> dict:
        data = super().to_representation(instance)
        # A ready archive past its link lifetime is gone, even before a job marks it.
        if (
            instance.status == ExportStatus.READY
            and instance.expires_at
            and instance.expires_at <= timezone.now()
        ):
            data["status"] = ExportStatus.EXPIRED
        return data


class CsrfTokenSerializer(serializers.Serializer):
    csrf_token = serializers.CharField()
