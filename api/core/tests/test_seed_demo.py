"""TEMPORARY, with the `seed_demo` command: it never runs outside local development."""

from datetime import UTC, datetime
from itertools import pairwise

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from core.management.commands.seed_demo import free_spans
from core.management.commands.seed_demo_data import SERIES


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
