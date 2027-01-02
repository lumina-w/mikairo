import copy
from datetime import UTC, date, datetime, timedelta
from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from notifications.models import Notification
from reports.models import Report
from reports.services import recalculation
from reports.services.reports import generate, mark_read
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import log, make_habit

pytestmark = pytest.mark.django_db

MONTH = date(2026, 11, 1)
NOW = datetime(2026, 12, 1, 15, 0, tzinfo=UTC)


@pytest.fixture
def stored(user):
    """A month as it was stored before `required`, already read; 27 of 30 days met."""
    user.timezone = "America/Bogota"
    user.save(update_fields=["timezone"])
    habit = make_habit(user, MONTH)
    for n in range(27):
        log(habit, MONTH + timedelta(days=n), 1500)
    evaluate_habit(habit, NOW)
    report = mark_read(generate(user, "month", MONTH, NOW))
    for line in report.payload["habits"]:
        del line["required"]
    report.save(update_fields=["payload"])
    return report


def run(*args):
    out = StringIO()
    call_command("recalculate_reports", *args, stdout=out)
    return out.getvalue()


def test_the_preview_saves_nothing(stored):
    before = Report.objects.filter(pk=stored.pk).values().get()
    out = run()
    assert "same: 1" in out and "habits without required: 1" in out
    assert "still without it in mode required: 0" in out and "Nothing was saved." in out
    assert Report.objects.filter(pk=stored.pk).values().get() == before


def test_required_fills_only_the_missing_field(stored):
    notices = Notification.objects.count()
    # A figure that today's results would not give stays as it was told.
    stored.payload["summary"]["coins"] = 999
    stored.save(update_fields=["payload"])
    before = copy.deepcopy(stored.payload)
    assert "summary coins: 999 ->" in run()
    assert "Saved 1 of 1" in run("--apply", "required")
    after = Report.objects.get(pk=stored.pk)
    assert after.payload["habits"][0].pop("required") == 27
    assert after.payload == before
    assert (after.read_at, after.generated_at) == (stored.read_at, stored.generated_at)
    assert Notification.objects.count() == notices
    assert "Saved 0 of 1" in run("--apply", "required")


def test_all_saves_the_rebuilt_report_and_keeps_it_read(stored):
    notices = Notification.objects.count()
    stored.payload["summary"]["coins"] = 999
    stored.save(update_fields=["payload"])
    run("--apply", "all")
    after = Report.objects.get(pk=stored.pk)
    assert after.payload["summary"]["coins"] != 999
    assert after.payload["habits"][0]["required"] == 27
    assert after.read_at == stored.read_at and after.generated_at > stored.generated_at
    assert Notification.objects.count() == notices


def test_a_line_that_no_longer_agrees_keeps_no_mark(stored):
    """Its figures were judged by another rule: a mark would contradict the result it tells."""
    stored.payload["habits"][0]["result"] = "failed"
    stored.save(update_fields=["payload"])
    assert recalculation.compare(stored).unfilled == 1
    recalculation.apply(stored.pk, recalculation.REQUIRED)
    assert Report.objects.get(pk=stored.pk).payload["habits"][0]["required"] is None


def test_a_report_without_habits_is_kept(stored):
    from habits.models import Habit

    Habit.objects.filter(user=stored.user).update(start_date=date(2027, 1, 1))
    assert recalculation.compare(stored).skipped == "no habits"
    assert recalculation.apply(stored.pk, recalculation.ALL) is False
    assert Report.objects.filter(pk=stored.pk).exists()


def test_one_user_only(stored, other_user):
    assert "Reports: 0" in run("--user", str(other_user.pk))
    assert "Reports: 1" in run("--user", str(stored.user_id))
    with pytest.raises(CommandError):
        run("--user", "nobody")
