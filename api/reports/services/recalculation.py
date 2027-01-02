"""Recalculation of the stored reports: what would change, and how it is saved.

`compare` writes nothing. `apply` writes only the payload of one report: no notice, coin
or streak, and `read_at` stays."""

import copy
from dataclasses import dataclass, field
from typing import Any

from django.db import transaction
from django.utils import timezone

from reports.models import Report, ReportHorizon
from reports.services.builder import NOT_EVALUATED, build, period_of
from tracking import scoring

# What each mode saves: only the missing `required`, or the whole payload again.
REQUIRED = "required"
ALL = "all"
MODES = (REQUIRED, ALL)

FIGURES = ("result", "due", "met", "at_target", "compliance_pct", "coins")


@dataclass
class Comparison:
    """A stored report against the same one built today."""

    report: Report
    # Nothing to compare with: its habits are gone, or its week starts on another day now.
    skipped: str | None = None
    # (what, figure, stored, rebuilt): `summary`, a habit id or `kind:key` of a group.
    changes: list[tuple[str, str, Any, Any]] = field(default_factory=list)
    # Other fields and sections that differ, by name only: titles and goals are personal.
    other: set[str] = field(default_factory=set)
    # Habits that lack `required`, and those that would still lack it in the mode `required`.
    missing: int = 0
    unfilled: int = 0
    rebuilt: dict[str, Any] = field(default_factory=dict)
    filled: dict[str, Any] = field(default_factory=dict)

    @property
    def same(self) -> bool:
        return not (self.skipped or self.changes or self.other)


def _agrees(line: dict[str, Any], required: int) -> bool:
    """Whether `required` tells the result the line already has."""
    if line["at_target"] >= required:
        return bool(line["result"] == scoring.APPROVED_TARGET)
    expected = scoring.APPROVED if line["met"] >= required else scoring.FAILED
    return bool(line["result"] == expected)


def _required_of(line: dict[str, Any], rebuilt: dict[str, Any] | None, horizon: str) -> int | None:
    """What a stored line needed, from its own figures; None when they do not tell it."""
    if line["result"] == NOT_EVALUATED:
        return None
    due = line["due"]
    ninety = scoring.required_for(scoring.NINETY_PERCENT, due)
    required: int | None = None
    if line["source"] == "days" or horizon == ReportHorizon.YEAR or ninety == due:
        # Pooled lines always take 90%, and up to 9 occurrences both rules ask for all.
        required = ninety
    elif rebuilt and rebuilt["source"] == line["source"] and rebuilt["due"] == due:
        required = rebuilt["required"]
    return required if required is not None and _agrees(line, required) else None


def _fill(payload: dict[str, Any], rebuilt: dict[str, Any], horizon: str) -> dict[str, Any]:
    """The stored payload with the `required` its habits lack and nothing else changed."""
    filled = copy.deepcopy(payload)
    lines = {line["habit"]: line for line in rebuilt["habits"]}
    for line in filled["habits"]:
        if line.get("required") is None:
            line["required"] = _required_of(line, lines.get(line["habit"]), horizon)
    return filled


def _lacks(line: dict[str, Any]) -> bool:
    return line["result"] != NOT_EVALUATED and line.get("required") is None


def compare(report: Report) -> Comparison:
    """Build the report again and tell what differs. It writes nothing."""
    out = Comparison(report)
    stored = report.payload
    out.missing = sum(1 for line in stored["habits"] if _lacks(line))
    bounds = period_of(report.user, report.horizon, report.period_start)
    if bounds != (report.period_start, report.period_end):
        out.skipped = "other period"
        return out
    rebuilt = build(report.user, report.horizon, report.period_start)
    if not rebuilt["habits"]:
        out.skipped = "no habits"
        return out
    out.rebuilt = rebuilt
    out.filled = _fill(stored, rebuilt, report.horizon)
    out.unfilled = sum(1 for line in out.filled["habits"] if _lacks(line))

    def contrast(name: str, kind: str, old: dict[str, Any], new: dict[str, Any]) -> None:
        for key in sorted(old.keys() | new.keys()):
            if key == "required" and kind == "habit":
                continue
            if old.get(key) == new.get(key):
                continue
            if key in FIGURES:
                out.changes.append((name, key, old.get(key), new.get(key)))
            else:
                out.other.add(f"{kind}.{key}")

    contrast("summary", "summary", stored["summary"], rebuilt["summary"])
    sides = [{line["habit"]: line for line in side["habits"]} for side in (stored, rebuilt)]
    groups = [{f"{g['kind']}:{g['key']}": g for g in side["groups"]} for side in (stored, rebuilt)]
    for kind, (before, after) in (("habit", sides), ("group", groups)):
        for key in before.keys() | after.keys():
            if key in before and key in after:
                contrast(key, kind, before[key], after[key])
            else:
                out.changes.append((key, kind, key in before, key in after))
    out.other |= {
        key
        for key in stored.keys() | rebuilt.keys()
        if key not in ("summary", "habits", "groups") and stored.get(key) != rebuilt.get(key)
    }
    return out


def apply(report_id: Any, mode: str) -> bool:
    """Save one report in its own transaction; False when there is nothing to save."""
    if mode not in MODES:
        raise ValueError(mode)
    with transaction.atomic():
        report = Report.objects.select_for_update(of=("self",)).filter(pk=report_id).first()
        if report is None:
            return False
        found = compare(report)
        if found.skipped:
            return False
        payload = found.filled if mode == REQUIRED else found.rebuilt
        if payload == report.payload:
            return False
        report.payload = payload
        fields = ["payload", "updated_at"]
        if mode == ALL:
            report.generated_at = timezone.now()
            fields.append("generated_at")
        report.save(update_fields=fields)
    return True
