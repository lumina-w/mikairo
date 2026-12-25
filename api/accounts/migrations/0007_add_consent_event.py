import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def backfill(apps, schema_editor):
    # The consents given before this history existed: the accepted policy and,
    # when still in force, the sensitive data consent, at their stored times.
    User = apps.get_model("accounts", "User")
    ConsentEvent = apps.get_model("accounts", "ConsentEvent")
    events = []
    for user in User.objects.exclude(privacy_accepted_at=None).iterator():
        events.append(
            ConsentEvent(
                user_id=user.id,
                kind="privacy_policy",
                given=True,
                policy_version=user.privacy_policy_version,
                created_at=user.privacy_accepted_at,
            )
        )
        if user.sensitive_data_consent_at is not None:
            events.append(
                ConsentEvent(
                    user_id=user.id,
                    kind="sensitive_data",
                    given=True,
                    created_at=user.sensitive_data_consent_at,
                )
            )
    ConsentEvent.objects.bulk_create(events, batch_size=500)


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0006_add_week_start_change"),
    ]

    operations = [
        migrations.CreateModel(
            name="ConsentEvent",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4, editable=False, primary_key=True, serialize=False
                    ),
                ),
                (
                    "kind",
                    models.CharField(
                        choices=[
                            ("privacy_policy", "privacy_policy"),
                            ("sensitive_data", "sensitive_data"),
                        ],
                        max_length=16,
                    ),
                ),
                ("given", models.BooleanField()),
                ("policy_version", models.CharField(blank=True, max_length=16)),
                ("created_at", models.DateTimeField()),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="consent_events",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["created_at"],
                "indexes": [
                    models.Index(fields=["user", "created_at"], name="consent_event_user_created")
                ],
            },
        ),
        migrations.RunPython(backfill, migrations.RunPython.noop),
    ]
