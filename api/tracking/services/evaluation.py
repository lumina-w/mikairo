"""Period evaluation, streaks, horizons and milestones (flow 10, ADR 0019 sections 3 to 5).

`evaluate_habit` recomputes every closed period of every horizon of one habit
from its logs and its configuration versions, so a retroactive edit, a late
job run or a second run all converge on the same rows (idempotent). Open
periods are never stored; `period_progress` computes one on demand.

A habit's due occurrences are slots (habits.schedule). A day slot belongs to
its day; a counted slot (weekly X times, quarterly) belongs to the period
that contains its last day. Days, weeks and biweekly periods need every
occurrence at the minimum; months and quarters 90% of them (scoring).

A period that touches a day the habit was archived is never evaluated (no
result, so its streaks neither grow nor break), and those days do not count
toward the milestone thresholds (ADR 0019 section 5).
"""

from collections import defaultdict
from collections.abc import Callable, Collection, Iterable
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import partial
from typing import Any

from django.db import transaction
from django.utils import timezone

from core import registry
from core.enums import MILESTONE_THRESHOLDS, HabitKind, HorizonResult, MilestoneUnit
from core.models import lock_change_seq
from core.time import local_today
from gamification.models import StreakFreeze
from habits.models import (
    Habit,
    HabitArchivedRange,
    HabitConfigVersion,
    HabitHorizon,
    HabitStatus,
    HabitStreak,
)
from habits.schedule import (
    ANY_DAY,
    BIWEEKLY,
    BIWEEKLY_HORIZON,
    DAILY,
    DAY,
    HORIZONS,
    MONTH,
    QUARTER,
    STREAK_OF,
    STREAK_STEP,
    WEEK,
    Schedule,
    Slot,
    horizon_bounds,
    primary_horizon,
    segmented_slots,
)
from habits.selectors.calendar_days import due_days
from habits.services.calendar_days import adopt_calendar_days, close_calendar_days
from tracking import scoring
from tracking.models import HabitLog, Milestone, PeriodResult
from tracking.signals import (
    habit_evaluated,
    horizon_closed,
    horizon_closing,
    limit_proposed,
    milestone_achieved,
    milestone_revoked,
    period_evaluated,
    streak_checked,
    user_evaluated,
)

NINETY_HORIZONS = (MONTH, QUARTER)
# How a day of a counted form counts in the share of its day (R3).
TIMES_MET, TIMES_MISSED, TIMES_OPEN = "met", "missed", "open"


def rule_of(horizon: str, version: HabitConfigVersion) -> str:
    """How many due occurrences a period needs (R3): 90% in a month and a quarter, every one
    in a shorter period and in a month asked for X days (flow 23, decision 11)."""
    if horizon == MONTH and version.monthly_mode == ANY_DAY:
        return scoring.EVERY
    return scoring.NINETY_PERCENT if horizon in NINETY_HORIZONS else scoring.EVERY


ArchivedRange = tuple[date, date | None]


def archived_ranges(habit: Habit) -> list[ArchivedRange]:
    return list(HabitArchivedRange.objects.filter(habit=habit).values_list("starts_on", "ends_on"))


def archived_checker(ranges: Iterable[ArchivedRange]) -> Callable[[date], bool]:
    frozen = list(ranges)

    def is_archived(day: date) -> bool:
        return any(start <= day and (end is None or day < end) for start, end in frozen)

    return is_archived


def _never(_day: date) -> bool:
    return False


@dataclass(frozen=True)
class SlotItem:
    slot: Slot
    version: HabitConfigVersion
    schedule: Schedule

    @property
    def is_day(self) -> bool:
        return not self.schedule.counted


@dataclass(frozen=True)
class Outcome:
    """One period of one horizon, open or closed."""

    horizon: str
    start: date
    end: date
    version: HabitConfigVersion
    state: str
    total_value: int
    due: int
    met: int
    at_target: int
    compliance_pct: Decimal

    @property
    def met_minimum(self) -> bool:
        return self.state != scoring.FAILED

    @property
    def met_target(self) -> bool:
        return self.state in (scoring.TARGET, scoring.APPROVED_TARGET)


@dataclass(frozen=True)
class Break:
    """A closed period that ended a run of the habit's own streak."""

    start: date
    end: date
    length: int
    latest: bool


@dataclass
class Plan:
    """Everything the evaluation and the views need about one habit."""

    habit: Habit
    versions: list[HabitConfigVersion]
    items: list[SlotItem]
    values: dict[date, int]
    anchor: Schedule | None
    archived: Callable[[date], bool] = field(default=_never)
    # Days protected by a streak freeze: they keep longer periods alive (flow 19).
    frozen: frozenset[date] = frozenset()

    def touches_archive(self, start: date, end: date) -> bool:
        return any(self.archived(start + timedelta(days=i)) for i in range((end - start).days + 1))

    def version_on(self, day: date) -> HabitConfigVersion:
        return version_on(self.versions, day)

    def horizons(self) -> list[str]:
        ordered: list[str] = []
        for version in [self.versions[-1], *self.versions]:
            for horizon in HORIZONS[version.frequency]:
                if horizon not in ordered:
                    ordered.append(horizon)
        return ordered

    def bounds(self, horizon: str, day: date) -> tuple[date, date]:
        start, end = horizon_bounds(horizon, day, self.habit.user.weeks, self.anchor)
        return max(start, self.habit.start_date), end

    def is_primary(self, horizon: str, start: date) -> bool:
        return horizon == primary_horizon(self.version_on(start).frequency)

    def items_in(self, horizon: str, start: date, end: date) -> list[SlotItem]:
        if horizon == DAY:
            return [i for i in self.items if i.is_day and start <= i.slot.start <= end]
        return [i for i in self.items if start <= i.slot.end <= end]

    def slot_outcome(self, item: SlotItem, through: date | None = None) -> scoring.SlotOutcome:
        """The occurrences of a slot that reached each level, only up to `through` when given."""

        def counts(day: date) -> bool:
            return _allowed(item.schedule, day) and (through is None or day <= through)

        return scoring.slot_outcome(
            self.habit.kind,
            item.version.minimum,
            item.version.target,
            item.slot,
            self.values,
            counts,
            self.frozen,
        )

    def outcome(self, horizon: str, start: date, end: date) -> Outcome | None:
        """None when nothing in the period is due or the period touches an archived day."""
        items = self.items_in(horizon, start, end)
        if not items or self.touches_archive(start, end):
            return None
        kind = self.habit.kind
        version = self.version_on(start)
        total = sum(v for d, v in self.values.items() if start <= d <= end)
        if horizon == DAY:
            item = items[0]
            state = scoring.day_state(
                kind, item.version.minimum, item.version.target, self.values.get(start, 0)
            )
            met = int(state != scoring.FAILED)
            return Outcome(
                horizon,
                start,
                end,
                item.version,
                state,
                total,
                1,
                met,
                int(state == scoring.TARGET),
                Decimal(100 * met).quantize(Decimal("0.01")),
            )
        slot_outcomes = [self.slot_outcome(i) for i in items]
        result = scoring.period_outcome(slot_outcomes, rule_of(horizon, version))
        if result is None:
            return None
        return Outcome(
            horizon,
            start,
            end,
            version,
            result.state,
            total,
            result.due,
            result.met,
            result.at_target,
            result.compliance_pct,
        )

    def periods(self, horizon: str, through: date) -> list[tuple[date, date]]:
        """Periods of `horizon` from the habit's start to the one containing `through`."""
        out: list[tuple[date, date]] = []
        if horizon == DAY:
            days = sorted({i.slot.start for i in self.items if i.is_day})
            return [(d, d) for d in days if d <= through]
        cursor = self.habit.start_date
        while cursor <= through:
            start, end = self.bounds(horizon, cursor)
            out.append((max(start, cursor), end))
            cursor = end + timedelta(days=1)
        return out


def asks_every_day(item: SlotItem) -> bool:
    """Whether a counted period needs each day it may be done on: 5 times on Monday to Friday."""
    span = (item.slot.end - item.slot.start).days + 1
    days = (item.slot.start + timedelta(days=i) for i in range(span))
    return item.slot.required >= sum(1 for day in days if _allowed(item.schedule, day))


def times_result(
    plan: Plan, item: SlotItem | None, day: date, today: date, logged: bool
) -> str | None:
    """How a day of a counted form counts in the share of that day, never in a total (R3).

    `item` is the judged period holding the day. A day without a log is free unless the period
    asks for every day; once over, it has the value 0, which keeps the limit of a habit to
    quit (R4)."""
    if not logged and (item is None or not asks_every_day(item)):
        return None
    version = plan.version_on(day)
    state = scoring.day_state(
        plan.habit.kind, version.minimum, version.target, plan.values.get(day, 0)
    )
    if state != scoring.FAILED and (logged or day < today):
        return TIMES_MET
    return TIMES_MISSED if day < today else TIMES_OPEN


def asks_times_in(
    plan: Plan, start: date, end: date, through: date, always: Collection[str]
) -> bool:
    """Whether a counted form has something to do from `start` to `end` (R3): a period of an
    `always` horizon with a possible day there, or a longer one that ends there with times
    missing `through` that day."""
    for item in plan.items:
        first, last = max(start, item.slot.start), min(end, item.slot.end)
        if item.is_day or first > last:
            continue
        days = (first + timedelta(days=i) for i in range((last - first).days + 1))
        if not any(_allowed(item.schedule, day) and not plan.archived(day) for day in days):
            continue
        if primary_horizon(item.version.frequency) in always:
            return True
        if item.slot.end <= end and plan.slot_outcome(item, through).met < item.slot.required:
            return True
    return False


def takes_freezes(version: HabitConfigVersion) -> bool:
    """Flow 19 decision 8: a daily habit, on the weekdays it is due. A counted form has no
    due day to protect."""
    return version.frequency == DAILY


def frozen_days(habit: Habit) -> frozenset[date]:
    """The days a streak freeze protects: the one it was used on, stored or still open, and
    the results already marked."""
    marked = PeriodResult.objects.filter(
        habit=habit, horizon=DAY, protected_by_freeze=True
    ).values_list("period_start", flat=True)
    used = StreakFreeze.objects.filter(used_on_habit=habit, used_on_date__isnull=False)
    return frozenset(
        marked.order_by().union(used.order_by().values_list("used_on_date", flat=True))
    )


def _allowed(schedule: Schedule, day: date) -> bool:
    return day.isoweekday() in schedule.days


def versions_of(habit: Habit) -> list[HabitConfigVersion]:
    return list(HabitConfigVersion.objects.filter(habit=habit).order_by("effective_from"))


def version_on(versions: list[HabitConfigVersion], day: date) -> HabitConfigVersion:
    current = versions[0]
    for version in versions:
        if version.effective_from <= day:
            current = version
    return current


def _segments(
    habit: Habit, versions: list[HabitConfigVersion], through: date
) -> list[tuple[Schedule, date | None, HabitConfigVersion]]:
    followed = next((v.effective_from for v in versions if v.follows_calendar), None)
    events = due_days(habit, followed, through) if followed is not None else None
    out = []
    for index, version in enumerate(versions):
        start = max(version.effective_from, habit.start_date)
        end = (
            versions[index + 1].effective_from - timedelta(days=1)
            if index + 1 < len(versions)
            else None
        )
        if end is not None and end < start:
            continue
        days = events if version.follows_calendar else None
        out.append((habit.schedule(rules=version, start=start, due_days=days), end, version))
    return out


def day_values(habit: Habit, start: date, end: date) -> dict[date, int]:
    values: dict[date, int] = defaultdict(int)
    if habit.is_session_tracked:
        provider = registry.session_value_provider()
        if provider is not None:
            for day, value in provider(habit, start, end).items():
                values[day] += int(value)
        return values
    logs = HabitLog.objects.live().filter(habit=habit, local_date__range=(start, end))
    for day, value in logs.values_list("local_date", "value"):
        values[day] += value
    return values


def plan_for(
    habit: Habit,
    through: date,
    versions: list[HabitConfigVersion] | None = None,
    ranges: list[ArchivedRange] | None = None,
) -> Plan:
    """Slots and day values from the habit's start to the end of the periods holding `through`."""
    versions = versions if versions is not None else versions_of(habit)
    # Slots up to the end of the longest period containing `through` (a quarter).
    horizon_end = horizon_bounds(QUARTER, through, habit.user.weeks)[1]
    segments = _segments(habit, versions, horizon_end)
    items = [
        SlotItem(slot, segments[index][2], segments[index][0])
        for index, slot in segmented_slots([(s, e) for s, e, _v in segments], horizon_end)
    ]
    anchor = next((s for s, _e, v in segments if v.frequency == BIWEEKLY), None)
    values = day_values(habit, habit.start_date, max(horizon_end, habit.start_date))
    ranges = ranges if ranges is not None else archived_ranges(habit)
    archived = archived_checker(ranges) if ranges else _never
    return Plan(habit, versions, items, values, anchor, archived, frozen_days(habit))


def period_progress(
    habit: Habit, horizon: str, day: date, plan: Plan | None = None
) -> Outcome | None:
    """The period of `horizon` containing `day`, closed or open (never stored)."""
    plan = plan or plan_for(habit, day)
    if horizon == BIWEEKLY_HORIZON and plan.anchor is None:
        return None
    start, end = (day, day) if horizon == DAY else plan.bounds(horizon, day)
    return plan.outcome(horizon, start, end)


def _snapshot(result: PeriodResult) -> dict[str, bool]:
    return {
        "met_minimum": result.met_minimum,
        "met_target": result.met_target,
        "protected_by_freeze": result.protected_by_freeze,
    }


def _store(
    habit: Habit,
    plan: Plan,
    outcome: Outcome,
    stored: PeriodResult | None,
    now: datetime,
) -> PeriodResult:
    fields = {
        "is_primary": plan.is_primary(outcome.horizon, outcome.start),
        "period_end": outcome.end,
        "config_version": outcome.version,
        "state": outcome.state,
        "total_value": outcome.total_value,
        "due_occurrences": outcome.due,
        "met_occurrences": outcome.met,
        "target_occurrences": outcome.at_target,
        "compliance_pct": outcome.compliance_pct,
        "met_minimum": outcome.met_minimum,
        "met_target": outcome.met_target,
    }
    if outcome.horizon == DAY:
        # A day protected while it was open closes protected; a met day needs no freeze.
        fields["protected_by_freeze"] = outcome.start in plan.frozen and not outcome.met_minimum
    if stored is None:
        result = PeriodResult(
            user=habit.user,
            habit=habit,
            horizon=outcome.horizon,
            period_start=outcome.start,
            evaluated_at=now,
            **fields,
        )
        result.save()
        if result.is_primary:
            period_evaluated.send(PeriodResult, result=result, previous=None)
        return result
    if any(getattr(stored, k) != v for k, v in fields.items()):
        previous = _snapshot(stored)
        for key, value in fields.items():
            setattr(stored, key, value)
        stored.evaluated_at = now
        stored.save()
        if stored.is_primary:
            period_evaluated.send(PeriodResult, result=stored, previous=previous)
    return stored


@transaction.atomic
def evaluate_habit(habit: Habit, now: datetime | None = None) -> Habit:
    """Recompute closed periods, streaks, horizons and milestones of one habit."""
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    habit = Habit.objects.select_for_update(of=("self",)).select_related("user").get(id=habit.id)
    now = now or timezone.now()
    today = local_today(habit.user, now)
    versions = versions_of(habit)
    if not versions or habit.start_date > today:
        return habit
    close_calendar_days(habit, versions, today)
    plan = plan_for(habit, today, versions)
    stored = {
        (r.horizon, r.period_start): r
        for r in PeriodResult.objects.filter(habit=habit).order_by("period_start")
    }
    kept: set[tuple[str, date]] = set()
    by_horizon: dict[str, list[PeriodResult]] = defaultdict(list)
    open_outcomes: dict[str, Outcome | None] = {}
    for horizon in plan.horizons():
        for start, end in plan.periods(horizon, today):
            outcome = plan.outcome(horizon, start, end)
            if end >= today:
                open_outcomes[horizon] = outcome
                continue
            if outcome is None:
                continue
            key = (horizon, start)
            kept.add(key)
            by_horizon[horizon].append(_store(habit, plan, outcome, stored.get(key), now))
    for key, result in stored.items():
        if key not in kept:
            result.delete()

    broken = _apply_streaks(habit, plan, by_horizon, open_outcomes)
    habit.save()
    _announce_streak(habit, broken, today)
    _close_horizons(habit, plan, today, now)
    primary = sorted(
        (r for rows in by_horizon.values() for r in rows if r.is_primary),
        key=lambda r: r.period_start,
    )
    _apply_milestones(habit, primary, now, plan.archived)
    _propose_limit(habit, plan, by_horizon.get(WEEK, []), today)
    habit_evaluated.send(Habit, habit=habit)
    return habit


# R9 by frequency (flow 18 decision 1): the unit of each primary horizon and
# how many units one of its periods counts.
MILESTONE_UNIT = {
    DAY: MilestoneUnit.DAYS,
    WEEK: MilestoneUnit.WEEKS,
    BIWEEKLY_HORIZON: MilestoneUnit.WEEKS,
    MONTH: MilestoneUnit.MONTHS,
    QUARTER: MilestoneUnit.MONTHS,
}
MILESTONE_STEP = {BIWEEKLY_HORIZON: 2, QUARTER: 3}
# The shortest run, in its unit, whose end gets a notice (flow 18 decision 8).
LOST_STREAK_MINIMUM = 3


def _runs(
    results: list[PeriodResult], unit: str, archived: Callable[[date], bool] = _never
) -> list[tuple[date, int]]:
    """Streak runs of `unit` as (first met period start, length in `unit`). A frozen
    period keeps the run alive but adds nothing (flow 19); a period of another unit
    ends the run; archived days are not counted."""
    runs: list[list[Any]] = []  # start, end, length, frozen days
    open_run = False
    for result in results:
        if MILESTONE_UNIT[result.horizon] != unit:
            open_run = False
        elif result.met_minimum:
            if not open_run:
                runs.append([result.period_start, result.period_end, 0, 0])
                open_run = True
            runs[-1][1] = result.period_end
            runs[-1][2] += MILESTONE_STEP.get(result.horizon, 1)
        elif result.protected_by_freeze:
            if open_run:
                runs[-1][3] += (result.period_end - result.period_start).days + 1
        else:
            open_run = False
    if unit != MilestoneUnit.DAYS:
        return [(start, length) for start, _end, length, _frozen in runs]
    out: list[tuple[date, int]] = []
    for start, end, _length, frozen in runs:
        span = (end - start).days + 1
        skipped = sum(1 for i in range(span) if archived(start + timedelta(days=i)))
        out.append((start, span - skipped - frozen))
    return out


def _apply_streaks(
    habit: Habit,
    plan: Plan,
    by_horizon: dict[str, list[PeriodResult]],
    open_outcomes: dict[str, Outcome | None],
) -> list[Break]:
    """Streaks per streak horizon; `streak_after` on every row; the habit caches its own.
    Answers what the failed periods of its own streak broke, oldest first."""
    own_horizon = STREAK_OF[primary_horizon(habit.frequency)]
    broken: list[Break] = []
    rows_by_streak: dict[str, list[PeriodResult]] = defaultdict(list)
    for horizon, rows in by_horizon.items():
        rows_by_streak[STREAK_OF[horizon]].extend(rows)
    streak_horizons = {STREAK_OF[h] for h in plan.horizons()}
    existing = {s.horizon: s for s in HabitStreak.objects.filter(habit=habit)}
    for streak_horizon in streak_horizons:
        rows = sorted(rows_by_streak.get(streak_horizon, []), key=lambda r: r.period_start)
        streak = best = 0
        started: date | None = None
        for row in rows:
            if row.met_minimum:
                if streak == 0:
                    started = row.period_start
                streak += STREAK_STEP.get(row.horizon, 1)
            elif not row.protected_by_freeze:  # a frozen period neither adds nor breaks
                if streak_horizon == own_horizon and streak:
                    broken.append(Break(row.period_start, row.period_end, streak, row is rows[-1]))
                streak, started = 0, None
            best = max(best, streak)
            if row.streak_after != streak:
                row.streak_after = streak
                row.save(update_fields=["streak_after", "updated_at"])
        for horizon, outcome in open_outcomes.items():
            if STREAK_OF[horizon] != streak_horizon or outcome is None:
                continue
            if habit.kind == HabitKind.POSITIVE and outcome.met_minimum:
                if streak == 0:
                    started = outcome.start
                streak += STREAK_STEP.get(horizon, 1)
        best = max(best, streak)
        row_obj = existing.get(streak_horizon) or HabitStreak(
            user=habit.user, habit=habit, horizon=streak_horizon
        )
        if (row_obj.current, row_obj.best, row_obj.started_on) != (streak, best, started) or (
            row_obj._state.adding
        ):
            row_obj.current, row_obj.best, row_obj.started_on = streak, best, started
            row_obj.save()
        existing[streak_horizon] = row_obj
    own = existing.get(own_horizon)
    habit.current_streak = own.current if own else 0
    habit.best_streak = own.best if own else 0
    return broken


def _announce_streak(habit: Habit, broken: list[Break], today: date) -> None:
    """Flow 18 decision 8: the run the last closed period ended, when it was worth a
    notice. Only a period that just closed counts, so an edit of an old one tells
    nothing; `broken` lets the notice of a run that was put back go away."""
    horizon = primary_horizon(habit.frequency)
    last = broken[-1] if broken else None
    lost = None
    if (
        last is not None
        and last.latest
        and habit.status == HabitStatus.ACTIVE
        and last.end >= today - timedelta(days=7)
    ):
        length = last.length * (MILESTONE_STEP[QUARTER] if horizon == QUARTER else 1)
        if length >= LOST_STREAK_MINIMUM:
            lost = {
                "period_start": last.start,
                "length": length,
                "unit": MILESTONE_UNIT[horizon],
            }
    streak_checked.send(Habit, habit=habit, broken={b.start for b in broken}, lost=lost)


def _close_horizons(habit: Habit, plan: Plan, today: date, now: datetime) -> None:
    """Close every past horizon on the 90% rule and open the next one (ADR 0019 section 5)."""
    horizons = list(HabitHorizon.objects.filter(habit=habit).order_by("start_date"))
    for horizon in horizons:
        if horizon.end_date >= today or horizon.result == HorizonResult.DROPPED:
            continue
        items = [
            i
            for i in plan.items
            if horizon.start_date <= i.slot.end <= horizon.end_date
            and not plan.touches_archive(i.slot.start, i.slot.end)
        ]
        if not items:
            continue  # nothing due outside the archived days: the horizon stays open
        outcomes = [
            scoring.slot_outcome(
                habit.kind,
                i.version.minimum,
                i.version.target,
                i.slot,
                plan.values,
                partial(_allowed, i.schedule),
            )
            for i in items
        ]
        result = scoring.period_outcome(outcomes, scoring.NINETY_PERCENT)
        state = (
            HorizonResult.FAILED
            if result is None or result.state == scoring.FAILED
            else HorizonResult.APPROVED
        )
        pct = result.compliance_pct if result else None
        changed = (horizon.result, horizon.compliance_pct) != (state, pct)
        first_close = horizon.closed_at is None
        if first_close:
            horizon.closed_at = now
            changed = True
        if state == HorizonResult.APPROVED and horizon.archive_offered_at is None:
            horizon.archive_offered_at = now
            changed = True
        if changed:
            horizon.result, horizon.compliance_pct = state, pct
            horizon.save()
        if first_close:
            horizon_closing.send(HabitHorizon, horizon=horizon)  # the bonus, in this transaction
            transaction.on_commit(partial(horizon_closed.send, HabitHorizon, horizon=horizon))
    if habit.status != HabitStatus.ACTIVE:
        return
    from habits.services.habits import open_horizon

    last = horizons[-1] if horizons else None
    while last is not None and last.end_date < today:
        last = open_horizon(habit, last.end_date + timedelta(days=1))


def _apply_milestones(
    habit: Habit,
    primary: list[PeriodResult],
    now: datetime,
    archived: Callable[[date], bool] = _never,
) -> None:
    """R9: one milestone per unit, threshold and streak; broken streaks revoke them.

    The unit follows the current frequency; milestones of another unit (runs of
    an earlier frequency) are left as they are.
    """
    unit = MILESTONE_UNIT[primary_horizon(habit.frequency)]
    valid: set[tuple[int, date]] = set()
    for start, length in _runs(primary, unit, archived):
        valid.update((t, start) for t in MILESTONE_THRESHOLDS[unit] if length >= t)
    existing = {
        (m.threshold, m.streak_started_on): m
        for m in Milestone.objects.filter(habit=habit, threshold_unit=unit)
    }
    for key in sorted(valid - set(existing)):
        milestone = Milestone.objects.create(
            user=habit.user,
            habit=habit,
            threshold=key[0],
            threshold_unit=unit,
            streak_started_on=key[1],
            achieved_at=now,
        )
        transaction.on_commit(partial(milestone_achieved.send, Milestone, milestone=milestone))
    for key, milestone in existing.items():
        if key in valid and milestone.revoked_at is not None:
            milestone.revoked_at = None
            milestone.save(update_fields=["revoked_at", "updated_at"])
            transaction.on_commit(partial(milestone_achieved.send, Milestone, milestone=milestone))
        elif key not in valid and milestone.revoked_at is None:
            milestone.revoked_at = now
            milestone.save(update_fields=["revoked_at", "updated_at"])
            transaction.on_commit(partial(milestone_revoked.send, Milestone, milestone=milestone))


def _propose_limit(habit: Habit, plan: Plan, weeks: list[PeriodResult], today: date) -> None:
    """Flow 18 decision 5 (ADR 0019 section 5): after an approved week of a quit
    habit, propose its highest due day as the new limit when that day is below
    the limit and not below the target. Only the week that just closed counts,
    so a retroactive edit of an old week proposes nothing."""
    if habit.kind != HabitKind.NEGATIVE or habit.status != HabitStatus.ACTIVE or not weeks:
        return
    week = weeks[-1]
    if week.period_end < today - timedelta(days=7) or week.state == scoring.FAILED:
        return
    due_days: set[date] = set()
    for item in plan.items_in(WEEK, week.period_start, week.period_end):
        span = (item.slot.end - item.slot.start).days + 1
        due_days.update(
            day
            for day in (item.slot.start + timedelta(days=i) for i in range(span))
            if item.is_day or _allowed(item.schedule, day)
        )
    if not due_days:
        return
    current = plan.versions[-1]
    highest = max(plan.values.get(day, 0) for day in due_days)
    if current.target <= highest < current.minimum:
        transaction.on_commit(
            partial(
                limit_proposed.send,
                Habit,
                habit=habit,
                period_start=week.period_start,
                current_limit=current.minimum,
                proposed_limit=highest,
            )
        )


def evaluate_user(user: Any, now: datetime | None = None) -> int:
    """Hourly job entry: apply due configuration versions and evaluate every habit."""
    from habits.services.habits import apply_due_configs

    now = now or timezone.now()
    today = local_today(user, now)
    apply_due_configs(user, today)
    adopt_calendar_days(user, today)
    count = 0
    for habit in Habit.objects.live().filter(user=user):
        evaluate_habit(habit, now)
        count += 1
    user.last_period_evaluation_at = now
    user.save(update_fields=["last_period_evaluation_at", "updated_at"])
    user_evaluated.send(type(user), user=user, now=now)
    return count
