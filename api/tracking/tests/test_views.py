"""Today, Week and Calendar views (R3, R4, R5, R8, R10, R12)."""

import uuid
from datetime import UTC, date, datetime, timedelta
from unittest import mock

import pytest

from core.periods import week_start
from core.time import local_today
from habits.models import Habit, HabitArchivedRange
from tracking.models import PeriodResult
from tracking.selectors.views import (
    day_status,
    load,
    month_view,
    today_view,
    trend_view,
    week_view,
)
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import log, make_habit

pytestmark = pytest.mark.django_db


@pytest.fixture
def today(user):
    return local_today(user)


@pytest.fixture
def water(user, today):
    return make_habit(user, today - timedelta(days=6), minimum=1500, target=2000)


def test_today_lists_progress_summary_and_counts(auth_client, user, water, today):
    log(water, today, 1000)
    quit_ = make_habit(user, today - timedelta(days=3), kind="negative", unit="times")
    log(quit_, today - timedelta(days=1), 1)
    evaluate_habit(water)
    evaluate_habit(quit_)
    body = auth_client.get("/api/v1/today").json()
    assert body["date"] == str(today)
    assert body["week"]["start"] == str(week_start(today, user.week_start_day))
    lines = {line["habit"]["id"]: line for line in body["habits"]}
    water_line = lines[str(water.id)]
    assert water_line["today"]["total_value"] == 1000 and water_line["today"]["logs_count"] == 1
    assert water_line["period"]["minimum"] == 1500 and not water_line["period"]["met_minimum"]
    assert lines[str(quit_.id)]["period"]["at_risk"] is True
    # A quit habit with nothing logged today is within its limit so far.
    assert body["summary"]["due"] == 2 and body["summary"]["met"] == 1
    # Two clean days, each at the target of the quit habit: minimum and target coins.
    # Two clean days at the target (6 each) and a relapse (-4), flow 19.
    assert body["wallet"] == {"balance": 8, "available_freezes": 0}
    assert body["unread_notifications"] == 0 and body["calendar_blocks"] == []


def test_today_carries_what_the_log_sheet_needs(auth_client, user, today):
    habit = make_habit(
        user,
        today - timedelta(days=2),
        repeatable=True,
        serving=250,
        moments=["morning", "evening"],
        extra_unit="times",
    )
    line = auth_client.get("/api/v1/today").json()["habits"][0]["habit"]
    assert line["id"] == str(habit.id)
    assert {
        k: line[k] for k in ("repeatable", "serving", "moments", "extra_unit", "times_per_period")
    } == {
        "repeatable": True,
        "serving": 250,
        "moments": ["morning", "evening"],
        "times_per_period": None,
        "extra_unit": "times",
    }
    assert line["follows_calendar"] is False
    assert line["currency"] is None
    assert line["start_date"] == str(today - timedelta(days=2))


def test_r8_today_never_lists_archived_habits(auth_client, user, water, today):
    archived = make_habit(user, today - timedelta(days=2))
    Habit.objects.filter(id=archived.id).update(status="archived")
    body = auth_client.get("/api/v1/today").json()
    assert [line["habit"]["id"] for line in body["habits"]] == [str(water.id)]
    assert [line["priority"] for line in body["habits"]] == [1]


@pytest.mark.parametrize(("weekday", "days_ahead"), [(1, 6), (6, 1), (7, 1)])
def test_today_goes_up_to_the_end_of_the_week_or_tomorrow(auth_client, user, weekday, days_ahead):
    monday = user.weeks.start(local_today(user))
    today = monday + timedelta(days=weekday - 1)
    with mock.patch("tracking.view_views.local_today", return_value=today):
        last, later = (
            auth_client.get("/api/v1/today", {"date": str(today + timedelta(days=ahead))})
            for ahead in (days_ahead, days_ahead + 1)
        )
    assert (last.status_code, later.status_code) == (200, 400)
    assert last.json()["date"] == str(today + timedelta(days=days_ahead))


def test_a_habit_to_quit_is_not_met_on_a_day_to_come(user, today):
    make_habit(user, today, kind="negative", minimum=3, target=1)
    now, later = (today_view(user, today + timedelta(days=ahead)) for ahead in (0, 1))
    assert (now["summary"]["met"], now["habits"][0]["period"]["met_target"]) == (1, True)
    assert (later["summary"]["due"], later["summary"]["met"]) == (1, 0)
    assert later["habits"][0]["period"]["met_target"] is False


def test_r4_a_counted_habit_to_quit_stays_in_today(user, today):
    habit = make_habit(
        user,
        today - timedelta(days=14),
        kind="negative",
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=3,
        minimum=3,
        target=1,
    )

    def summary(day):
        body = today_view(user, day)
        assert body["habits"][0]["is_due_today"] is True
        return body["summary"]["due"], body["summary"]["met"]

    assert summary(today) == (1, 1)
    assert summary(today + timedelta(days=1)) == (1, 0)
    log(habit, today, 2)
    assert summary(today) == (1, 1)
    log(habit, today, 5)
    assert summary(today) == (1, 0)


def test_at_risk_after_most_of_the_period(user, water, today):
    from core.time import local_midnight

    late = local_midnight(user, today) + timedelta(hours=20)
    early = local_midnight(user, today) + timedelta(hours=8)
    assert today_view(user, today, late)["summary"]["at_risk"] == 1
    assert today_view(user, today, early)["summary"]["at_risk"] == 0


def test_a_habit_to_quit_waits_for_its_log_today(user, today):
    """R4: no log counts as 0 once the day closes; today it is still pending."""
    habit = make_habit(user, today - timedelta(days=2), kind="negative", minimum=2, target=0)

    def status(day):
        return day_status(load([habit], today - timedelta(days=2), today)[habit.id], day, today)

    assert status(today - timedelta(days=1)) == "target"
    assert status(today) == "pending"
    log(habit, today, 0)
    assert status(today) == "target"
    log(habit, today, 3)
    assert status(today) == "failed"


def test_day_statuses(user, water, today):
    log(water, today - timedelta(days=1), 2000)
    log(water, today - timedelta(days=2), 500)
    log(water, today - timedelta(days=4), 1500)
    log(water, today - timedelta(days=5), 1700)
    evaluate_habit(water)
    data = load([water], today - timedelta(days=7), today + timedelta(days=1))[water.id]
    status = {n: day_status(data, today - timedelta(days=n), today) for n in range(-1, 8)}
    assert (status[1], status[2], status[3]) == ("target", "failed", "failed")
    assert (status[4], status[5]) == ("minimum", "partial")
    assert status[0] == "pending" and status[-1] == "pending" and status[7] == "not_due"
    PeriodResult.objects.filter(habit=water, period_start=today - timedelta(days=3)).update(
        protected_by_freeze=True
    )
    data = load([water], today - timedelta(days=7), today)[water.id]
    assert day_status(data, today - timedelta(days=3), today) == "protected"


def test_week_view(auth_client, user, water, today):
    start = week_start(today, user.week_start_day)
    weekly = make_habit(
        user,
        start - timedelta(days=7),
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=3,
        minimum=1500,
    )
    log(weekly, start, 2000)
    body = auth_client.get("/api/v1/week").json()
    assert body["days"][0] == str(start) and len(body["days"]) == 7
    rows = {row["habit"]["id"]: row for row in body["habits"]}
    assert {c["status"] for c in rows[str(weekly.id)]["cells"]} <= {"logged", "empty"}
    assert rows[str(weekly.id)]["counters"]["total_value"] == 2000
    assert body["report_available"] is False
    bad = auth_client.get("/api/v1/week", {"start": str(start + timedelta(days=1))})
    assert bad.status_code == 400


def test_week_counters_daily(user, today):
    start = week_start(today, user.week_start_day) - timedelta(days=7)
    # The shared `water` habit starts six days ago, so on the last day of a
    # week it does not exist yet in the previous week; start this one earlier.
    habit = make_habit(user, start - timedelta(days=7), minimum=1500, target=2000)
    for n in range(7):
        log(habit, start + timedelta(days=n), 2000)
    row = next(r for r in week_view(user, start)["habits"] if r["habit"]["id"] == habit.id)
    counters = row["counters"]
    assert counters["met_days"] == counters["due_days"] and counters["met_minimum"]


def test_month_view(auth_client, user, water, today):
    log(water, today - timedelta(days=1), 2000)
    evaluate_habit(water)
    body = auth_client.get("/api/v1/calendar/month", {"year": today.year, "month": today.month})
    assert body.status_code == 200
    days = {d["date"]: d for d in body.json()["days"]}
    if str(today - timedelta(days=1)) in days:
        yesterday = days[str(today - timedelta(days=1))]
        assert yesterday["met"] == 1 and yesterday["completion_rate"] == 1.0
    assert auth_client.get("/api/v1/calendar/month", {"year": 2019, "month": 1}).status_code == 400


def test_month_rates_only_closed_days(user, water, today):
    month = month_view(user, today.year, today.month)
    current = next(d for d in month["days"] if d["date"] == today)
    assert current["completion_rate"] is None and current["due"] == 1


def test_calendar_day_and_isolation(auth_client, user, other_user, water, today):
    log(water, today, 1000)
    theirs = make_habit(other_user, today)
    log(theirs, today, 1000)
    body = auth_client.get(f"/api/v1/calendar/days/{today}").json()
    assert [h["habit"]["id"] for h in body["habits"]] == [str(water.id)]
    assert len(body["habits"][0]["logs"]) == 1 and body["events"] == []
    assert auth_client.get("/api/v1/calendar/days/2026-13-01").status_code == 404


def test_views_require_a_session(api_client):
    assert api_client.get("/api/v1/today").status_code == 401


def test_linked_block_in_progress_has_priority(user, today):
    from integrations.models import (
        CalendarConnection,
        CalendarEventInstance,
        CalendarEventSeries,
        CalendarSource,
    )

    connection = CalendarConnection.objects.create(user=user, access_token="x")
    source = CalendarSource.objects.create(
        user=user, connection=connection, external_id="c", name="W", included=True
    )
    series = CalendarEventSeries.objects.create(
        user=user, source=source, external_id="s", title="Deep"
    )
    linked = make_habit(user, today - timedelta(days=1), unit="minutes", minimum=60)
    Habit.objects.filter(id=linked.id).update(link_type="calendar", calendar_series_id=series.id)
    make_habit(user, today - timedelta(days=1))
    now = datetime.now(UTC)
    CalendarEventInstance.objects.create(
        user=user,
        series=series,
        external_id=str(uuid.uuid4()),
        start_at=now - timedelta(minutes=5),
        end_at=now + timedelta(minutes=55),
    )
    with mock.patch("tracking.selectors.views.local_today", return_value=today):
        body = today_view(user, today, now)
    assert body["habits"][0]["habit"]["id"] == linked.id and body["habits"][0]["priority"] == 0
    assert body["calendar_blocks"][0]["in_progress"] is True


def test_r12_today_week_days_match_the_calendar_month(auth_client, user, water, today):
    from core.periods import week_start

    log(water, today - timedelta(days=1), 2000)
    evaluate_habit(water)
    body = auth_client.get("/api/v1/today").json()
    first = week_start(today, user.week_start_day)
    assert [d["date"] for d in body["week_days"]] == [
        str(first + timedelta(days=n)) for n in range(7)
    ]
    month = {}
    for day in {first, first + timedelta(days=6)}:
        listing = auth_client.get("/api/v1/calendar/month", {"year": day.year, "month": day.month})
        month.update({d["date"]: d for d in listing.json()["days"]})
    for item in body["week_days"]:
        assert set(item) == {"date", "due", "met", "completion_rate"}
        expected = month[item["date"]]
        assert (item["due"], item["met"], item["completion_rate"]) == (
            expected["due"],
            expected["met"],
            expected["completion_rate"],
        )
    future = [d for d in body["week_days"] if d["date"] > str(today)]
    assert all(d["met"] == 0 for d in future)


def test_month_gives_the_status_of_each_habit_on_each_day(user, other_user, water, today):
    make_habit(other_user, today)
    month = month_view(user, today.year, today.month)
    row = next(iter(month["habits"]))
    assert [r["habit"]["id"] for r in month["habits"]] == [water.id]
    assert len(row["statuses"]) == len(month["days"])
    assert row["statuses"][today.day - 1] == "pending"
    for day, status in zip(month["days"], row["statuses"], strict=True):
        assert day["due"] == (status != "not_due")


def test_day_habit_gives_the_line_of_today(auth_client, user, water, today):
    log(water, today, 500)
    body = auth_client.get(f"/api/v1/calendar/days/{today}/habits/{water.id}")
    assert body.status_code == 200
    assert body.json() == auth_client.get("/api/v1/today").json()["habits"][0]


def test_day_habit_includes_archived_habits(auth_client, water, today):
    from habits.services.habits import archive_habit

    log(water, today - timedelta(days=1), 2000)
    archive_habit(water)
    path = f"/api/v1/calendar/days/{today - timedelta(days=1)}/habits/{water.id}"
    body = auth_client.get(path).json()
    assert body["habit"]["status"] == "archived"
    assert body["today"]["total_value"] == 2000


def test_day_habit_not_found_isolation_and_reach(auth_client, api_client, other_user, water, today):
    theirs = make_habit(other_user, today - timedelta(days=3))
    path = "/api/v1/calendar/days/{}/habits/{}"
    assert auth_client.get(path.format(today, theirs.id)).status_code == 404
    before = water.start_date - timedelta(days=1)
    assert auth_client.get(path.format(before, water.id)).status_code == 404
    late = today + timedelta(days=8)
    assert auth_client.get(path.format(late, water.id)).status_code == 400


def test_day_habit_and_trend_require_a_session(api_client, today):
    assert api_client.get(f"/api/v1/calendar/days/{today}/habits/{uuid.uuid4()}").status_code == 401
    assert api_client.get("/api/v1/calendar/trend", {"period": "week"}).status_code == 401


def test_trend_compares_the_same_days_of_the_week_before(user, other_user):
    make_habit(other_user, date(2026, 11, 2))
    habit = make_habit(user, date(2026, 11, 2), minimum=1500, target=2000)
    # Monday and Tuesday of each week met, and the Friday before, which is out of the comparison.
    for day in (2, 3, 6, 9, 10):
        log(habit, date(2026, 11, day), 2000)
    now = datetime(2026, 11, 11, 17, tzinfo=UTC)  # a Wednesday
    trend = trend_view(user, "weekly", date(2026, 11, 11), now)
    assert len(trend["periods"]) == 8
    assert trend["periods"][-1] == {"start": date(2026, 11, 9), "end": date(2026, 11, 15)}
    assert trend["comparison"] == {"start": date(2026, 11, 2), "end": date(2026, 11, 4)}
    (row,) = trend["habits"]
    assert row["habit"]["id"] == habit.id
    assert row["counts"][-1] == {"met": 2, "closed": 2}  # today is pending
    assert row["counts"][-2] == {"met": 3, "closed": 7}
    assert row["counts"][0] == {"met": 0, "closed": 0}  # before the habit
    assert row["comparison"] == {"met": 2, "closed": 3}


def test_trend_compares_a_closed_month_with_the_whole_one_before(user):
    habit = make_habit(user, date(2026, 9, 1), minimum=1500)
    log(habit, date(2026, 9, 30), 2000)
    now = datetime(2026, 11, 11, 17, tzinfo=UTC)
    trend = trend_view(user, "monthly", date(2026, 10, 5), now)
    assert len(trend["periods"]) == 6
    assert trend["comparison"] == {"start": date(2026, 9, 1), "end": date(2026, 9, 30)}
    assert trend["habits"][0]["comparison"] == {"met": 1, "closed": 30}


def test_trend_rejects_a_bad_period_and_a_date_out_of_reach(auth_client, today):
    path = "/api/v1/calendar/trend"
    assert auth_client.get(path, {"period": "month"}).status_code == 200
    assert auth_client.get(path).status_code == 400
    assert auth_client.get(path, {"period": "day"}).status_code == 400
    for day in ("2019-12-31", today + timedelta(days=40)):
        assert auth_client.get(path, {"period": "month", "date": day}).status_code == 400


# Wednesday 11 November 2026; the week before went from Monday 2 to Sunday 8.
WEDNESDAY = datetime(2026, 11, 11, 17, tzinfo=UTC)


def _counters(user, start):
    (row,) = week_view(user, start, WEDNESDAY)["habits"]
    return row["counters"]


def test_r3_times_of_a_week_count_once_it_closes(user):
    habit = make_habit(
        user, date(2026, 10, 26), frequency="weekly", schedule_days=[1, 2, 3, 4], times_per_period=3
    )
    for day in (2, 4, 9, 10):
        log(habit, date(2026, 11, day), 2000)
    closed = _counters(user, date(2026, 11, 2))
    assert closed["times"] == {"met": 2, "required": 3}
    assert closed["closed_times"] == {"met": 2, "closed": 3}
    assert (closed["met_days"], closed["due_days"]) == (0, 0)
    current = _counters(user, date(2026, 11, 9))
    assert current["times"] == {"met": 2, "required": 3}
    assert current["closed_times"] == {"met": 0, "closed": 0}


def test_r3_a_day_an_x_times_habit_does_not_count_does_not_apply(user):
    habit = make_habit(
        user, date(2026, 11, 2), frequency="weekly", schedule_days=[1, 2, 3, 4], times_per_period=3
    )
    log(habit, date(2026, 11, 2), 2000)
    (row,) = week_view(user, date(2026, 11, 2), WEDNESDAY)["habits"]
    assert [c["status"] for c in row["cells"]] == ["logged", *["empty"] * 3, *["not_due"] * 3]


def test_r3_times_count_in_the_month_where_their_week_closes(user):
    habit = make_habit(
        user,
        date(2026, 10, 26),
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=3,
    )
    # The week from 26 October to 1 November closes in November.
    log(habit, date(2026, 10, 27), 2000)
    log(habit, date(2026, 11, 2), 2000)
    october = month_view(user, 2026, 10, WEDNESDAY)["habits"][0]
    november = month_view(user, 2026, 11, WEDNESDAY)["habits"][0]
    assert october["closed_times"] == {"met": 0, "closed": 0}
    assert november["closed_times"] == {"met": 2, "closed": 6}
    trend = trend_view(user, "monthly", date(2026, 11, 11), WEDNESDAY)["habits"][0]
    assert trend["counts"][-2:] == [{"met": 0, "closed": 0}, {"met": 2, "closed": 6}]


def test_r3_times_of_a_month_show_in_its_weeks_and_count_when_it_closes(user):
    habit = make_habit(
        user, date(2026, 10, 1), frequency="monthly", monthly_mode="any_day", times_per_period=4
    )
    for day in (date(2026, 10, 5), date(2026, 10, 30), date(2026, 11, 3)):
        log(habit, day, 2000)
    last_of_october = _counters(user, date(2026, 10, 26))
    assert last_of_october["times"] == {"met": 2, "required": 4}
    assert last_of_october["closed_times"] == {"met": 2, "closed": 4}
    november = _counters(user, date(2026, 11, 2))
    assert november["times"] == {"met": 1, "required": 4}
    assert november["closed_times"] == {"met": 0, "closed": 0}


def test_r4_days_to_come_are_not_times_kept_by_a_habit_to_quit(user):
    make_habit(
        user,
        date(2026, 11, 2),
        kind="negative",
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=5,
    )
    # Monday and Tuesday are over; Wednesday waits for its log.
    assert _counters(user, date(2026, 11, 9))["times"] == {"met": 2, "required": 5}
    assert _counters(user, date(2026, 11, 16))["times"] == {"met": 0, "required": 5}


def test_r3_a_period_with_archived_days_is_not_judged(user):
    habit = make_habit(
        user,
        date(2026, 10, 26),
        frequency="weekly",
        schedule_days=[1, 2, 3, 4, 5, 6, 7],
        times_per_period=3,
    )
    HabitArchivedRange.objects.create(
        user=user, habit=habit, starts_on=date(2026, 11, 4), ends_on=date(2026, 11, 6)
    )
    counters = _counters(user, date(2026, 11, 2))
    assert counters["times"] == {"met": 0, "required": 0}
    assert counters["closed_times"] == {"met": 0, "closed": 0}


def test_a_habit_with_chosen_days_has_no_times(user):
    make_habit(user, date(2026, 11, 2))
    counters = _counters(user, date(2026, 11, 2))
    assert counters["times"] == {"met": 0, "required": 0}
    assert counters["closed_times"] == {"met": 0, "closed": 0}


def _week_row(user, start, now=WEDNESDAY):
    (row,) = week_view(user, start, now)["habits"]
    return row


def _month_row(user, year, month, now=WEDNESDAY):
    (row,) = month_view(user, year, month, now)["habits"]
    return row


def _results(row):
    return [cell["times_result"] for cell in row["cells"]]


def _weekly(user, start, times, days=(1, 2, 3, 4, 5, 6, 7), **config):
    return make_habit(
        user,
        start,
        frequency="weekly",
        schedule_days=list(days),
        times_per_period=times,
        **config,
    )


def test_r3_fixed_days_asked_by_times_count_in_the_share_of_their_day(user):
    habit = _weekly(user, date(2026, 11, 2), 5, (1, 2, 3, 4, 5))
    log(habit, date(2026, 11, 9), 2000)
    row = _week_row(user, date(2026, 11, 9))
    # Monday met, Tuesday without a log, Wednesday is today; the weekend does not apply.
    assert _results(row) == ["met", "missed", "open", "open", "open", None, None]
    assert row["counters"]["times"] == {"met": 1, "required": 5}
    assert row["counters"]["closed_times"] == {"met": 0, "closed": 0}
    assert (row["counters"]["met_days"], row["counters"]["due_days"]) == (0, 0)
    month = _month_row(user, 2026, 11)
    assert len(month["times_results"]) == len(month["statuses"]) == 30
    assert month["times_results"][:8] == [None, *["missed"] * 5, None, None]
    assert month["times_results"][8:15] == _results(row)
    assert month["closed_times"] == {"met": 0, "closed": 5}


def test_r3_every_day_asked_by_times_is_fixed(user):
    _weekly(user, date(2026, 11, 2), 7)
    assert _results(_week_row(user, date(2026, 11, 9))) == ["missed"] * 2 + ["open"] * 5


def test_r3_a_day_without_a_log_is_free_when_there_are_more_days_than_times(user):
    habit = _weekly(user, date(2026, 11, 2), 3)
    log(habit, date(2026, 11, 9), 2000)
    row = _week_row(user, date(2026, 11, 9))
    assert _results(row) == ["met", *[None] * 6]
    assert _month_row(user, 2026, 11)["times_results"][8:15] == _results(row)


def test_r3_a_log_under_the_minimum_is_missed_once_its_day_is_over(user):
    habit = _weekly(user, date(2026, 11, 2), 3)
    log(habit, date(2026, 11, 10), 500)
    log(habit, date(2026, 11, 11), 500)
    row = _week_row(user, date(2026, 11, 9))
    assert [c["status"] for c in row["cells"]][:3] == ["empty", "logged", "logged"]
    assert _results(row) == [None, "missed", "open", *[None] * 4]
    assert row["counters"]["times"] == {"met": 0, "required": 3}
    assert _month_row(user, 2026, 11)["times_results"][8:15] == _results(row)


def test_r3_a_log_on_a_weekday_that_does_not_count_is_in_no_share(user):
    habit = _weekly(user, date(2026, 11, 2), 5, (1, 2, 3, 4, 5))
    log(habit, date(2026, 11, 7), 2000)
    row = _week_row(user, date(2026, 11, 2))
    assert _results(row) == [*["missed"] * 5, None, None]
    assert row["occurs"] is True


def test_r4_a_habit_to_quit_asked_by_times(user):
    habit = _weekly(user, date(2026, 11, 2), 7, kind="negative", minimum=2, target=0)
    log(habit, date(2026, 11, 9), 3)
    row = _week_row(user, date(2026, 11, 9))
    # Over the limit on Monday; Tuesday closed without a log, which keeps it.
    assert _results(row) == ["missed", "met", *["open"] * 5]
    assert row["counters"]["times"] == {"met": 1, "required": 7}
    log(habit, date(2026, 11, 11), 1)
    assert _results(_week_row(user, date(2026, 11, 9)))[2] == "met"


def test_r2_the_prorated_first_week_decides_whether_its_days_are_fixed(user):
    # From Wednesday 4: 5 times prorate to 4, capped at the three weekdays left.
    _weekly(user, date(2026, 11, 4), 5, (1, 2, 3, 4, 5))
    assert _results(_week_row(user, date(2026, 11, 2))) == [
        *[None] * 2,
        *["missed"] * 3,
        *[None] * 2,
    ]


def test_r2_a_prorated_first_week_with_days_to_spare_is_free(user):
    # From Saturday 7: twice prorates to once, on either day of the weekend.
    _weekly(user, date(2026, 11, 7), 2, (6, 7))
    assert _results(_week_row(user, date(2026, 11, 2))) == [None] * 7
    assert _results(_week_row(user, date(2026, 11, 9)))[5:] == ["open", "open"]


def test_r3_a_period_with_archived_days_misses_no_day(user):
    habit = _weekly(user, date(2026, 10, 26), 7)
    log(habit, date(2026, 11, 2), 2000)
    HabitArchivedRange.objects.create(
        user=user, habit=habit, starts_on=date(2026, 11, 4), ends_on=date(2026, 11, 6)
    )
    assert _results(_week_row(user, date(2026, 11, 2))) == ["met", *[None] * 6]


def test_r3_only_a_habit_asked_by_times_has_a_times_result(user):
    habit = make_habit(user, date(2026, 11, 2))
    log(habit, date(2026, 11, 9), 2000)
    assert _results(_week_row(user, date(2026, 11, 9))) == [None] * 7
    assert set(_month_row(user, 2026, 11)["times_results"]) == {None}


def test_r3_a_weekly_habit_occurs_with_none_of_its_times(user):
    _weekly(user, date(2026, 11, 2), 3)
    assert _week_row(user, date(2026, 11, 2))["occurs"] is True
    assert _month_row(user, 2026, 11)["occurs"] is True


def test_r3_a_habit_archived_the_whole_week_does_not_occur(user):
    habit = _weekly(user, date(2026, 10, 26), 3)
    HabitArchivedRange.objects.create(
        user=user, habit=habit, starts_on=date(2026, 11, 2), ends_on=date(2026, 11, 9)
    )
    assert _week_row(user, date(2026, 11, 2))["occurs"] is False
    assert _week_row(user, date(2026, 11, 9))["occurs"] is True


def test_r3_a_monthly_habit_on_set_days_occurs_in_their_week(user):
    habit = make_habit(
        user, date(2026, 10, 1), frequency="monthly", monthly_mode="month_days", month_days=[20]
    )
    assert _week_row(user, date(2026, 11, 9))["occurs"] is False
    assert _week_row(user, date(2026, 11, 16))["occurs"] is True
    assert _month_row(user, 2026, 11)["occurs"] is True
    log(habit, date(2026, 11, 10), 2000)  # a log on another day shows it too
    assert _week_row(user, date(2026, 11, 9))["occurs"] is True


def test_r3_a_monthly_habit_on_any_day_occurs_with_a_log_or_when_its_month_ends(user):
    habit = make_habit(
        user, date(2026, 10, 1), frequency="monthly", monthly_mode="any_day", times_per_period=1
    )
    assert _week_row(user, date(2026, 11, 9))["occurs"] is False
    assert _week_row(user, date(2026, 11, 30))["occurs"] is True
    assert _month_row(user, 2026, 11)["occurs"] is True
    # October ends on Saturday 31 and November on Monday 30, each with its time missing.
    assert _week_row(user, date(2026, 10, 26))["occurs"] is True
    log(habit, date(2026, 10, 6), 2000)
    assert _week_row(user, date(2026, 10, 5))["occurs"] is True
    assert _week_row(user, date(2026, 10, 26))["occurs"] is False
    assert _month_row(user, 2026, 10)["occurs"] is True


def test_r3_a_quarterly_habit_occurs_with_a_log_or_when_its_quarter_ends(user):
    habit = make_habit(user, date(2026, 7, 1), frequency="quarterly")
    assert _week_row(user, date(2026, 11, 9))["occurs"] is False
    assert _month_row(user, 2026, 11)["occurs"] is False
    assert _month_row(user, 2026, 12)["occurs"] is True
    assert _week_row(user, date(2026, 12, 28))["occurs"] is True
    log(habit, date(2026, 11, 10), 2000)
    row = _week_row(user, date(2026, 11, 9))
    assert row["occurs"] is True and _results(row) == [None, "met", *[None] * 5]
    assert _month_row(user, 2026, 11)["occurs"] is True
    assert _month_row(user, 2026, 12)["occurs"] is False


def test_r3_week_and_month_serve_occurs_and_times_results(auth_client, user, today):
    start = week_start(today, user.week_start_day)
    _weekly(user, start, 7)
    (row,) = auth_client.get("/api/v1/week").json()["habits"]
    assert row["occurs"] is True
    assert {cell["times_result"] for cell in row["cells"]} <= {"missed", "open"}
    body = auth_client.get("/api/v1/calendar/month", {"year": today.year, "month": today.month})
    (line,) = body.json()["habits"]
    assert line["occurs"] is True and len(line["times_results"]) == len(line["statuses"])
    assert line["times_results"][today.day - 1] == "open"


def _month_weeks(user, year, month, now=WEDNESDAY):
    """Each week of the month by its first day, with the part of the only habit in it."""
    body = month_view(user, year, month, now)
    (row,) = body["habits"]
    return {week["start"]: part for week, part in zip(body["weeks"], row["weeks"], strict=True)}


def test_r12_month_lists_every_week_with_a_day_in_it(user):
    make_habit(user, date(2026, 10, 1))
    weeks = month_view(user, 2026, 11, WEDNESDAY)["weeks"]
    assert [(week["start"], week["end"]) for week in weeks] == [
        (date(2026, 10, 26), date(2026, 11, 1)),
        (date(2026, 11, 2), date(2026, 11, 8)),
        (date(2026, 11, 9), date(2026, 11, 15)),
        (date(2026, 11, 16), date(2026, 11, 22)),
        (date(2026, 11, 23), date(2026, 11, 29)),
        (date(2026, 11, 30), date(2026, 12, 6)),
    ]
    assert [week["number"] for week in weeks] == [44, 45, 46, 47, 48, 49]


def test_month_gives_the_amount_of_each_day(user):
    habit = make_habit(user, date(2026, 11, 2))
    log(habit, date(2026, 11, 3), 500)
    log(habit, date(2026, 11, 3), 250)
    log(habit, date(2026, 11, 10), 2000)
    values = _month_row(user, 2026, 11)["values"]
    assert len(values) == 30
    assert {index + 1: value for index, value in enumerate(values) if value} == {3: 750, 10: 2000}


@pytest.mark.parametrize(
    "config",
    [
        {},
        {"frequency": "weekly", "schedule_days": [1, 2, 3, 4], "times_per_period": 3},
        {"frequency": "monthly", "monthly_mode": "any_day", "times_per_period": 4},
        {"frequency": "quarterly"},
    ],
)
def test_r3_a_whole_week_of_the_month_reads_as_in_the_week_view(user, config):
    habit = make_habit(user, date(2026, 10, 1), **config)
    for day in (date(2026, 10, 6), date(2026, 11, 3), date(2026, 11, 4), date(2026, 11, 9)):
        log(habit, day, 2000)
    weeks = _month_weeks(user, 2026, 11)
    for start in (date(2026, 11, 2), date(2026, 11, 9), date(2026, 11, 16)):
        row = _week_row(user, start)
        expected = {
            key: row["counters"][key] for key in ("due_days", "met_days", "times", "closed_times")
        }
        assert weeks[start] == {"occurs": row["occurs"], **expected}


def test_r3_a_split_week_counts_in_each_month_only_its_days(user):
    habit = make_habit(user, date(2026, 10, 1))
    for day in (date(2026, 10, 30), date(2026, 10, 31), date(2026, 11, 1)):
        log(habit, day, 2000)
    split = date(2026, 10, 26)
    october, november = _month_weeks(user, 2026, 10)[split], _month_weeks(user, 2026, 11)[split]
    assert (october["met_days"], october["due_days"]) == (2, 6)
    assert (november["met_days"], november["due_days"]) == (1, 1)


def test_r3_the_times_of_a_split_week_count_in_the_month_where_it_closes(user):
    habit = _weekly(user, date(2026, 10, 26), 3)
    for day in (date(2026, 10, 27), date(2026, 10, 28), date(2026, 11, 1)):
        log(habit, day, 2000)
    split = date(2026, 10, 26)
    october, november = _month_weeks(user, 2026, 10)[split], _month_weeks(user, 2026, 11)[split]
    # October reads only what was met up to its last day, and counts none of it in its total.
    assert october["times"] == {"met": 2, "required": 3}
    assert october["closed_times"] == {"met": 0, "closed": 0}
    assert november["times"] == {"met": 3, "required": 3}
    assert november["closed_times"] == {"met": 3, "closed": 3}


def test_r3_the_weeks_add_up_to_the_month(user):
    habit = _weekly(user, date(2026, 10, 26), 3)
    for day in (date(2026, 10, 27), date(2026, 11, 2), date(2026, 11, 4)):
        log(habit, day, 2000)
    row = _month_row(user, 2026, 11)
    for key in ("met", "closed"):
        assert sum(week["closed_times"][key] for week in row["weeks"]) == row["closed_times"][key]
    assert row["closed_times"] == {"met": 3, "closed": 6}


def test_month_requires_a_session(api_client):
    response = api_client.get("/api/v1/calendar/month", {"year": 2026, "month": 11})
    assert response.status_code == 401


def test_month_serves_the_weeks_of_the_user_only(auth_client, user, other_user, water, today):
    log(water, today, 1000)
    log(make_habit(other_user, today), today, 700)
    body = auth_client.get(
        "/api/v1/calendar/month", {"year": today.year, "month": today.month}
    ).json()
    (row,) = body["habits"]
    assert row["habit"]["id"] == str(water.id)
    assert row["values"][today.day - 1] == 1000 and 700 not in row["values"]
    assert len(row["weeks"]) == len(body["weeks"])
    assert body["weeks"][0]["start"] <= f"{today:%Y-%m}-01" <= body["weeks"][0]["end"]


def test_month_costs_the_same_queries_whatever_its_weeks(user, django_assert_num_queries):
    from django.db import connection
    from django.test.utils import CaptureQueriesContext

    _weekly(user, date(2026, 10, 1), 3)
    month_view(user, 2026, 11, WEDNESDAY)  # warms the week history of the user
    with CaptureQueriesContext(connection) as six_weeks:
        assert len(month_view(user, 2026, 11, WEDNESDAY)["weeks"]) == 6
    with django_assert_num_queries(len(six_weeks.captured_queries)):
        assert len(month_view(user, 2027, 2, WEDNESDAY)["weeks"]) == 4
