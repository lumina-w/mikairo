from django.conf import settings
from django.db import migrations, models

# Goals so far are test data: the first counted day is the later of the period's
# start and the creation day in the user's timezone; the earliest reading of each
# metric is its starting value; every reading takes a change_seq to be pulled.
BACKFILL = """
UPDATE goals_goal AS g
SET first_day = GREATEST(g.period_start, (g.created_at AT TIME ZONE u.timezone)::date)
FROM accounts_user AS u
WHERE u.id = g.user_id;

UPDATE goals_metricreading AS r
SET is_start = TRUE
WHERE r.id = (
    SELECT first.id FROM goals_metricreading AS first
    WHERE first.metric_id = r.metric_id
    ORDER BY first.local_date, first.created_at
    LIMIT 1
);

UPDATE goals_metricreading SET change_seq = nextval('kairo_change_seq');
"""


class Migration(migrations.Migration):

    dependencies = [
        ("goals", "0001_create_goals"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AlterModelOptions(
            name="metricreading",
            options={"ordering": ["local_date", "-is_start", "created_at"]},
        ),
        migrations.AddField(
            model_name="goal",
            name="coins",
            field=models.IntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="goal",
            name="first_day",
            field=models.DateField(null=True),
        ),
        migrations.AddField(
            model_name="metricreading",
            name="change_seq",
            field=models.BigIntegerField(db_index=True, default=0, editable=False),
        ),
        migrations.AddField(
            model_name="metricreading",
            name="is_start",
            field=models.BooleanField(default=False),
        ),
        migrations.RunSQL(BACKFILL, migrations.RunSQL.noop),
        migrations.AlterField(
            model_name="goal",
            name="first_day",
            field=models.DateField(),
        ),
        migrations.AddConstraint(
            model_name="metricreading",
            constraint=models.UniqueConstraint(
                models.F("metric"),
                models.F("local_date"),
                condition=models.Q(("is_start", False)),
                name="uniq_metric_reading_per_day",
            ),
        ),
        migrations.AddConstraint(
            model_name="metricreading",
            constraint=models.UniqueConstraint(
                models.F("metric"),
                condition=models.Q(("is_start", True)),
                name="uniq_metric_start_reading",
            ),
        ),
    ]
