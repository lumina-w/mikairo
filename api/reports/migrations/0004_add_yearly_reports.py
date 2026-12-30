"""Yearly reports (R11, flow 17 decision 8): the new horizon, and `breakdown.quarters` in the
payload of the reports stored before, so every one matches the contract."""

from django.db import migrations, models


def add_quarters(apps, schema_editor):
    Report = apps.get_model("reports", "Report")
    for report in Report.objects.all().iterator():
        report.payload.setdefault("breakdown", {"weeks": [], "months": []}).setdefault(
            "quarters", []
        )
        report.save(update_fields=["payload"])


class Migration(migrations.Migration):
    dependencies = [("reports", "0003_replace_weekly_report_with_report")]

    operations = [
        migrations.AlterField(
            model_name="report",
            name="horizon",
            field=models.CharField(
                choices=[
                    ("week", "week"),
                    ("month", "month"),
                    ("quarter", "quarter"),
                    ("year", "year"),
                ],
                max_length=8,
            ),
        ),
        migrations.RunPython(add_quarters, migrations.RunPython.noop),
    ]
