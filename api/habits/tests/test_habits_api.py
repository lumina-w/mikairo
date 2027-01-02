"""Habit API: create (flow 06), edit (flow 07), archive, delete and reminders."""

from datetime import timedelta
from uuid import uuid4

import pytest
from django.utils import timezone

from categories.models import Label, Subcategory
from core.time import local_today
from habits.models import (
    Habit,
    HabitArchivedRange,
    HabitConfigVersion,
    HabitHorizon,
    HabitKind,
    Reminder,
)
from habits.services.habits import apply_due_configs
from tracking.tests.helpers import subcategory

pytestmark = pytest.mark.django_db
URL = "/api/v1/habits"

HABIT_FIELDS = {
    "id",
    "subcategory",
    "kind",
    "label",
    "goal",
    "title",
    "description",
    "link_type",
    "calendar_series",
    "calendar_series_detail",
    "calendar_link_broken",
    "unit",
    "currency",
    "extra_unit",
    "minimum",
    "target",
    "repeatable",
    "serving",
    "moments",
    "frequency",
    "schedule_days",
    "times_per_period",
    "monthly_mode",
    "nth_week",
    "month_days",
    "follows_calendar",
    "recurrence_end",
    "end_date",
    "end_count",
    "start_date",
    "horizon_days",
    "current_horizon",
    "streaks",
    "scheduled_config",
    "status",
    "archived_at",
    "checkpoint",
    "sort_order",
    "reminders_count",
    "created_at",
    "updated_at",
}


class Key(str):
    """A factory subcategory key, resolved to its id when the request is sent."""


def sub(key: str) -> str:
    return Key(key)


def resolve(value):
    if isinstance(value, Key):
        return str(Subcategory.objects.get(user__isnull=True, key=value).id)
    return value


def water(**overrides):
    data = {
        "subcategory": sub("health.physical.hydration"),
        "title": "Drink water",
        "link_type": "free",
        "unit": "milliliters",
        "minimum": 1500,
        "target": 2000,
        "frequency": "daily",
        "reminders": [{"local_time": "09:00"}],
    }
    data.update(overrides)
    return data


def sugar(**overrides):
    data = {
        "subcategory": sub("health.physical.sugar"),
        "title": "Less sugar",
        "link_type": "free",
        "unit": "grams",
        "minimum": 50,
        "target": 25,
        "frequency": "daily",
    }
    data.update(overrides)
    return data


def create(client, payload=None, **overrides):
    data = {k: resolve(v) for k, v in (payload or water(**overrides)).items()}
    return client.post(URL, data, format="json", HTTP_IDEMPOTENCY_KEY=str(uuid4()))


def _created_days_ago(habit_id, days=1):
    habit = Habit.objects.get(id=habit_id)
    habit.start_date -= timedelta(days=days)
    habit.config_effective_from = habit.start_date
    habit.save()
    HabitConfigVersion.objects.filter(habit=habit).update(effective_from=habit.start_date)
    HabitHorizon.objects.filter(habit=habit).update(
        start_date=habit.start_date, end_date=habit.start_date + timedelta(days=29)
    )


class TestCreate:
    def test_requires_a_session(self, api_client):
        assert api_client.post(URL, water(), format="json").status_code == 401

    def test_creates_the_version_horizon_streaks_and_reminders(self, auth_client, user):
        response = create(auth_client)
        assert response.status_code == 201, response.json()
        body = response.json()
        assert set(body) == HABIT_FIELDS
        assert (body["kind"], body["minimum"], body["target"]) == ("positive", 1500, 2000)
        assert body["reminders_count"] == 1 and body["scheduled_config"] is None
        today = local_today(user)
        assert body["start_date"] == str(today)
        assert body["current_horizon"]["start_date"] == str(today)
        assert body["current_horizon"]["end_date"] == str(today + timedelta(days=29))
        assert [s["horizon"] for s in body["streaks"]] == ["day", "week", "month", "quarter"]
        habit = Habit.objects.get(id=body["id"])
        assert HabitConfigVersion.objects.filter(habit=habit).count() == 1

    def test_the_subcategory_decides_the_kind(self, auth_client):
        body = create(auth_client, sugar()).json()
        assert (body["kind"], body["minimum"], body["target"]) == ("negative", 50, 25)

    @pytest.mark.parametrize(
        ("payload", "field", "code"),
        [
            (water(target=1000), "target", "target_below_minimum"),
            (water(minimum=0, target=0), "minimum", "min_value"),
            (sugar(target=60), "target", "target_above_limit"),
            (water(unit="minutes"), "unit", "unit_not_allowed"),
            (water(title="Water 2"), "title", "title_has_digits"),
            (water(title="ab"), "title", "min_length"),
            (water(serving=400), "minimum", "not_serving_multiple"),
            (water(currency="usd"), "currency", "not_allowed"),
            (water(frequency="weekly"), "schedule_days", "required"),
            (
                water(frequency="weekly", schedule_days=[1, 3], times_per_period=3),
                "times_per_period",
                "out_of_range",
            ),
            (water(frequency="monthly"), "monthly_mode", "required"),
            (
                water(frequency="monthly", monthly_mode="nth_weekday", schedule_days=[1, 2]),
                "schedule_days",
                "one_weekday",
            ),
            (water(recurrence_end="on_date"), "end_date", "required"),
        ],
    )
    def test_validation(self, auth_client, payload, field, code):
        response = create(auth_client, payload)
        assert response.status_code == 400, response.json()
        errors = response.json()["errors"]
        assert code in [e["code"] for e in errors.get(field, [])], errors

    def test_yes_no_habits_count_one_and_take_one_log(self, auth_client):
        base = water(
            subcategory=sub("health.physical.flexibility"),
            title="Stretch",
            unit="yes_no",
            minimum=1,
            target=1,
        )
        made = create(auth_client, base)
        assert made.status_code == 201 and made.json()["repeatable"] is False
        for field, value in (("serving", 1), ("moments", ["morning"])):
            refused = create(auth_client, {**base, "title": "Stretch again", field: value})
            assert refused.json()["errors"][field][0]["code"] == "requires_repeatable"

    def test_whatever_is_measured_sums_its_logs(self, auth_client):
        """R3: nobody has to ask for it."""
        assert create(auth_client, water()).json()["repeatable"] is True

    def test_yes_no_habits_to_quit_have_a_limit_of_zero(self, auth_client):
        """R4: one relapse is over the limit, so it can never be 1."""
        own = subcategory(HabitKind.NEGATIVE)
        own.allowed_units = ["yes_no", "minutes"]
        own.save()
        base = water(subcategory=str(own.id), title="No smoking", unit="yes_no", target=0)
        refused = create(auth_client, {**base, "minimum": 1})
        assert refused.json()["errors"]["minimum"][0]["code"] == "yes_no_value"
        assert create(auth_client, {**base, "minimum": 0}).status_code == 201

    def test_habits_to_quit_are_never_of_calendar(self, auth_client):
        own = subcategory(HabitKind.NEGATIVE)
        own.allowed_units = ["minutes"]
        own.save()
        payload = water(
            subcategory=str(own.id),
            title="Less phone",
            link_type="calendar",
            unit="minutes",
            minimum=30,
            target=10,
        )
        refused = create(auth_client, payload)
        assert refused.json()["errors"]["link_type"][0]["code"] == "not_allowed"

    def test_short_month_days_need_a_confirmation(self, auth_client):
        payload = water(frequency="monthly", monthly_mode="month_days", month_days=[31])
        response = create(auth_client, payload)
        assert response.status_code == 422
        assert response.json()["code"] == "month_day_confirmation_required"
        assert create(auth_client, {**payload, "month_days_confirmed": True}).status_code == 201

    def test_next_month_start(self, auth_client, user):
        body = create(auth_client, start="next_month").json()
        today = local_today(user)
        assert body["start_date"] == str((today.replace(day=1) + timedelta(days=32)).replace(day=1))

    def test_money_habits_default_to_the_account_currency(self, auth_client):
        payload = water(
            subcategory=sub("money.saving.emergency_fund"),
            title="Save",
            unit="money",
            minimum=10000,
            target=20000,
        )
        assert create(auth_client, payload).json()["currency"] == "cop"

    def test_titles_are_unique_per_subcategory_ignoring_case_and_punctuation(self, auth_client):
        first = create(auth_client).json()
        taken = create(auth_client, title="drink  WATER!")
        assert taken.status_code == 409 and taken.json()["code"] == "habit_title_taken"
        elsewhere = create(auth_client, sugar(title="Drink water"))
        assert elsewhere.status_code == 201
        auth_client.delete(f"{URL}/{first['id']}")
        assert create(auth_client).status_code == 201

    def test_calendar_habits(self, auth_client):
        refused = create(auth_client, link_type="calendar")
        assert "unit" in refused.json()["errors"]
        payload = water(
            subcategory=sub("health.physical.training"),
            title="Gym",
            link_type="calendar",
            unit="minutes",
            minimum=30,
            target=45,
        )
        response = create(auth_client, payload)
        assert response.status_code == 422
        assert response.json()["code"] == "calendar_connection_required"

    def test_a_free_habit_needs_its_frequency(self, auth_client):
        payload = water()
        del payload["frequency"]
        response = create(auth_client, payload)
        assert response.status_code == 400
        assert response.json()["errors"]["frequency"][0]["code"] == "required"
        assert create(auth_client).json()["follows_calendar"] is False

    def test_another_users_subcategory_and_label_answer_404(self, auth_client, other_user):
        own = Subcategory.objects.filter(user__isnull=True, polarity="build").first()
        theirs = Subcategory.objects.create(
            user=other_user,
            category=own.category,
            key=None,
            polarity="build",
            name_es="Mío",
            name_en="Mine",
            name_key="mio",
            created_locale="es",
            allowed_units=["milliliters"],
            default_unit="milliliters",
        )
        assert create(auth_client, subcategory=str(theirs.id)).status_code == 404
        label = Label.objects.create(user=other_user, name="Work", name_key="work")
        assert create(auth_client, label=str(label.id)).status_code == 404

    def test_user_and_server_fields_are_ignored(self, auth_client, other_user):
        body = create(
            auth_client, user=str(other_user.id), kind="negative", status="archived"
        ).json()
        habit = Habit.objects.get(id=body["id"])
        assert (habit.user_id, habit.kind, habit.status) != (other_user.id, "negative", "archived")
        assert habit.status == "active" and habit.kind == "positive"


class TestUpdate:
    def test_changes_on_the_creation_day_apply_at_once(self, auth_client):
        habit = create(auth_client).json()
        body = auth_client.patch(
            f"{URL}/{habit['id']}",
            {
                "minimum": 1000,
                "frequency": "weekly",
                "schedule_days": [1, 3, 5],
                "times_per_period": 2,
            },
            format="json",
        ).json()
        assert (body["minimum"], body["frequency"], body["scheduled_config"]) == (
            1000,
            "weekly",
            None,
        )
        versions = HabitConfigVersion.objects.filter(habit_id=habit["id"])
        assert versions.count() == 1 and versions.get().frequency == "weekly"

    def test_raising_the_bar_waits_for_the_next_period(self, auth_client, user):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"])
        response = auth_client.patch(
            f"{URL}/{habit['id']}", {"minimum": 2000, "target": 2500}, format="json"
        )
        body = response.json()
        assert response.status_code == 200
        assert body["minimum"] == 1500 and body["scheduled_config"]["minimum"] == 2000
        assert body["scheduled_config"]["effective_from"] == str(
            local_today(user) + timedelta(days=1)
        )

    def test_lowering_the_bar_waits_for_the_next_horizon(self, auth_client, user):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"], 3)
        body = auth_client.patch(f"{URL}/{habit['id']}", {"minimum": 1000}, format="json").json()
        horizon_end = local_today(user) - timedelta(days=3) + timedelta(days=29)
        assert body["scheduled_config"]["effective_from"] == str(horizon_end + timedelta(days=1))

    def test_a_quit_habit_never_raises_its_limit(self, auth_client):
        habit = create(auth_client, sugar()).json()
        response = auth_client.patch(f"{URL}/{habit['id']}", {"minimum": 80}, format="json")
        assert response.status_code == 400
        assert response.json()["errors"]["minimum"][0]["code"] == "limit_cannot_increase"

    def test_frequency_change_starts_on_the_next_boundary(self, auth_client):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"])
        body = auth_client.patch(
            f"{URL}/{habit['id']}",
            {"frequency": "monthly", "monthly_mode": "month_days", "month_days": [1, 15]},
            format="json",
        ).json()
        assert body["scheduled_config"]["effective_from"].endswith("-01")

    def test_reverting_cancels_the_scheduled_version(self, auth_client):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"])
        auth_client.patch(f"{URL}/{habit['id']}", {"target": 2500}, format="json")
        body = auth_client.patch(f"{URL}/{habit['id']}", {"target": 2000}, format="json").json()
        assert body["scheduled_config"] is None

    def test_scheduled_version_applies_when_its_period_starts(self, auth_client, user):
        habit_id = create(auth_client).json()["id"]
        _created_days_ago(habit_id)
        auth_client.patch(f"{URL}/{habit_id}", {"target": 2500}, format="json")
        assert apply_due_configs(user, local_today(user) + timedelta(days=1)) == 1
        assert Habit.objects.get(id=habit_id).target == 2500

    def test_title_applies_at_once_and_identity_fields_are_ignored(self, auth_client):
        habit = create(auth_client).json()
        body = auth_client.patch(
            f"{URL}/{habit['id']}",
            {
                "title": "Water",
                "kind": "negative",
                "unit": "grams",
                "subcategory": resolve(sub("health.physical.sugar")),
            },
            format="json",
        ).json()
        assert (body["title"], body["kind"], body["unit"], body["subcategory"]) == (
            "Water",
            "positive",
            "milliliters",
            habit["subcategory"],
        )

    def test_renaming_to_a_taken_title_is_refused(self, auth_client):
        create(auth_client)
        other = create(auth_client, title="More water").json()
        response = auth_client.patch(f"{URL}/{other['id']}", {"title": "Drink water"})
        assert response.status_code == 409 and response.json()["code"] == "habit_title_taken"

    def test_invalid_merged_config_is_refused(self, auth_client):
        habit = create(auth_client).json()
        response = auth_client.patch(f"{URL}/{habit['id']}", {"target": 1000}, format="json")
        assert response.status_code == 400 and "target" in response.json()["errors"]

    def test_end_fields(self, auth_client, user):
        habit = create(auth_client).json()
        end = local_today(user) + timedelta(days=10)
        body = auth_client.patch(
            f"{URL}/{habit['id']}",
            {"recurrence_end": "on_date", "end_date": str(end)},
            format="json",
        ).json()
        assert (body["recurrence_end"], body["end_date"]) == ("on_date", str(end))
        body = auth_client.patch(
            f"{URL}/{habit['id']}", {"recurrence_end": "never"}, format="json"
        ).json()
        assert (body["recurrence_end"], body["end_date"]) == ("never", None)

    def test_stale_update(self, auth_client):
        habit = create(auth_client).json()
        auth_client.patch(f"{URL}/{habit['id']}", {"title": "Water"})
        stale = auth_client.patch(
            f"{URL}/{habit['id']}", {"title": "Agua", "updated_at": habit["updated_at"]}
        )
        assert stale.status_code == 409


class TestListArchiveDelete:
    def test_filters(self, auth_client, user):
        drink = create(auth_client).json()
        create(auth_client, sugar())
        label = Label.objects.create(user=user, name="Morning", name_key="morning")
        auth_client.patch(f"{URL}/{drink['id']}", {"label": str(label.id)}, format="json")
        assert auth_client.get(URL, {"kind": "negative"}).json()["count"] == 1
        assert auth_client.get(URL, {"search": "water"}).json()["count"] == 1
        assert auth_client.get(URL, {"area": "health"}).json()["count"] == 2
        assert auth_client.get(URL, {"area": "money"}).json()["count"] == 0
        assert auth_client.get(URL, {"category": "health.physical"}).json()["count"] == 2
        assert auth_client.get(URL, {"subcategory": drink["subcategory"]}).json()["count"] == 1
        assert auth_client.get(URL, {"label": str(label.id)}).json()["count"] == 1
        assert auth_client.get(URL, {"status": "archived"}).json()["count"] == 0
        assert auth_client.get(URL, {"kind": "other"}).status_code == 400

    def test_archive_and_unarchive(self, auth_client):
        habit = create(auth_client).json()
        archived = auth_client.post(f"{URL}/{habit['id']}/archive").json()
        assert archived["status"] == "archived" and archived["archived_at"]
        active = auth_client.post(f"{URL}/{habit['id']}/unarchive").json()
        assert (active["status"], active["archived_at"]) == ("active", None)

    def test_archive_opens_a_frozen_range_and_a_same_day_unarchive_drops_it(self, auth_client):
        habit = create(auth_client).json()
        auth_client.post(f"{URL}/{habit['id']}/archive")
        auth_client.post(f"{URL}/{habit['id']}/archive")  # idempotent: one open range
        assert HabitArchivedRange.objects.filter(habit_id=habit["id"], ends_on=None).count() == 1
        auth_client.post(f"{URL}/{habit['id']}/unarchive")
        assert not HabitArchivedRange.objects.filter(habit_id=habit["id"]).exists()

    def test_unarchive_closes_the_frozen_range_on_today(self, auth_client, user):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"], 10)
        auth_client.post(f"{URL}/{habit['id']}/archive")
        today = local_today(user)
        HabitArchivedRange.objects.filter(habit_id=habit["id"]).update(
            starts_on=today - timedelta(days=3)
        )
        auth_client.post(f"{URL}/{habit['id']}/unarchive")
        assert list(
            HabitArchivedRange.objects.filter(habit_id=habit["id"]).values_list(
                "starts_on", "ends_on"
            )
        ) == [(today - timedelta(days=3), today)]

    def test_unarchive_after_the_horizon_opens_a_new_one(self, auth_client, user):
        habit = create(auth_client).json()
        _created_days_ago(habit["id"], 40)
        auth_client.post(f"{URL}/{habit['id']}/archive")
        body = auth_client.post(f"{URL}/{habit['id']}/unarchive").json()
        assert body["current_horizon"]["start_date"] == str(local_today(user))
        assert HabitHorizon.objects.filter(habit_id=habit["id"]).count() == 2

    def test_soft_delete_hides_the_habit(self, auth_client):
        habit = create(auth_client).json()
        assert auth_client.delete(f"{URL}/{habit['id']}").status_code == 204
        assert auth_client.get(f"{URL}/{habit['id']}").status_code == 404
        assert auth_client.get(URL).json()["count"] == 0
        assert Habit.objects.filter(id=habit["id"], deleted_at__isnull=False).exists()

    @pytest.mark.parametrize(
        ("method", "suffix"),
        [
            ("get", ""),
            ("patch", ""),
            ("delete", ""),
            ("post", "/archive"),
            ("post", "/unarchive"),
            ("get", "/reminders"),
            ("post", "/reminders"),
            ("get", "/stats"),
            ("get", "/history"),
        ],
    )
    def test_another_users_habit_answers_404(self, auth_client, other_user, method, suffix):
        from tracking.tests.helpers import TODAY, make_habit

        theirs = make_habit(other_user, TODAY, title="Their habit")
        data = {"local_time": "08:00"} if suffix == "/reminders" else {"title": "Mine now"}
        response = getattr(auth_client, method)(
            f"{URL}/{theirs.id}{suffix}", data if method != "get" else None
        )
        assert response.status_code == 404
        theirs.refresh_from_db()
        assert theirs.title == "Their habit"
        assert theirs.deleted_at is None and theirs.status == "active"


class TestMonthlyTimes:
    """R3, flow 23 decision 11: X times a month on any day, 1 to 28, only to build."""

    def month(self, times, **over):
        return {
            "frequency": "monthly",
            "monthly_mode": "any_day",
            "times_per_period": times,
            **over,
        }

    @pytest.mark.parametrize("times", [1, 8, 28])
    def test_up_to_28_times(self, auth_client, times):
        response = create(auth_client, **self.month(times))
        assert response.status_code == 201, response.json()
        assert response.json()["times_per_period"] == times

    @pytest.mark.parametrize("times", [0, 29, None])
    def test_outside_the_range_is_refused(self, auth_client, times):
        response = create(auth_client, **self.month(times))
        assert response.status_code == 400
        assert "times_per_period" in response.json()["errors"]

    def test_not_for_a_habit_to_quit(self, auth_client):
        response = create(auth_client, sugar(**self.month(4)))
        assert response.status_code == 400
        assert response.json()["errors"]["monthly_mode"][0]["code"] == "not_allowed"

    def test_an_edit_takes_them_too(self, auth_client):
        habit = create(auth_client, **self.month(4)).json()
        response = auth_client.patch(f"{URL}/{habit['id']}", self.month(12), format="json")
        assert response.status_code == 200, response.json()


class TestReminders:
    def test_the_days_are_weekdays(self, auth_client):
        habit = create(auth_client, reminders=[]).json()
        response = auth_client.post(
            f"{URL}/{habit['id']}/reminders", {"local_time": "21:30", "days": [8]}
        )
        assert response.status_code == 400
        assert "days.0" in response.json()["errors"]

    def test_crud(self, auth_client):
        habit = create(auth_client, reminders=[]).json()
        created = auth_client.post(
            f"{URL}/{habit['id']}/reminders", {"local_time": "21:30", "days": [5, 1, 1]}
        )
        assert created.status_code == 201
        reminder = created.json()
        assert (reminder["local_time"], reminder["days"]) == ("21:30", [1, 5])
        listing = auth_client.get(f"{URL}/{habit['id']}/reminders").json()
        assert listing["count"] == 1
        updated = auth_client.patch(
            f"/api/v1/reminders/{reminder['id']}", {"enabled": False}
        ).json()
        assert updated["enabled"] is False
        assert auth_client.delete(f"/api/v1/reminders/{reminder['id']}").status_code == 204

    def test_time_format_and_limit(self, auth_client):
        habit = create(auth_client, reminders=[]).json()
        assert (
            auth_client.post(f"{URL}/{habit['id']}/reminders", {"local_time": "25:00"}).status_code
            == 400
        )
        for hour in range(10):
            auth_client.post(f"{URL}/{habit['id']}/reminders", {"local_time": f"{hour:02d}:00"})
        response = auth_client.post(f"{URL}/{habit['id']}/reminders", {"local_time": "23:00"})
        assert response.status_code == 400

    def test_another_users_reminder_answers_404(self, auth_client, other_user):
        from tracking.tests.helpers import TODAY, make_habit

        reminder = Reminder.objects.create(
            user=other_user, habit=make_habit(other_user, TODAY), local_time="08:00"
        )
        assert (
            auth_client.patch(f"/api/v1/reminders/{reminder.id}", {"enabled": False}).status_code
            == 404
        )
        assert auth_client.delete(f"/api/v1/reminders/{reminder.id}").status_code == 404


class TestCreateRevision:
    """Flow 06 revision of 19-12-2026: retry-safe creation and the habit limit."""

    def test_requires_an_idempotency_key(self, auth_client):
        data = {k: resolve(v) for k, v in water().items()}
        response = auth_client.post(URL, data, format="json")
        assert response.status_code == 422
        assert response.json()["code"] == "idempotency_key_required"

    def test_a_retry_with_the_same_key_answers_the_same_habit(self, auth_client, user):
        data = {k: resolve(v) for k, v in water().items()}
        key = str(uuid4())
        first = auth_client.post(URL, data, format="json", HTTP_IDEMPOTENCY_KEY=key)
        again = auth_client.post(URL, data, format="json", HTTP_IDEMPOTENCY_KEY=key)
        assert first.status_code == again.status_code == 201
        assert again.json()["id"] == first.json()["id"]
        assert Habit.objects.filter(user=user).count() == 1

    def test_the_live_habit_limit_counts_archived_ones(self, auth_client, monkeypatch):
        monkeypatch.setattr("habits.services.habits.HABITS_MAX", 2)
        first = create(auth_client).json()
        create(auth_client, title="Drink tea")
        Habit.objects.filter(id=first["id"]).update(status="archived")
        refused = create(auth_client, title="Drink juice")
        assert refused.status_code == 422
        assert refused.json()["code"] == "habit_limit_reached"
        assert refused.json()["limit"] == 2
        Habit.objects.filter(id=first["id"]).update(deleted_at=timezone.now())
        assert create(auth_client, title="Drink juice").status_code == 201


class TestOnboardingScope:
    """Flow 03 step 11: before onboarding ends, the habit stays in the chosen areas and intent."""

    @staticmethod
    def _answers(user, areas, intent="both"):
        from accounts.models import OnboardingAnswers

        OnboardingAnswers.objects.update_or_create(
            user=user, defaults={"focus_area_keys": areas, "intent": intent}
        )

    @staticmethod
    def _codes(response, field="subcategory"):
        return [e["code"] for e in response.json()["errors"].get(field, [])]

    def test_refuses_an_area_not_chosen(self, auth_client, user):
        self._answers(user, ["work", "money"])
        response = create(auth_client)
        assert response.status_code == 400
        assert self._codes(response) == ["area_not_chosen"]
        assert not Habit.objects.filter(user=user).exists()

    def test_accepts_a_chosen_area(self, auth_client, user):
        self._answers(user, ["health"])
        assert create(auth_client).status_code == 201

    def test_refuses_a_polarity_the_intent_excludes(self, auth_client, user):
        self._answers(user, ["health"], intent="build")
        response = create(auth_client, sugar())
        assert response.status_code == 400
        assert self._codes(response) == ["polarity_not_chosen"]

    def test_both_intents_accept_either_polarity(self, auth_client, user):
        self._answers(user, ["health"], intent="both")
        assert create(auth_client, sugar()).status_code == 201

    def test_every_area_after_onboarding(self, auth_client, user):
        self._answers(user, ["work"], intent="quit")
        user.onboarding_completed_at = timezone.now()
        user.save(update_fields=["onboarding_completed_at"])
        assert create(auth_client).status_code == 201

    def test_no_answers_yet_is_not_restricted(self, auth_client, user):
        assert create(auth_client).status_code == 201
