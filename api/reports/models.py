from django.conf import settings
from django.db import models

from core.models import BaseModel


class ReportHorizon(models.TextChoices):
    WEEK = "week", "week"
    MONTH = "month", "month"
    QUARTER = "quarter", "quarter"
    YEAR = "year", "year"


class Report(BaseModel):
    """A closed week, month, quarter or year of one user (R11, flow 17)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reports"
    )
    horizon = models.CharField(max_length=8, choices=ReportHorizon.choices)
    period_start = models.DateField()
    period_end = models.DateField()
    # R12 week number; null for every other horizon.
    week_number = models.PositiveSmallIntegerField(null=True, blank=True)
    payload = models.JSONField()
    generated_at = models.DateTimeField()
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-period_start"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "horizon", "period_start"], name="uniq_report_period"
            )
        ]
        indexes = [models.Index(fields=["user", "horizon", "period_end"])]
