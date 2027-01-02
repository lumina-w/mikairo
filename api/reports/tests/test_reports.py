import uuid
from datetime import UTC, date, datetime, timedelta
from unittest.mock import patch

import pytest

from focus.models import BacklogItem, FocusSession, SessionPlanItem
from focus.signals import session_changed
from goals.models import Goal
from notifications.models import Notification
from reports.models import Report
from reports.services.builder import group, level, pooled_state, weeks_of
from reports.services.reports import generate, preview
from tracking.services.evaluation import evaluate_habit, evaluate_user
from tracking.tests.helpers import log, make_habit

pytestmark = pytest.mark.django_db
# Monday 9 November 2026 10:00 in Bogota; the previous week is 2 to 8 November.
NOW = datetime(2026, 11, 9, 15, 0, tzinfo=UTC)
WEEK = date(2026, 11, 2)
MONTH_CLOSED = datetime(2026, 12, 1, 15, 0, tzinfo=UTC)


@pytest.fixture
def bogota(user):
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()
    return user


@pytest.fixture
def habits(bogota):
    """Water meets its minimum six days (never its target); the quit habit stays clean."""
    water = make_habit(bogota, WEEK - timedelta(days=3), minimum=1500, target=2000)
    quit_ = make_habit(bogota, WEEK, kind="negative", unit="times")
    for n in range(7):
        log(water, WEEK + timedelta(days=n), 1500 if n < 6 else 1000)
    evaluate_habit(water, NOW)
    evaluate_habit(quit_, NOW)
    return water, quit_


def line(report, habit):
    return next(h for h in report.payload["habits"] if h["habit"] == str(habit.id))


class TestGroupRule:
    def test_ninety_percent_rounded_up(self):
        assert pooled_state(14, 13, 0) == "approved"
        assert pooled_state(14, 12, 12) == "failed"
        assert pooled_state(31, 28, 28) == "approved_target"
        assert pooled_state(0, 0, 0) is None

    def test_pooled_group_approves_while_a_habit_failed(self, user, habits):
        water, quit_ = habits
        report = generate(user, "week", WEEK, NOW)
        assert line(report, water)["result"] == "failed"
        assert line(report, quit_)["result"] == "approved_target"
        summary = report.payload["summary"]
        assert (summary["due"], summary["met"], summary["at_target"]) == (14, 13, 7)
        assert summary["result"] == "approved" and summary["required"] == 13
        # The average is informational: (85.71 + 100) / 2.
        assert summary["average_pct"] == 92.86 and summary["compliance_pct"] == 92.86
        assert summary["habits"] == 2 and summary["habits_approved"] == 1

    def test_heat_levels_read_the_rounded_percentage(self):
        shares = [(0, 0), (0, 4), (1, 4), (1, 2), (3, 4), (17, 19), (26, 29), (4, 4)]
        assert [level(met, due) for met, due in shares] == [0, 0, 1, 2, 3, 3, 4, 4]

    def test_not_evaluated_lines_stay_out(self):
        lines = [
            {
                "result": "not_evaluated",
                "due": 0,
                "met": 0,
                "at_target": 0,
                "compliance_pct": None,
                "best_streak": 3,
                "coins": 0,
                "freezes_used": 0,
                "time": None,
                "plan": None,
            }
        ]
        result = group(lines)
        assert result["result"] is None and result["habits_not_evaluated"] == 1
        assert result["average_pct"] is None and result["best_streak"] == 3


class TestContent:
    def test_groups_cover_polarity_and_the_tree(self, user, habits):
        water, _quit = habits
        report = generate(user, "week", WEEK, NOW)
        groups = {(g["kind"], g["key"]): g for g in report.payload["groups"]}
        assert groups[("polarity", "build")]["due"] == 7
        assert groups[("polarity", "quit")]["result"] == "approved_target"
        assert ("subcategory", str(water.subcategory_id)) in groups
        kinds = [g["kind"] for g in report.payload["groups"]]
        assert kinds.index("area") < kinds.index("category") < kinds.index("subcategory")

    def test_heatmap_and_lines(self, user, habits):
        water, _quit = habits
        report = generate(user, "week", WEEK, NOW)
        heatmap = report.payload["heatmap"]
        assert len(heatmap) == 7
        assert heatmap[0] == {"date": "2026-11-02", "due": 2, "met": 2, "level": 4}
        assert heatmap[6]["level"] == 2
        water_line = line(report, water)
        assert water_line["source"] == "horizon" and len(water_line["days"]) == 7
        assert water_line["total_value"] == 10000 and water_line["average_value"] == 1428.57
        assert water_line["area"] and water_line["category"]

    def test_habit_without_the_horizon_uses_its_days(self, user, bogota):
        monthly = make_habit(
            bogota,
            WEEK - timedelta(days=5),
            frequency="monthly",
            monthly_mode="month_days",
            month_days=[3, 5],
        )
        quarterly = make_habit(
            bogota, WEEK - timedelta(days=5), frequency="quarterly", times_per_period=1
        )
        log(monthly, date(2026, 11, 3), 1500)
        evaluate_habit(monthly, NOW)
        evaluate_habit(quarterly, NOW)
        report = generate(user, "week", WEEK, NOW)
        monthly_line = line(report, monthly)
        assert monthly_line["source"] == "days"
        assert (monthly_line["due"], monthly_line["met"]) == (2, 1)
        assert monthly_line["result"] == "failed" and monthly_line["required"] == 2
        quarterly_line = line(report, quarterly)
        assert quarterly_line["result"] == "not_evaluated" and quarterly_line["required"] is None
        summary = report.payload["summary"]
        assert summary["due"] == 2 and summary["habits_not_evaluated"] == 1

    def test_each_habit_carries_what_its_own_rule_needs(self, user, bogota):
        """R3: 90% in a month, every time when it asks for X days, closed or open."""
        first = date(2026, 11, 1)
        daily = make_habit(bogota, first)
        times = make_habit(
            bogota, first, frequency="monthly", monthly_mode="any_day", times_per_period=20
        )
        for n in range(27):
            log(daily, first + timedelta(days=n), 1500)
        for n in range(19):
            log(times, first + timedelta(days=n), 1500)
        live = preview(user, "month", datetime(2026, 11, 30, 15, 0, tzinfo=UTC))
        for habit in (daily, times):
            evaluate_habit(habit, MONTH_CLOSED)
        closed = generate(user, "month", first, MONTH_CLOSED)
        for report in (live, closed):
            assert (line(report, daily)["due"], line(report, daily)["required"]) == (30, 27)
            assert (line(report, times)["due"], line(report, times)["required"]) == (20, 20)
            assert line(report, daily)["result"] == "approved_target"
            assert line(report, times)["result"] == "failed"

    def test_a_week_needs_every_time(self, user, habits):
        water, _quit = habits
        for report in (generate(user, "week", WEEK, NOW), preview(user, "week", NOW)):
            assert line(report, water)["required"] == line(report, water)["due"] == 7

    def test_breakdown_weeks_follow_their_fourth_day(self, bogota):
        weeks = weeks_of(bogota, date(2026, 11, 1), date(2026, 11, 30))
        assert [s for s, _e in weeks] == [date(2026, 11, d) for d in (2, 9, 16, 23)]
        bogota.week_start_day = 6  # Sunday: the week of 29 November has its Wednesday in December
        del bogota.weeks
        assert [s.day for s, _e in weeks_of(bogota, date(2026, 11, 1), date(2026, 11, 30))] == [
            1,
            8,
            15,
            22,
        ]

    def test_month_and_quarter_breakdown(self, user, habits):
        month = generate(user, "month", date(2026, 11, 1), MONTH_CLOSED)
        assert month.week_number is None and month.period_end == date(2026, 11, 30)
        assert [w["week_number"] for w in month.payload["breakdown"]["weeks"]] == [45, 46, 47, 48]
        quarter = preview(user, "quarter", MONTH_CLOSED)
        months = quarter.payload["breakdown"]["months"]
        assert [m["period_start"] for m in months] == ["2026-10-01", "2026-11-01", "2026-12-01"]

    def test_a_year_pools_its_quarters(self, user, bogota):
        """Decision 8: a year adds its quarters, each one as its own report counts it."""
        closed = datetime(2027, 1, 1, 15, 0, tzinfo=UTC)
        start = date(2026, 9, 28)
        water = make_habit(bogota, start, minimum=1500, target=2000)
        weekly = make_habit(bogota, start, frequency="weekly", times_per_period=1)
        for n in range(20):
            log(water, start + timedelta(days=n), 2000)
        evaluate_habit(water, closed)
        evaluate_habit(weekly, closed)
        quarters = [
            generate(user, "quarter", first, closed)
            for first in (date(2026, 7, 1), date(2026, 10, 1))
        ]
        year = generate(user, "year", date(2026, 1, 1), closed)
        assert (year.period_end, year.week_number) == (date(2026, 12, 31), None)
        for habit in (water, weekly):
            parts = [
                part
                for quarter in quarters
                for part in quarter.payload["habits"]
                if part["habit"] == str(habit.id)
            ]
            for field in ("due", "met", "at_target", "total_value"):
                assert line(year, habit)[field] == sum(part[field] for part in parts)
        # 3 days of September and the 92 of the last quarter.
        assert (line(year, water)["due"], line(year, water)["met"]) == (95, 20)
        # A year pools its quarters with 90%: 86 of 95.
        assert line(year, water)["required"] == 86
        assert line(year, water)["result"] == "failed" and len(line(year, water)["days"]) == 95
        assert len(year.payload["heatmap"]) == 365
        links = year.payload["breakdown"]
        assert links["weeks"] == [] and len(links["months"]) == 12
        assert [q["period_start"] for q in links["quarters"]] == [
            "2026-01-01",
            "2026-04-01",
            "2026-07-01",
            "2026-10-01",
        ]

    def test_the_open_year_adds_the_open_quarter_to_the_closed_ones(self, user, bogota):
        start = date(2026, 9, 28)
        water = make_habit(bogota, start, minimum=1500, target=2000)
        for n in range(5):
            log(water, start + timedelta(days=n), 2000)
        evaluate_habit(water, NOW)
        year = preview(user, "year", NOW)
        open_quarter = preview(user, "quarter", NOW)
        assert line(year, water)["met"] == 5
        assert line(year, water)["due"] == line(open_quarter, water)["due"] + 3
        assert not Report.objects.filter(horizon="year").exists()

    def test_time_plans_and_extra_unit(self, user, bogota):
        from integrations.models import (
            CalendarConnection,
            CalendarEventInstance,
            CalendarEventSeries,
            CalendarSource,
        )

        connection = CalendarConnection.objects.create(user=user, access_token="x")
        source = CalendarSource.objects.create(
            user=user, connection=connection, external_id="c", name="Work", included=True
        )
        series = CalendarEventSeries.objects.create(
            user=user, source=source, external_id="s", title="Focus"
        )
        study = make_habit(bogota, WEEK, unit="minutes", minimum=30)
        study.link_type, study.calendar_series_id = "calendar", series.id
        study.save()
        block_start = datetime(2026, 11, 3, 14, 0, tzinfo=UTC)
        CalendarEventInstance.objects.create(
            user=user,
            series=series,
            external_id="i",
            start_at=block_start,
            end_at=block_start + timedelta(hours=1),
        )
        session = FocusSession.objects.create(
            user=user,
            habit=study,
            config={},
            started_at=block_start,
            ended_at=block_start + timedelta(minutes=50),
            focused_seconds=45 * 60,
            status="completed",
            source="timer",
            planned_items=2,
            done_items=1,
            updated_at=block_start,
        )
        item = BacklogItem.objects.create(
            user=user, habit=study, title="Read", position=0, done_at=block_start
        )
        other = BacklogItem.objects.create(user=user, habit=study, title="Write", position=1)
        for n, planned in enumerate((item, other)):
            SessionPlanItem.objects.create(
                id=uuid.uuid4(),
                user=user,
                session=session,
                item=planned,
                sort_order=n,
                moved=planned is other,
                done=planned is item,
                updated_at=block_start,
            )
        run = make_habit(bogota, WEEK, unit="minutes", extra_unit="meters", minimum=20, target=30)
        log(run, date(2026, 11, 3), 30, extra_value=6000)
        log(run, date(2026, 11, 5), 25, extra_value=5000)
        log(run, date(2026, 11, 6), 20)
        for habit in (study, run):
            evaluate_habit(habit, NOW)
        report = generate(user, "week", WEEK, NOW)
        study_line = line(report, study)
        assert study_line["time"] == {"focused_minutes": 45, "scheduled_minutes": 60}
        assert study_line["plan"] == {
            "sessions": 1,
            "items_planned": 2,
            "items_done": 1,
            "items_moved": 1,
            "backlog_done": 1,
        }
        extra = line(report, run)["extra"]
        assert extra["total"] == 11000 and extra["logs"] == 2
        assert extra["average_per_log"] == 5500 and extra["pace_min_per_km"] == 5.0
        assert [p["value"] for p in extra["trend"]] == [0, 6000, 0, 5000, 0, 0, 0]
        summary = report.payload["summary"]
        assert summary["focused_minutes"] == 45 and summary["items_moved"] == 1

    def test_r16_a_session_across_midnight_counts_in_both_weeks(self, user, bogota):
        """23:30 on Sunday to 00:30 on Monday, 60 minutes: 30 in each week, one session."""
        study = make_habit(bogota, WEEK, unit="minutes", minimum=30)
        study.link_type = "calendar"
        study.save()
        begun = datetime(2026, 11, 9, 4, 30, tzinfo=UTC)
        session = FocusSession.objects.create(
            user=user,
            habit=study,
            config={},
            started_at=begun,
            ended_at=begun + timedelta(hours=1),
            focused_seconds=3600,
            status="completed",
            source="timer",
            updated_at=begun,
        )
        later = datetime(2026, 11, 16, 15, 0, tzinfo=UTC)
        evaluate_habit(study, later)
        first = line(generate(user, "week", WEEK, later), study)
        second = line(generate(user, "week", WEEK + timedelta(days=7), later), study)
        assert [first["time"]["focused_minutes"], second["time"]["focused_minutes"]] == [30, 30]
        assert [first["plan"]["sessions"], second["plan"]["sessions"]] == [1, 0]
        with patch("reports.services.reports.enqueue") as queued:
            session_changed.send(FocusSession, session=session)
        assert {call.args[2] for call in queued.call_args_list} == {WEEK, WEEK + timedelta(days=7)}

    def test_goals_of_the_period_and_inside_it(self, user, habits):
        water, _quit = habits

        def goal(horizon, start, end, title):
            return Goal.objects.create(
                user=user,
                horizon=horizon,
                period_start=start,
                period_end=end,
                first_day=start,
                deadline=end,
                area_id=water.subcategory.category.area_id,
                title=title,
                why="Why",
                verification="Check",
            )

        goal("monthly", date(2026, 11, 1), date(2026, 11, 30), "November")
        goal("weekly", date(2026, 11, 9), date(2026, 11, 15), "Week")
        goal("weekly", date(2026, 11, 30), date(2026, 12, 6), "Spills over")
        goal("weekly", date(2026, 10, 26), date(2026, 11, 1), "Ends in November")
        goal("monthly", date(2026, 12, 1), date(2026, 12, 31), "December")
        report = generate(user, "month", date(2026, 11, 1), MONTH_CLOSED)
        goals = report.payload["goals"]
        assert [g["title"] for g in goals] == ["Ends in November", "November", "Week"]
        assert goals[1]["expected_pct"] == 100.0 and goals[1]["status"] == "active"
        weekly = generate(user, "week", WEEK, NOW)
        assert weekly.payload["goals"] == []


class TestGeneration:
    def test_the_hourly_job_writes_each_report_once(
        self, user, habits, django_capture_on_commit_callbacks
    ):
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user, NOW)
        with django_capture_on_commit_callbacks(execute=True) as second:
            evaluate_user(user, NOW)
        assert second == []
        report = Report.objects.get(user=user, horizon="week")
        assert (report.horizon, report.period_start, report.week_number) == ("week", WEEK, 45)
        notes = Notification.objects.filter(user=user, type="report_ready", payload__horizon="week")
        assert notes.count() == 1
        assert notes.get().payload == {"horizon": "week", "period_start": "2026-11-02"}

    def test_month_closes_with_its_report(self, user, habits, django_capture_on_commit_callbacks):
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user, MONTH_CLOSED)
        assert Report.objects.filter(user=user, horizon="month").count() == 1
        assert not Report.objects.filter(user=user, horizon="quarter").exists()

    def test_a_year_closes_with_its_report_and_one_notice(
        self, user, habits, django_capture_on_commit_callbacks
    ):
        closed = datetime(2027, 1, 1, 15, 0, tzinfo=UTC)
        for _run in range(2):
            with django_capture_on_commit_callbacks(execute=True):
                evaluate_user(user, closed)
        report = Report.objects.get(user=user, horizon="year")
        assert report.period_start == date(2026, 1, 1)
        notes = Notification.objects.filter(user=user, type="report_ready", payload__horizon="year")
        assert notes.get().payload == {"horizon": "year", "period_start": "2026-01-01"}

    def test_a_missed_run_is_caught_up_once(self, user, habits, django_capture_on_commit_callbacks):
        """The job did not run on Monday: the week that closed still gets its report."""
        wednesday = NOW + timedelta(days=2)
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user, wednesday)
        with django_capture_on_commit_callbacks(execute=True) as again:
            evaluate_user(user, wednesday + timedelta(hours=1))
        assert again == []
        # The first habit began on 30 October, so that month closed without its report too.
        assert set(Report.objects.values_list("horizon", "period_start")) == {
            ("week", WEEK),
            ("month", date(2026, 10, 1)),
        }
        assert Notification.objects.filter(type="report_ready").count() == 2

    def test_no_report_mid_week_or_without_habits(
        self, user, bogota, django_capture_on_commit_callbacks
    ):
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user, NOW)
        assert generate(user, "week", WEEK, NOW) is None
        assert not Report.objects.exists()

    def test_late_edit_rebuilds_without_a_second_notification(
        self, user, habits, django_capture_on_commit_callbacks
    ):
        water, _quit = habits
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user, NOW)
        first = Report.objects.get(user=user, horizon="week").generated_at
        log(water, WEEK + timedelta(days=6), 500)
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_habit(water, NOW + timedelta(hours=1))
        report = Report.objects.get(user=user, horizon="week")
        assert report.generated_at > first
        assert line(report, water)["met"] == 7
        assert (
            Notification.objects.filter(
                user=user, type="report_ready", payload__horizon="week"
            ).count()
            == 1
        )

    def test_goal_closing_rebuilds_its_report(
        self, user, habits, django_capture_on_commit_callbacks
    ):
        from goals.signals import goal_closed

        report = generate(user, "week", WEEK, NOW)
        goal = Goal(user=user, period_end=WEEK + timedelta(days=3))
        with django_capture_on_commit_callbacks(execute=False) as callbacks:
            goal_closed.send(Goal, goal=goal)
        assert len(callbacks) == 1 and report.pk

    def test_inactive_user_is_skipped(self, user, habits):
        from reports.tasks import generate_report

        user.is_active = False
        user.save()
        assert generate_report(str(user.id), "week", WEEK.isoformat()) is False
        assert not Report.objects.exists()

    def test_export(self, user, habits):
        from reports.services.reports import export_reports

        generate(user, "week", WEEK, NOW)
        exported = export_reports(user)
        assert exported[0]["horizon"] == "week" and exported[0]["summary"]["due"] == 14


class TestApi:
    def test_list_detail_and_read(self, auth_client, user, habits):
        generate(user, "week", WEEK, NOW)
        page = auth_client.get("/api/v1/reports", {"horizon": "week"}).json()
        assert set(page) == {"next", "previous", "results"}
        item = page["results"][0]
        assert item["period_start"] == "2026-11-02" and item["summary"]["result"] == "approved"
        assert auth_client.get("/api/v1/reports", {"horizon": "month"}).json()["results"] == []
        detail = auth_client.get("/api/v1/reports/week/2026-11-02").json()
        assert detail["in_progress"] is False and detail["read_at"] is None
        assert len(detail["payload"]["habits"]) == 2
        read = auth_client.post("/api/v1/reports/week/2026-11-02/read").json()
        again = auth_client.post("/api/v1/reports/week/2026-11-02/read").json()
        assert read["read_at"] is not None and again["read_at"] == read["read_at"]

    def test_a_report_stored_without_required_answers_null(self, auth_client, user, habits):
        report = generate(user, "week", WEEK, NOW)
        for stored in report.payload["habits"]:
            del stored["required"]
        report.save()
        lines = auth_client.get("/api/v1/reports/week/2026-11-02").json()["payload"]["habits"]
        assert [item["required"] for item in lines] == [None, None]
        assert {item["result"] for item in lines} == {"failed", "approved_target"}

    def test_validation(self, auth_client, user, habits):
        response = auth_client.get("/api/v1/reports")
        assert response.status_code == 400 and "horizon" in response.json()["errors"]
        response = auth_client.get("/api/v1/reports/day/2026-11-02")
        assert response.status_code == 400 and "horizon" in response.json()["errors"]
        response = auth_client.get("/api/v1/reports/year/2026-02-01")
        assert response.status_code == 400 and "period_start" in response.json()["errors"]
        assert auth_client.get("/api/v1/reports/year/2026-01-01").status_code == 404
        response = auth_client.get("/api/v1/reports/week/2026-11-03")
        assert response.status_code == 400 and "period_start" in response.json()["errors"]
        assert auth_client.get("/api/v1/reports/month/2026-11-01").status_code == 404

    def test_another_users_report_is_not_found(self, auth_client, other_user):
        other_user.timezone = "America/Bogota"
        other_user.save()
        Report.objects.create(
            user=other_user,
            horizon="week",
            period_start=WEEK,
            period_end=WEEK + timedelta(days=6),
            week_number=45,
            payload={},
            generated_at=NOW,
        )
        assert auth_client.get("/api/v1/reports/week/2026-11-02").status_code == 404
        assert auth_client.post("/api/v1/reports/week/2026-11-02/read").status_code == 404

    def test_current_is_a_live_preview_never_stored(self, auth_client, user, habits):
        body = auth_client.get("/api/v1/reports/week/current").json()
        assert body["in_progress"] is True and body["id"] is None
        assert body["read_at"] is None and "summary" in body["payload"]
        assert auth_client.get("/api/v1/reports/quarter/current").status_code == 200
        assert not Report.objects.exists()
        assert auth_client.get("/api/v1/reports/day/current").status_code == 400

    def test_removed_endpoints(self, auth_client):
        for path in ("/api/v1/dashboard/summary", "/api/v1/reports/weekly"):
            assert auth_client.get(path).status_code == 404
