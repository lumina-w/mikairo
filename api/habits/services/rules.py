"""Habit validation (flow 06, R21 to R26, ADR 0019 section 3)."""

from typing import Any

from django.utils.translation import gettext_lazy as _

from core import registry
from core.enums import (
    Frequency,
    HabitKind,
    LinkType,
    MeasureUnit,
    MonthlyMode,
    RecurrenceEnd,
)
from core.errors import ApiError, ErrorCode
from habits.schedule import SHORT_MONTH_DAY

SCHEDULE_FIELDS = (
    "frequency",
    "schedule_days",
    "times_per_period",
    "monthly_mode",
    "nth_week",
    "month_days",
)
MIN_END_COUNT, MAX_END_COUNT = 2, 365


MAX_MONTHLY_TIMES = 28  # every month has them


class Errors:
    def __init__(self) -> None:
        self.items: dict[str, list[dict[str, str]]] = {}

    def add(self, field: str, code: str, message: Any) -> None:
        self.items.setdefault(field, []).append({"code": code, "message": str(message)})

    def raise_if_any(self) -> None:
        if self.items:
            raise ApiError(
                400,
                ErrorCode.VALIDATION_ERROR,
                _("One or more fields are invalid."),
                errors=self.items,
            )


def follow_calendar(config: dict[str, Any]) -> dict[str, Any]:
    """The rules of a calendar habit: due on the days of its series, never on chosen ones (R14)."""
    return {
        **config,
        **dict.fromkeys(SCHEDULE_FIELDS),
        "frequency": Frequency.DAILY,
        "follows_calendar": True,
    }


def normalize_config(config: dict[str, Any]) -> dict[str, Any]:
    """Clear the fields the frequency does not use and sort the day lists."""
    config = dict(config)
    config.setdefault("follows_calendar", False)
    for name in ("serving", *SCHEDULE_FIELDS[1:]):
        config.setdefault(name, None)
    frequency = config["frequency"]
    if frequency != Frequency.MONTHLY:
        config["monthly_mode"] = None
    any_day = config["monthly_mode"] == MonthlyMode.ANY_DAY
    if frequency != Frequency.WEEKLY and not any_day:
        config["times_per_period"] = None
    if config["monthly_mode"] != MonthlyMode.NTH_WEEKDAY:
        config["nth_week"] = None
    if config["monthly_mode"] != MonthlyMode.MONTH_DAYS:
        config["month_days"] = None
    if (
        frequency == Frequency.QUARTERLY
        or any_day
        or config["monthly_mode"] == MonthlyMode.MONTH_DAYS
    ):
        config["schedule_days"] = None
    for name in ("schedule_days", "month_days"):
        if config[name]:
            config[name] = sorted(set(config[name]))
    return config


def validate_measure(
    kind: str,
    unit: str,
    repeatable: bool,
    config: dict[str, Any],
    errors: Errors,
) -> None:
    """Minimum, target and serving against the kind and unit (flow 06 step 4)."""
    minimum, target, serving = config["minimum"], config["target"], config.get("serving")
    if kind == HabitKind.POSITIVE:
        if minimum <= 0:
            errors.add("minimum", "min_value", _("Must be greater than zero."))
        if target < minimum:
            errors.add(
                "target", "target_below_minimum", _("Must be greater than or equal to the minimum.")
            )
    elif target > minimum:
        errors.add("target", "target_above_limit", _("Must be less than or equal to the limit."))
    if unit == MeasureUnit.YES_NO:
        # One relapse is over the limit of a habit to quit (R4).
        expected = 1 if kind == HabitKind.POSITIVE else 0
        for name, value in (("minimum", minimum), ("target", target)):
            if value != expected:
                errors.add(name, "yes_no_value", _("Yes or no habits count 1 a day."))
    if serving is not None:
        if not repeatable:
            errors.add("serving", "requires_repeatable", _("Only repeatable habits use servings."))
        elif serving <= 0:
            errors.add("serving", "min_value", _("Must be greater than zero."))
        else:
            for name, value in (("minimum", minimum), ("target", target)):
                if value % serving:
                    errors.add(
                        name, "not_serving_multiple", _("Must be a whole number of servings.")
                    )


def _validate_any_day(kind: str, times: int | None, errors: Errors) -> None:
    """X times a month on any day (flow 23): only to build, since a day without a log
    of a habit to quit already counts."""
    if kind == HabitKind.NEGATIVE:
        errors.add("monthly_mode", "not_allowed", _("Only for habits to build."))
    if times is None:
        errors.add("times_per_period", "required", _("This field is required."))
    elif not 1 <= times <= MAX_MONTHLY_TIMES:
        errors.add("times_per_period", "out_of_range", _("Use 1 to 28 times a month."))


def validate_schedule(kind: str, config: dict[str, Any], confirmed: bool, errors: Errors) -> None:
    """The frequency forms (flow 06 step 5); raises 422 for an unconfirmed short month day."""
    frequency = config["frequency"]
    days = config.get("schedule_days")
    mode = config.get("monthly_mode")
    if days is not None and any(d < 1 or d > 7 for d in days):
        errors.add("schedule_days", "invalid", _("Use ISO weekdays 1 (Monday) to 7 (Sunday)."))
    needs_days = frequency in (Frequency.WEEKLY, Frequency.BIWEEKLY) or (
        frequency == Frequency.MONTHLY and mode in (MonthlyMode.WEEKDAYS, MonthlyMode.NTH_WEEKDAY)
    )
    if needs_days and not days:
        errors.add("schedule_days", "required", _("Choose at least one weekday."))
    if frequency == Frequency.WEEKLY:
        times = config.get("times_per_period")
        if times is None:
            errors.add("times_per_period", "required", _("This field is required."))
        elif days and not 1 <= times <= len(days):
            errors.add(
                "times_per_period", "out_of_range", _("At most one time per chosen weekday.")
            )
    if frequency == Frequency.MONTHLY:
        if mode is None:
            errors.add("monthly_mode", "required", _("This field is required."))
        elif mode == MonthlyMode.ANY_DAY:
            _validate_any_day(kind, config.get("times_per_period"), errors)
        elif mode == MonthlyMode.NTH_WEEKDAY:
            if days and len(days) != 1:
                errors.add("schedule_days", "one_weekday", _("Choose exactly one weekday."))
            if config.get("nth_week") is None:
                errors.add("nth_week", "required", _("This field is required."))
        elif mode == MonthlyMode.MONTH_DAYS:
            month_days = config.get("month_days")
            if not month_days:
                errors.add("month_days", "required", _("Choose at least one day of the month."))
            elif any(d < 1 or d > 31 for d in month_days):
                errors.add("month_days", "invalid", _("Use days 1 to 31."))
            elif max(month_days) > SHORT_MONTH_DAY and not confirmed:
                errors.raise_if_any()
                raise ApiError(
                    422,
                    ErrorCode.MONTH_DAY_CONFIRMATION_REQUIRED,
                    _("Shorter months use their last day instead. Confirm to continue."),
                )


def validate_end(data: dict[str, Any], start_date: Any, errors: Errors) -> None:
    end = data.get("recurrence_end", RecurrenceEnd.NEVER)
    if end == RecurrenceEnd.ON_DATE:
        end_date = data.get("end_date")
        if end_date is None:
            errors.add("end_date", "required", _("This field is required."))
        elif end_date <= start_date:
            errors.add("end_date", "before_start", _("Must be after the start date."))
    elif data.get("end_date") is not None:
        errors.add("end_date", "not_allowed", _("Only used when the habit ends on a date."))
    if end == RecurrenceEnd.AFTER_COUNT:
        count = data.get("end_count")
        if count is None:
            errors.add("end_count", "required", _("This field is required."))
        elif not MIN_END_COUNT <= count <= MAX_END_COUNT:
            errors.add("end_count", "out_of_range", _("Use 2 to 365 occurrences."))
    elif data.get("end_count") is not None:
        errors.add("end_count", "not_allowed", _("Only used when the habit ends after a count."))


def series_taken(holder: Any) -> ApiError:
    return ApiError(
        409,
        ErrorCode.CALENDAR_SERIES_TAKEN,
        _("Another active habit is linked to that calendar series."),
        extra={"existing_id": str(holder)},
    )


def series_holder(user: Any, series: Any, exclude: Any = None) -> Any:
    """The other active calendar habit holding `series`, if any (flow 12)."""
    from habits.models import Habit, HabitStatus

    qs = Habit.objects.live().filter(
        user=user,
        calendar_series_id=series,
        status=HabitStatus.ACTIVE,
        link_type=LinkType.CALENDAR,
    )
    if exclude is not None:
        qs = qs.exclude(id=exclude)
    return qs.values_list("id", flat=True).first()


def validate_link(
    user: Any, link_type: str, series: Any, errors: Errors, exclude: Any = None
) -> None:
    if link_type == LinkType.FREE:
        if series is not None:
            errors.add(
                "calendar_series",
                "not_allowed_for_free",
                _("Free habits are not linked to a calendar."),
            )
        return
    errors.raise_if_any()
    validator = registry.calendar_link_validator()
    if validator is None:
        raise ApiError(422, ErrorCode.CALENDAR_CONNECTION_REQUIRED, _("Connect a calendar first."))
    validator(user, series)
    holder = series_holder(user, series, exclude)
    if holder is not None:
        raise series_taken(holder)
    clash = registry.calendar_overlap(user, series, exclude)
    if clash is not None:
        raise ApiError(
            409,
            ErrorCode.CALENDAR_SERIES_OVERLAPS,
            _("That event shares time with the one of another active habit."),
            extra={"existing_id": str(clash)},
        )
