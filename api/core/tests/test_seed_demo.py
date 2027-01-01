"""TEMPORARY, with the `seed_demo` command: it never runs outside local development."""

from collections import Counter
from datetime import UTC, datetime
from itertools import pairwise

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from core.management.commands.seed_demo import free_spans
from core.management.commands.seed_demo_data import (
    EXTRA_GOALS,
    MONTHLY,
    NEXT_WEEK_GOAL,
    SERIES,
    WEEKLY,
)


@pytest.mark.django_db
def test_seed_demo_refuses_without_debug(settings):
    settings.DEBUG = False
    with pytest.raises(CommandError, match="DEBUG"):
        call_command("seed_demo")
    assert not get_user_model().objects.exists()


@pytest.mark.parametrize("weekday", range(1, 8))
def test_demo_blocks_never_overlap(weekday):
    blocks = sorted(
        (hour * 60, hour * 60 + minutes, title)
        for _calendar, title, weekdays, hour, minutes in SERIES.values()
        if weekday in weekdays
    )
    for (_start, end, title), (start, _end, following) in pairwise(blocks):
        assert end <= start, f"{title} overlaps {following}"


def test_demo_periods_have_several_goals_and_never_more_than_three():
    periods = [spec["body"]["period_start"] for spec in MONTHLY.values()]
    periods = [("monthly", start) for start in periods]
    periods += [("weekly", str(start)) for start in WEEKLY]
    periods += [(body["horizon"], body["period_start"]) for *_, body, _readings in EXTRA_GOALS]
    count = Counter(periods)
    assert max(count.values()) == 3
    assert {period for period, goals in count.items() if goals > 1} == {
        ("monthly", "2026-12-01"),
        ("monthly", "2027-01-01"),
        ("weekly", "2026-12-28"),
    }


def test_demo_goals_have_a_category_of_their_area():
    goals = [spec["body"] for spec in MONTHLY.values()] + [body for *_, body, _ in EXTRA_GOALS]
    goals += [*WEEKLY.values(), NEXT_WEEK_GOAL]
    for goal in goals:
        area = goal["category"].split(".")[0]
        assert goal.get("area", area) == area, goal["title"]


def test_open_blocks_fill_only_the_free_hours():
    def at(hour: int, minute: int = 0) -> datetime:
        return datetime(2026, 12, 30, hour, minute, tzinfo=UTC)

    busy = [(at(15), at(16)), (at(9), at(10, 30)), (at(10), at(10, 15)), (at(10, 40), at(12))]
    # The ten minutes before 10:40 are too short for a block.
    assert free_spans(at(6), at(23), busy) == [
        (at(6), at(9)),
        (at(12), at(15)),
        (at(16), at(23)),
    ]
    assert free_spans(at(6), at(9), [(at(5), at(10))]) == []


@pytest.mark.django_db
def test_open_blocks_need_the_demo_account(settings):
    settings.DEBUG = True
    with pytest.raises(CommandError, match="no demo account"):
        call_command("seed_demo", open_blocks=True)
