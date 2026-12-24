"""Builders for rule tests: habits that started in the past, logs on given days."""

import itertools
import uuid
from datetime import UTC, date, datetime, timedelta

from categories.models import LifeArea, LifeCategory, Subcategory, UnitSuggestion
from categories.services.tree import seed_tree
from core.enums import HabitKind, Polarity
from habits.models import RULE_FIELDS, Habit, HabitConfigVersion
from habits.services.habits import _streak_rows, open_horizon, title_key
from tracking.models import HabitLog

# Monday 9 November 2026, 15:00 UTC = 10:00 in America/Bogota.
NOW = datetime(2026, 11, 9, 15, 0, tzinfo=UTC)
TODAY = date(2026, 11, 9)

_titles = itertools.count(0)
_LETTERS = "abcdefghijklmnopqrstuvwxyz"


def _title() -> str:
    """Habit aa, Habit ab, ...: titles cannot have digits (R24)."""
    n = next(_titles)
    word = ""
    while True:
        n, rest = divmod(n, len(_LETTERS))
        word = _LETTERS[rest] + word
        if n == 0:
            break
    return f"Habit {word.rjust(2, 'a')}"


def subcategory(kind: str = HabitKind.POSITIVE) -> Subcategory:
    """A factory subcategory of the polarity that gives `kind`."""
    polarity = Polarity.BUILD if kind == HabitKind.POSITIVE else Polarity.QUIT
    rows = Subcategory.objects.live().filter(user__isnull=True, polarity=polarity)
    if not rows.exists():  # transactional tests flush the migration seed
        seed_tree(LifeArea, LifeCategory, Subcategory, UnitSuggestion)
    return rows.order_by("category__area__sort_order", "category__sort_order", "sort_order").first()


def make_habit(user, start: date, **config) -> Habit:
    """A habit created on `start`, with its first version, horizon and streak rows."""
    kind = config.pop("kind", HabitKind.POSITIVE)
    defaults = {
        "unit": "milliliters",
        "minimum": 0 if kind == HabitKind.NEGATIVE else 1500,
        "target": 0 if kind == HabitKind.NEGATIVE else 1500,
        "frequency": "daily",
    }
    if config.get("unit") == "yes_no" and kind == HabitKind.POSITIVE:
        defaults.update(minimum=1, target=1)
    defaults.update(config)
    if "target" not in config:
        defaults["target"] = defaults["minimum"]
    title = defaults.pop("title", None) or _title()
    rules = {k: defaults.pop(k) for k in RULE_FIELDS if k in defaults}
    habit = Habit.objects.create(
        user=user,
        kind=kind,
        subcategory=defaults.pop("subcategory", None) or subcategory(kind),
        title=title,
        title_key=title_key(title),
        start_date=start,
        config_effective_from=start,
        **rules,
        **defaults,
    )
    HabitConfigVersion.objects.create(user=user, habit=habit, effective_from=start, **rules)
    open_horizon(habit, start)
    _streak_rows(habit)
    return habit


def log(habit: Habit, day: date, value: int | None = None, **extra) -> HabitLog:
    """One log; yes/no habits count 1 and quit habits default to 0 (a clean day)."""
    if value is None:
        value = 1 if habit.unit == "yes_no" and habit.kind == HabitKind.POSITIVE else 0
    return HabitLog.objects.create(
        id=uuid.uuid4(),
        user=habit.user,
        habit=habit,
        local_date=day,
        value=int(value),
        source="manual",
        client_created_at=NOW,
        updated_at=NOW,
        **extra,
    )


def days_before(n: int) -> date:
    return TODAY - timedelta(days=n)
