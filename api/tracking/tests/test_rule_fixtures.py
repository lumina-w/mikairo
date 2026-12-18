"""R3 and R4 against the shared fixtures that the web rule mirror also runs
(api/docs/quality/fixtures/period-evaluation.json)."""

import json
from collections import defaultdict
from datetime import date
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from core.enums import HabitKind
from core.periods import period_bounds
from tracking.services.evaluation import Period, evaluate_period

FIXTURES = Path(__file__).resolve().parents[2] / "docs" / "quality" / "fixtures"
CASES: list[dict[str, Any]] = json.loads((FIXTURES / "period-evaluation.json").read_text())["cases"]


def _decimal(value: float | None) -> Decimal | None:
    return None if value is None else Decimal(str(value))


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_period_evaluation_fixture(case: dict[str, Any]) -> None:
    spec = case["habit"]
    start = date.fromisoformat(case["period"]["start"])
    end = date.fromisoformat(case["period"]["end"])
    assert period_bounds(spec["frequency"], start, case["week_start_day"]) == (start, end)

    version = SimpleNamespace(
        frequency=spec["frequency"],
        schedule_days=None,
        minimum=_decimal(spec["minimum"]),
        target=_decimal(spec["target"]),
        times_per_period=spec["times_per_period"],
    )
    kind = HabitKind.NEGATIVE if spec["kind"] == "negative" else HabitKind.POSITIVE
    habit = SimpleNamespace(kind=kind, start_date=start)
    values: dict[date, Decimal] = defaultdict(lambda: Decimal("0"))
    relapses: set[date] = set()
    for log in case["logs"]:
        day = date.fromisoformat(log["local_date"])
        if log["negative_status"] == "relapse":
            relapses.add(day)
        elif log["value"] is not None:
            values[day] += Decimal(str(log["value"]))

    outcome = evaluate_period(
        habit,  # type: ignore[arg-type]
        Period(start, end, version),  # type: ignore[arg-type]
        values,
        relapses,
    )

    expected = case["expected"]
    assert outcome is not None
    assert outcome.total_value == Decimal(str(expected["period_value"]))
    assert outcome.met_minimum is expected["met_minimum"]
    assert outcome.met_target is expected["met_target"]
    if "qualifying_days" in expected:
        assert outcome.qualifying_days == expected["qualifying_days"]
