"""Habit lifecycle: create (flow 06), edit (flow 07, R6), archive and soft delete."""

import re
from datetime import date, timedelta
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core import registry
from core.enums import (
    DEFAULT_HORIZON_DAYS,
    HABITS_MAX,
    Currency,
    Frequency,
    GoalStatus,
    HabitKind,
    HorizonResult,
    LinkType,
    MeasureUnit,
    Polarity,
    RecurrenceEnd,
)
from core.errors import ApiError, ErrorCode, field_error
from core.names import name_key
from core.time import local_today
from habits.models import (
    RULE_FIELDS,
    Habit,
    HabitArchivedRange,
    HabitConfigVersion,
    HabitHorizon,
    HabitStatus,
    HabitStreak,
    Reminder,
)
from habits.schedule import (
    HORIZONS,
    STREAK_OF,
    Schedule,
    biweekly_bounds,
    horizon_bounds,
    primary_horizon,
)
from habits.services.calendar_days import close_calendar_days, keep_lost_blocks
from habits.services.rules import (
    SCHEDULE_FIELDS,
    Errors,
    follow_calendar,
    normalize_config,
    series_holder,
    series_taken,
    validate_end,
    validate_link,
    validate_measure,
    validate_schedule,
)

MAX_REMINDERS = 10
_NOT_LETTERS = re.compile(r"[^\w\s]|_")
# The account currency (redesign.md, User.default_currency) is not built yet.
DEFAULT_CURRENCY = Currency.COP


def title_key(title: str) -> str:
    """Name key of a title: punctuation is ignored, digits are refused (R24)."""
    return name_key(_NOT_LETTERS.sub(" ", title))


def _clean_title(title: str, errors: Errors) -> tuple[str, str]:
    cleaned = " ".join(title.split())
    if any(char.isdigit() for char in cleaned):
        errors.add("title", "title_has_digits", _("Titles cannot have digits."))
        return cleaned, ""
    if len(cleaned) < 3:
        errors.add("title", "min_length", _("Use at least 3 characters."))
    return cleaned, title_key(cleaned)


def _title_taken(user: Any, subcategory_id: Any, key: str, exclude: Any = None) -> None:
    qs = Habit.objects.live().filter(user=user, subcategory_id=subcategory_id, title_key=key)
    if exclude is not None:
        qs = qs.exclude(id=exclude)
    if key and qs.exists():
        raise ApiError(
            409, ErrorCode.HABIT_TITLE_TAKEN, _("You already have a habit with that name.")
        )


def _conflict(exc: IntegrityError, user: Any, series: Any, exclude: Any = None) -> ApiError:
    """Map a lost race on a unique index to its 409 (title or calendar series)."""
    if "uniq_active_habit_series" in str(exc):
        holder = series_holder(user, series, exclude)
        return series_taken(holder)
    return ApiError(409, ErrorCode.HABIT_TITLE_TAKEN, _("You already have a habit with that name."))


def _not_found() -> ApiError:
    return ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))


def _subcategory_of(user: Any, subcategory_id: Any) -> Any:
    from categories.models import Subcategory

    subcategory = (
        Subcategory.objects.live().visible_to(user).filter(id=subcategory_id).first()
        if subcategory_id
        else None
    )
    if subcategory is None:
        raise _not_found()
    return subcategory


def _check_onboarding_scope(user: Any, subcategory: Any, errors: Errors) -> None:
    """Before onboarding ends, habits stay in the chosen areas and intent (flow 03, step 11)."""
    from accounts.models import OnboardingAnswers, OnboardingIntent

    if user.onboarding_completed_at is not None:
        return
    answers = OnboardingAnswers.objects.filter(user=user).first()
    if answers is None:
        return
    area_key = subcategory.category.area.key
    if answers.focus_area_keys and area_key not in answers.focus_area_keys:
        errors.add(
            "subcategory", "area_not_chosen", _("Pick a subcategory of the areas you chose.")
        )
    if answers.intent in (OnboardingIntent.BUILD, OnboardingIntent.QUIT) and (
        subcategory.polarity != answers.intent
    ):
        errors.add(
            "subcategory",
            "polarity_not_chosen",
            _("Pick a habit of the kind you chose: to build or to quit."),
        )


def _label_of(user: Any, label_id: Any) -> Any:
    from categories.models import Label

    if label_id is None:
        return None
    label = Label.objects.live().filter(user=user, id=label_id).first()
    if label is None:
        raise _not_found()
    return label


def _goal_of(user: Any, goal_id: Any, subcategory: Any) -> Any:
    """An open goal of the habit's branch (flow 13, decision 4), or None."""
    if goal_id is None:
        return None
    from goals.services.goals import check_branch, open_goal_for

    goal = open_goal_for(user, goal_id)
    check_branch(subcategory.category, goal)
    return goal


def _checkpoint_of(user: Any, checkpoint_id: Any) -> Any:
    """An open checkpoint of the vision, of any area (R34), or None."""
    if checkpoint_id is None:
        return None
    from vision.services.checkpoints import plannable
    from vision.services.visions import start_objective

    checkpoint = plannable(user, checkpoint_id)
    start_objective(checkpoint.objective)
    return checkpoint


def _check_one_link(data: dict[str, Any], errors: Errors) -> None:
    if data.get("goal") is not None and data.get("checkpoint") is not None:
        errors.add("checkpoint", "not_allowed", _("Link a goal or a checkpoint, not both."))


def sums_logs(unit: str, link_type: str) -> bool:
    """R3: whatever is measured sums its logs of the day; a yes or no has one answer and a
    calendar habit sums its sessions."""
    return link_type == LinkType.FREE and unit != MeasureUnit.YES_NO


def _start_date(user: Any, start: str) -> date:
    today = local_today(user)
    if start == "next_month":
        return (today.replace(day=1) + timedelta(days=32)).replace(day=1)
    return today


def _validate_extras(
    unit: str,
    repeatable: bool,
    allowed_units: list[str],
    data: dict[str, Any],
    errors: Errors,
) -> None:
    extra = data.get("extra_unit")
    if extra is not None and (extra not in allowed_units or extra == unit):
        errors.add(
            "extra_unit", "unit_not_allowed", _("Use another unit of the subcategory's list.")
        )
    if data.get("moments") and not repeatable:
        errors.add("moments", "requires_repeatable", _("Only repeatable habits use moments."))


def _streak_rows(habit: Habit) -> None:
    for horizon in {STREAK_OF[h] for h in HORIZONS[habit.frequency]}:
        HabitStreak.objects.get_or_create(user=habit.user, habit=habit, horizon=horizon)


def open_horizon(habit: Habit, start: date) -> HabitHorizon:
    """The next horizon: the rest of its goal's or checkpoint's period, or 7, 30 or 90 days."""
    checkpoint = habit.checkpoint if habit.checkpoint_id else None
    if checkpoint is not None and checkpoint.period_start <= start <= checkpoint.period_end:
        return HabitHorizon.objects.create(
            user=habit.user, habit=habit, start_date=start, end_date=checkpoint.period_end
        )
    goal = habit.goal if habit.goal_id else None
    if (
        goal is not None
        and goal.deleted_at is None
        and goal.status == GoalStatus.ACTIVE
        and goal.period_start <= start <= goal.period_end
    ):
        return HabitHorizon.objects.create(
            user=habit.user, habit=habit, goal=goal, start_date=start, end_date=goal.period_end
        )
    days = habit.horizon_days or DEFAULT_HORIZON_DAYS
    return HabitHorizon.objects.create(
        user=habit.user, habit=habit, start_date=start, end_date=start + timedelta(days=days - 1)
    )


def _replace_horizons(habit: Habit, start: date) -> None:
    """Cut the horizons that reach `start`: the elapsed part closes as dropped
    (no result, coins or bonus) and the rest is removed (flow 13, decision 4)."""
    now = timezone.now()
    for horizon in HabitHorizon.objects.filter(habit=habit, end_date__gte=start):
        if horizon.start_date >= start:
            horizon.delete()
            continue
        horizon.end_date = start - timedelta(days=1)
        horizon.result, horizon.compliance_pct = HorizonResult.DROPPED, None
        horizon.closed_at = now
        horizon.save()


def set_habit_goal(habit: Habit, goal: Any, checkpoint: Any = None) -> None:
    """Link `habit` to `goal` or to `checkpoint` (or unlink it with neither). The
    caller checked the branch and that the checkpoint is open.

    Linking replaces the current horizon with the period of the goal or the
    checkpoint from today (or from the period's first day); unlinking starts a
    new 30-day horizon today.
    """
    link = goal or checkpoint
    if habit.goal_id == (goal.id if goal is not None else None) and habit.checkpoint_id == (
        checkpoint.id if checkpoint is not None else None
    ):
        return
    if link is None and habit.link_type == LinkType.CALENDAR:
        raise field_error("goal", "required", _("Calendar habits need a goal."))
    previous = habit.goal if habit.goal_id else None
    if previous is not None:
        from goals.services.goals import check_habit_can_leave

        check_habit_can_leave(habit, previous)
    habit.goal, habit.checkpoint = goal, checkpoint
    fields = ["goal", "checkpoint", "updated_at"]
    if link is None:
        habit.horizon_days = DEFAULT_HORIZON_DAYS
        fields.append("horizon_days")
    habit.save(update_fields=fields)
    if previous is not None:
        from goals.services.goals import habit_left_goal

        habit_left_goal(habit, previous)
    if habit.status != HabitStatus.ACTIVE:
        return  # unarchiving opens its horizon
    today = local_today(habit.user)
    start = max(today, habit.start_date)
    if link is not None:
        start = max(start, link.period_start)
    _replace_horizons(habit, start)
    open_horizon(habit, start)


@transaction.atomic
def create_habit(user: Any, data: dict[str, Any]) -> Habit:
    subcategory = _subcategory_of(user, data.get("subcategory"))
    label = _label_of(user, data.get("label"))
    kind = HabitKind.POSITIVE if subcategory.polarity == Polarity.BUILD else HabitKind.NEGATIVE
    errors = Errors()
    _check_onboarding_scope(user, subcategory, errors)
    title, key = _clean_title(data["title"], errors)

    link_type = data.get("link_type", LinkType.FREE)
    unit = data["unit"]
    repeatable = sums_logs(unit, link_type)
    if unit not in subcategory.allowed_units:
        errors.add("unit", "unit_not_allowed", _("This unit is not used by the subcategory."))
    if link_type == LinkType.CALENDAR:
        if kind == HabitKind.NEGATIVE:
            errors.add("link_type", "not_allowed", _("Only for habits to build."))
        if unit != MeasureUnit.MINUTES:
            errors.add("unit", "calendar_requires_minutes", _("Calendar habits count minutes."))
    currency = data.get("currency")
    if unit == MeasureUnit.MONEY:
        currency = currency or DEFAULT_CURRENCY
    elif currency is not None:
        errors.add("currency", "not_allowed", _("Only money habits use a currency."))
    _validate_extras(unit, repeatable, subcategory.allowed_units, data, errors)

    rules = {k: data[k] for k in RULE_FIELDS if k in data}
    if link_type == LinkType.CALENDAR:
        rules = follow_calendar(rules)
    elif "frequency" not in rules:
        errors.add("frequency", "required", _("This field is required."))
        rules["frequency"] = Frequency.DAILY
    config = normalize_config(rules)
    validate_measure(kind, unit, repeatable, config, errors)
    _check_one_link(data, errors)
    checkpoint = _checkpoint_of(user, data.get("checkpoint"))
    goal = _goal_of(user, data.get("goal"), subcategory)
    start_date = _start_date(user, data.get("start", "today"))
    if checkpoint is not None or (goal is not None and goal.checkpoint_id is not None):
        # What comes from the vision is due from the first day of its period (R33).
        start_date = max(start_date, (checkpoint or goal).period_start)
    validate_end(data, start_date, errors)
    reminders = data.get("reminders") or []
    if len(reminders) > MAX_REMINDERS:
        errors.add("reminders", "max_length", _("At most 10 reminders."))
    validate_schedule(kind, config, bool(data.get("month_days_confirmed")), errors)
    validate_link(user, link_type, data.get("calendar_series"), errors)
    if link_type == LinkType.CALENDAR and goal is None and checkpoint is None:
        errors.add("goal", "required", _("Calendar habits need a goal."))
    errors.raise_if_any()
    if Habit.objects.live().filter(user=user).count() >= HABITS_MAX:
        raise ApiError(
            422,
            ErrorCode.HABIT_LIMIT_REACHED,
            _("You have reached the most habits an account can hold. Delete one to add another."),
            extra={"limit": HABITS_MAX},
        )
    _title_taken(user, subcategory.id, key)

    try:
        with transaction.atomic():
            habit = Habit.objects.create(
                user=user,
                subcategory=subcategory,
                label=label,
                kind=kind,
                title=title,
                title_key=key,
                description=data.get("description"),
                link_type=link_type,
                calendar_series_id=data.get("calendar_series"),
                calendar_linked_at=timezone.now() if link_type == LinkType.CALENDAR else None,
                unit=unit,
                currency=currency,
                extra_unit=data.get("extra_unit"),
                repeatable=repeatable,
                moments=data.get("moments") or None,
                recurrence_end=data.get("recurrence_end", RecurrenceEnd.NEVER),
                end_date=data.get("end_date"),
                end_count=data.get("end_count"),
                start_date=start_date,
                horizon_days=data.get("horizon_days", DEFAULT_HORIZON_DAYS),
                sort_order=data.get("sort_order", 0),
                config_effective_from=start_date,
                **config,
            )
    except IntegrityError as exc:  # a concurrent create took the title or the series
        raise _conflict(exc, user, data.get("calendar_series")) from exc
    HabitConfigVersion.objects.create(user=user, habit=habit, effective_from=start_date, **config)
    if goal is not None or checkpoint is not None:
        set_habit_goal(habit, goal, checkpoint)
    else:
        open_horizon(habit, start_date)
    _streak_rows(habit)
    for item in reminders:
        Reminder.objects.create(user=user, habit=habit, **item)
    return habit


def scheduled_version(habit: Habit, today: date | None = None) -> HabitConfigVersion | None:
    today = today or local_today(habit.user)
    return habit.config_versions.filter(effective_from__gt=today).order_by("effective_from").first()


def _next_boundary(habit: Habit, frequency: str, day: date, anchor: Schedule) -> date:
    """First day >= `day` on which a period of `frequency` starts."""
    horizon = primary_horizon(frequency)
    if frequency == Frequency.BIWEEKLY:
        start, end = biweekly_bounds(anchor, day)
    else:
        start, end = horizon_bounds(horizon, day, habit.user.weeks)
    if start == day:
        return day
    return end + timedelta(days=1)


def _effective_from(habit: Habit, config: dict[str, Any], today: date, not_before: date) -> date:
    """R6: the next period; a new frequency starts on its first boundary after the current one."""
    current = habit.schedule()
    if habit.frequency == Frequency.BIWEEKLY:
        end = biweekly_bounds(current, today)[1]
    else:
        end = horizon_bounds(primary_horizon(habit.frequency), today, habit.user.weeks)[1]
    day = max(end + timedelta(days=1), not_before)
    if config["frequency"] == habit.frequency and day == end + timedelta(days=1):
        return day
    anchor = habit.schedule(
        rules=HabitConfigVersion(**config), start=day
    )  # a new biweekly form is anchored where it starts
    return _next_boundary(habit, config["frequency"], day, anchor)


def _limit_changes(habit: Habit, base: dict[str, Any], new: dict[str, Any], errors: Errors) -> bool:
    """A quit habit never raises its limit or target; a build habit lowering one waits
    for the next horizon. Returns whether the change waits for the next horizon."""
    lowered = False
    for name in ("minimum", "target"):
        if new[name] > base[name] and habit.kind == HabitKind.NEGATIVE:
            errors.add(name, "limit_cannot_increase", _("A habit to quit never raises its limit."))
        if new[name] < base[name] and habit.kind == HabitKind.POSITIVE:
            lowered = True
    return lowered


def _next_horizon_start(habit: Habit, today: date) -> date:
    current = (
        HabitHorizon.objects.filter(habit=habit, start_date__lte=today)
        .order_by("-start_date")
        .first()
    )
    return current.end_date + timedelta(days=1) if current else today


@transaction.atomic
def update_habit(habit: Habit, data: dict[str, Any]) -> Habit:
    user = habit.user
    today = local_today(user)
    errors = Errors()
    subcategory = habit.subcategory

    if "title" in data:
        title, key = _clean_title(data["title"], errors)
    if "label" in data:
        habit.label = _label_of(user, data["label"])
    _check_one_link(data, errors)
    _validate_extras(habit.unit, habit.repeatable, subcategory.allowed_units, data, errors)
    if "calendar_series" in data:
        if habit.link_type == LinkType.FREE:
            if data["calendar_series"] is not None:
                errors.add(
                    "calendar_series",
                    "not_allowed_for_free",
                    _("Free habits are not linked to a calendar."),
                )
        else:
            validate_link(user, habit.link_type, data["calendar_series"], errors, habit.id)
    end_fields = ("recurrence_end", "end_date", "end_count")
    if any(name in data for name in end_fields):
        merged = {name: data.get(name, getattr(habit, name)) for name in end_fields}
        if merged["recurrence_end"] != RecurrenceEnd.ON_DATE and "end_date" not in data:
            merged["end_date"] = None
        if merged["recurrence_end"] != RecurrenceEnd.AFTER_COUNT and "end_count" not in data:
            merged["end_count"] = None
        validate_end(merged, habit.start_date, errors)

    rule_changes = {k: data[k] for k in RULE_FIELDS if k in data and k != "serving"}
    follows = habit.link_type == LinkType.CALENDAR
    if follows:  # its days come from the calendar, whatever frequency the client sends
        rule_changes = {k: v for k, v in rule_changes.items() if k not in SCHEDULE_FIELDS}
    pending = scheduled_version(habit, today)
    base = pending.rule_values() if pending else habit.rule_values()
    new_config = base
    waits_for_horizon = False
    if rule_changes:
        new_config = normalize_config({**base, **rule_changes})
        if follows:
            new_config = follow_calendar(new_config)
        validate_measure(habit.kind, habit.unit, habit.repeatable, new_config, errors)
        waits_for_horizon = _limit_changes(habit, habit.rule_values(), new_config, errors)
        validate_schedule(habit.kind, new_config, bool(data.get("month_days_confirmed")), errors)
    errors.raise_if_any()
    if "title" in data:
        _title_taken(user, habit.subcategory_id, key, exclude=habit.id)
        habit.title, habit.title_key = title, key

    for field in ("description", "sort_order", "extra_unit", "moments", "horizon_days"):
        if field in data:
            setattr(habit, field, data[field])
    if any(name in data for name in end_fields):
        for name, value in merged.items():
            setattr(habit, name, value)
    if (
        "calendar_series" in data
        and habit.link_type == LinkType.CALENDAR
        and data["calendar_series"] != habit.calendar_series_id
    ):
        # The days already over keep the events of the series they had.
        close_calendar_days(habit, list(habit.config_versions.all()), today)
        now = timezone.now()
        if habit.calendar_series_id is not None:
            old = registry.started_calendar_blocks(user, [habit.calendar_series_id], now)
            keep_lost_blocks([habit], old, now)
        habit.calendar_series_id = data["calendar_series"]
        habit.calendar_link_broken = False
        habit.calendar_linked_at = now
    try:
        with transaction.atomic():
            habit.save()
    except IntegrityError as exc:
        raise _conflict(exc, user, habit.calendar_series_id, habit.id) from exc
    if data.get("checkpoint") is not None:
        if data["checkpoint"] != habit.checkpoint_id:
            set_habit_goal(habit, None, _checkpoint_of(user, data["checkpoint"]))
    elif "goal" in data or "checkpoint" in data:
        goal_id = data.get("goal", habit.goal_id)
        set_habit_goal(habit, _goal_of(user, goal_id, subcategory))

    if rule_changes and habit.start_date >= today:
        # Not started, or created today: the habit is still being set up, so the
        # change applies at once and replaces the first version (R6 exception).
        HabitConfigVersion.objects.filter(habit=habit).delete()
        HabitConfigVersion.objects.create(
            user=user, habit=habit, effective_from=habit.start_date, **new_config
        )
        for name, value in new_config.items():
            setattr(habit, name, value)
        habit.save()
        _streak_rows(habit)
        from tracking.services.evaluation import evaluate_habit

        evaluate_habit(habit)
    elif rule_changes:
        HabitConfigVersion.objects.filter(habit=habit, effective_from__gt=today).delete()
        if new_config != habit.rule_values():
            not_before = _next_horizon_start(habit, today) if waits_for_horizon else today
            HabitConfigVersion.objects.create(
                user=user,
                habit=habit,
                effective_from=_effective_from(habit, new_config, today, not_before),
                **new_config,
            )
    return habit


def apply_due_configs(user: Any, today: date | None = None) -> int:
    """Copy versions whose period has started onto their habits (R6)."""
    today = today or local_today(user)
    due = (
        HabitConfigVersion.objects.filter(
            user=user,
            effective_from__lte=today,
            effective_from__gt=F("habit__config_effective_from"),
        )
        .select_related("habit", "habit__user")
        .order_by("habit_id", "effective_from")
    )
    latest: dict[Any, HabitConfigVersion] = {}
    for version in due:
        latest[version.habit_id] = version
    for version in latest.values():
        habit = version.habit
        for name, value in version.rule_values().items():
            setattr(habit, name, value)
        habit.config_effective_from = version.effective_from
        habit.save()
        _streak_rows(habit)
    return len(latest)


@transaction.atomic
def archive_habit(habit: Habit) -> Habit:
    """Freeze the habit from today: it leaves Today, takes no new logs and is not evaluated."""
    if habit.status != HabitStatus.ARCHIVED:
        habit.status = HabitStatus.ARCHIVED
        habit.archived_at = timezone.now()
        habit.save(update_fields=["status", "archived_at", "updated_at"])
        HabitArchivedRange.objects.get_or_create(
            habit=habit,
            ends_on__isnull=True,
            defaults={"user_id": habit.user_id, "starts_on": local_today(habit.user)},
        )
        from tracking.services.stopwatch import discard_open_runs

        discard_open_runs(habit)
    return habit


def _close_archived_range(habit: Habit, today: date) -> None:
    current = HabitArchivedRange.objects.filter(habit=habit, ends_on__isnull=True).first()
    if current is None:
        return
    if today <= current.starts_on:
        current.delete()  # archived and unarchived the same day: nothing is frozen
    else:
        current.ends_on = today
        current.save(update_fields=["ends_on", "updated_at"])


@transaction.atomic
def unarchive_habit(habit: Habit) -> Habit:
    """Back to Today; a new horizon starts today when the last one has closed."""
    if habit.status == HabitStatus.ARCHIVED:
        today = local_today(habit.user)
        # The days already over close before the series changes or counts again.
        close_calendar_days(habit, list(habit.config_versions.all()), today)
        habit.status = HabitStatus.ACTIVE
        habit.archived_at = None
        fields = ["status", "archived_at", "updated_at"]
        series = habit.calendar_series_id
        if series is not None and (
            series_holder(habit.user, series, habit.id)
            or registry.calendar_overlap(habit.user, series, habit.id)
        ):
            # Another habit took the series or its time meanwhile: back flagged, to relink (flow 12).
            habit.calendar_series_id = None
            habit.calendar_link_broken = True
            fields += ["calendar_series_id", "calendar_link_broken"]
        if habit.link_type == LinkType.CALENDAR:
            habit.calendar_linked_at = timezone.now()
            fields.append("calendar_linked_at")
        habit.save(update_fields=fields)
        _close_archived_range(habit, today)
        if not HabitHorizon.objects.filter(habit=habit, end_date__gte=today).exists():
            open_horizon(habit, max(today, habit.start_date))
    return habit


@transaction.atomic
def delete_habit(habit: Habit) -> None:
    from tracking.services.stopwatch import discard_open_runs

    discard_open_runs(habit)
    habit.deleted_at = timezone.now()
    habit.save(update_fields=["deleted_at", "updated_at"])


def create_reminder(habit: Habit, data: dict[str, Any]) -> Reminder:
    if habit.reminders.count() >= MAX_REMINDERS:
        raise ApiError(
            400,
            ErrorCode.VALIDATION_ERROR,
            _("One or more fields are invalid."),
            errors={
                "non_field_errors": [
                    {"code": "max_reminders", "message": str(_("At most 10 reminders."))}
                ]
            },
        )
    return Reminder.objects.create(user=habit.user, habit=habit, **data)


def update_reminder(reminder: Reminder, data: dict[str, Any]) -> Reminder:
    for field in ("local_time", "days", "enabled"):
        if field in data:
            setattr(reminder, field, data[field])
    reminder.save()
    return reminder


def delete_reminder(reminder: Reminder) -> None:
    reminder.delete()
