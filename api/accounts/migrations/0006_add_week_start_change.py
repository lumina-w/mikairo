import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0005_rename_notify_weekly_report_to_notify_reports"),
    ]

    operations = [
        migrations.CreateModel(
            name="WeekStartChange",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                ("day", models.PositiveSmallIntegerField()),
                ("effective_on", models.DateField()),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="week_start_changes",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["effective_on"],
                "constraints": [
                    models.UniqueConstraint(
                        models.F("user"),
                        models.F("effective_on"),
                        name="uniq_week_start_change_per_day",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(("day__gte", 0), ("day__lte", 6)),
                        name="week_start_change_day_range",
                    ),
                ],
            },
        ),
    ]
