"""Compare the stored reports with the same ones built today, and save them on request.

    python manage.py recalculate_reports
    python manage.py recalculate_reports --user <id> --apply required

Without `--apply` it only prints what would change. `required` fills the times each habit
needs and keeps every stored figure; `all` saves the rebuilt report.
"""

from collections import Counter
from typing import Any

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from reports.models import Report
from reports.services import recalculation


class Command(BaseCommand):
    help = "Preview, or save with --apply, the recalculation of the stored reports."

    def add_arguments(self, parser: Any) -> None:
        parser.add_argument("--user", help="The id of one user; every user without it.")
        parser.add_argument("--apply", choices=recalculation.MODES, default=None)

    def handle(self, *args: Any, user: str | None, apply: str | None, **options: Any) -> None:
        reports = Report.objects.order_by("user_id", "horizon", "period_start")
        if user:
            try:
                reports = reports.filter(user_id=user)
            except ValidationError as error:
                raise CommandError("--user is the id of a user.") from error
        ids = list(reports.values_list("pk", flat=True))
        if apply:
            saved = sum(recalculation.apply(pk, apply) for pk in ids)
            self.stdout.write(f"Saved {saved} of {len(ids)} reports (mode {apply}).")
            return
        with transaction.atomic():
            self._preview(ids)
            # The preview writes nothing; this keeps it so whatever the builder does.
            transaction.set_rollback(True)

    def _preview(self, ids: list[Any]) -> None:
        totals: Counter[str] = Counter()
        other: Counter[str] = Counter()
        for pk in ids:
            report = Report.objects.select_related("user").get(pk=pk)
            found = recalculation.compare(report)
            totals["habits without required"] += found.missing
            totals["still without it in mode required"] += (
                found.missing if found.skipped else found.unfilled
            )
            kind = "skipped" if found.skipped else "same" if found.same else "different"
            totals[kind] += 1
            other.update(found.other)
            if found.skipped or found.changes:
                totals["with other figures"] += bool(found.changes)
                self.stdout.write(
                    f"{report.horizon} {report.period_start} user {report.user_id}"
                    + (f": skipped, {found.skipped}" if found.skipped else "")
                )
            for name, figure, before, after in found.changes:
                self.stdout.write(f"  {name} {figure}: {before} -> {after}")
        self.stdout.write(f"Reports: {len(ids)}")
        for name, count in totals.items():
            self.stdout.write(f"  {name}: {count}")
        if other:
            self.stdout.write("Other fields that differ, by number of reports:")
            for name, count in sorted(other.items()):
                self.stdout.write(f"  {name}: {count}")
        self.stdout.write("Nothing was saved.")
