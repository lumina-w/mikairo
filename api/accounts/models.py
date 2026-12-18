import uuid
from typing import Any, ClassVar

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.contrib.postgres.fields import ArrayField
from django.db import models, transaction
from django.db.models.functions import Lower

from core.enums import LifeAreaKey
from core.models import BaseModel


class Locale(models.TextChoices):
    ES = "es", "es"
    EN = "en", "en"


class Theme(models.TextChoices):
    LIGHT = "light", "light"
    DARK = "dark", "dark"
    SYSTEM = "system", "system"


class UserManager(BaseUserManager["User"]):
    use_in_migrations = True

    @classmethod
    def normalize_email(cls, email: str | None) -> str:
        return (email or "").strip().lower()

    def _create(self, email: str, password: str | None, **extra: Any) -> "User":
        if not email:
            raise ValueError("Email is required.")
        user = self.model(email=self.normalize_email(email), **extra)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_user(self, email: str, password: str | None = None, **extra: Any) -> "User":
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(email, password, **extra)

    def create_superuser(self, email: str, password: str | None = None, **extra: Any) -> "User":
        extra["is_staff"] = True
        extra["is_superuser"] = True
        return self._create(email, password, **extra)

    def get_by_natural_key(self, username: str | None) -> "User":
        return self.get(email__iexact=self.normalize_email(username))


class User(AbstractBaseUser, PermissionsMixin):
    """Custom user from the first migration (api/docs/data-model/erd.md)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(max_length=254, unique=True)
    display_name = models.CharField(max_length=80, blank=True)
    locale = models.CharField(max_length=2, choices=Locale.choices, default=Locale.ES)
    timezone = models.CharField(max_length=64, default="UTC")
    week_start_day = models.PositiveSmallIntegerField(default=0)
    theme = models.CharField(max_length=6, choices=Theme.choices, default=Theme.SYSTEM)
    email_verified = models.BooleanField(default=False)
    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    coin_balance = models.PositiveIntegerField(default=0)
    privacy_policy_version = models.CharField(max_length=16, blank=True)
    privacy_accepted_at = models.DateTimeField(null=True, blank=True)
    sensitive_data_consent_at = models.DateTimeField(null=True, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    last_period_evaluation_at = models.DateTimeField(null=True, blank=True)
    onboarding_completed_at = models.DateTimeField(null=True, blank=True)
    notify_focus_phase_end = models.BooleanField(default=True)
    notify_weekly_report = models.BooleanField(default=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    purge_after = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS: ClassVar[list[str]] = []

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("email"), name="uniq_user_email_ci"),
            models.CheckConstraint(
                condition=models.Q(week_start_day__gte=0, week_start_day__lte=6),
                name="user_week_start_day_range",
            ),
        ]
        # The internal commercial API pages accounts by (updated_at, id)
        # (LW-STD-IPI IPI-API-08); without it every page sorts the whole table.
        indexes = [
            models.Index(fields=["updated_at", "id"], name="user_updated_at_id_idx"),
        ]

    def __str__(self) -> str:
        return self.email

    def save(self, *args: Any, **kwargs: Any) -> None:
        self.email = (self.email or "").strip().lower()
        # Signal receivers (the commercial outbox) write in the same transaction.
        with transaction.atomic():
            super().save(*args, **kwargs)


class ExportStatus(models.TextChoices):
    PENDING = "pending", "pending"
    READY = "ready", "ready"
    FAILED = "failed", "failed"
    EXPIRED = "expired", "expired"


class DataExport(BaseModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="exports")
    status = models.CharField(
        max_length=8, choices=ExportStatus.choices, default=ExportStatus.PENDING
    )
    file_path = models.CharField(max_length=500, blank=True)
    size_bytes = models.PositiveBigIntegerField(null=True, blank=True)
    ready_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]


class OnboardingIntent(models.TextChoices):
    BUILD = "build", "build"
    QUIT = "quit", "quit"
    BOTH = "both", "both"


class OnboardingObstacle(models.TextChoices):
    TIME = "time", "time"
    MOTIVATION = "motivation", "motivation"
    FORGETTING = "forgetting", "forgetting"
    CONSISTENCY = "consistency", "consistency"


class OnboardingDailyMinutes(models.TextChoices):
    FIVE = "5", "5"
    FIFTEEN = "15", "15"
    THIRTY = "30", "30"
    SIXTY_PLUS = "60_plus", "60_plus"


class OnboardingTracking(models.TextChoices):
    NONE = "none", "none"
    PAPER = "paper", "paper"
    OTHER_APP = "other_app", "other_app"


class OnboardingAnswers(BaseModel):
    """The six profiling answers of the onboarding (flow 03); null until answered."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="onboarding_answers")
    intent = models.CharField(max_length=5, choices=OnboardingIntent.choices, null=True)
    focus_area_keys = ArrayField(
        models.CharField(max_length=16, choices=LifeAreaKey.choices), size=3, null=True
    )
    experience_level = models.PositiveSmallIntegerField(null=True)
    main_obstacle = models.CharField(max_length=12, choices=OnboardingObstacle.choices, null=True)
    daily_minutes = models.CharField(
        max_length=8, choices=OnboardingDailyMinutes.choices, null=True
    )
    current_tracking = models.CharField(
        max_length=10, choices=OnboardingTracking.choices, null=True
    )

    ANSWER_FIELDS: ClassVar[tuple[str, ...]] = (
        "intent",
        "focus_area_keys",
        "experience_level",
        "main_obstacle",
        "daily_minutes",
        "current_tracking",
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(experience_level__gte=1, experience_level__lte=10)
                | models.Q(experience_level__isnull=True),
                name="onboarding_experience_range",
            ),
        ]

    def is_complete(self) -> bool:
        return all(getattr(self, name) is not None for name in self.ANSWER_FIELDS)
