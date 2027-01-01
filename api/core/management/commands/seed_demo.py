"""TEMPORARY: one fictitious account with four months of use, to look at every module.

Only for the local stack: the command refuses to run unless DEBUG is on. It walks
from 01-09-2026 to the present, moving the clock day by day, and does everything
through the API, so results, streaks, coins, milestones, reports and notifications
come from the real rules. Running it again deletes and rebuilds the demo account
and touches no other. Remove it before the work branch goes to `dev`
(`ROADMAP.md`).
"""

import io
import json
import random
import uuid
from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from functools import partial
from typing import Any
from unittest import mock
from zoneinfo import ZoneInfo

from allauth.account.models import EmailAddress
from celery import current_app
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from PIL import Image, ImageColor, ImageDraw
from rest_framework.test import APIClient
from rest_framework.views import APIView

from accounts.models import OnboardingAnswers
from accounts.services.photo import set_photo
from categories.models import Subcategory
from core import registry
from core.management.commands import seed_demo_data as data
from habits.models import Habit
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from integrations.providers.google import SCOPES
from tracking.models import Milestone, PeriodResult
from tracking.services.evaluation import evaluate_habit, evaluate_user

API = "/api/v1"
EMAIL = "demo@example.com"
# Days of calendar after today: the whole next quarter.
AHEAD = 95
PASSWORD = "Demo-Local-2026"  # noqa: S105  # nosec B105
TZ = ZoneInfo("America/Bogota")
START = date(2026, 9, 1)
UNREAD = 5
# The shortest free time of a day worth a block.
SHORTEST_OPEN = timedelta(minutes=15)


class Clock:
    """The present of the simulation; every reading moves it a little forward."""

    def __init__(self, start: datetime) -> None:
        self.current = start

    def __call__(self) -> datetime:
        self.current += timedelta(milliseconds=1)
        return self.current

    def move_to(self, moment: datetime) -> None:
        self.current = max(self.current, moment)


def free_spans(
    opens: datetime, closes: datetime, busy: list[tuple[datetime, datetime]]
) -> list[tuple[datetime, datetime]]:
    """The free time between `opens` and `closes` around the busy spans."""
    spans, cursor = [], opens
    for start, end in [*sorted(busy), (closes, closes)]:
        if start - cursor >= SHORTEST_OPEN:
            spans.append((cursor, start))
        cursor = max(cursor, end)
    return spans


def picture(name: str, size: tuple[int, int], seed: int) -> SimpleUploadedFile:
    """A flat landscape (sky, sun and three hills) in one of the demo palettes."""
    rng = random.Random(seed)  # noqa: S311  # nosec B311
    sky, glow, *hills = data.PALETTES[seed % len(data.PALETTES)]
    width, height = size
    image = Image.new("RGB", size, sky)
    draw = ImageDraw.Draw(image)
    a, b = ImageColor.getrgb(sky), ImageColor.getrgb(glow)
    for y in range(height):
        share = y / height
        draw.line(
            [(0, y), (width, y)],
            fill=tuple(round(p + (q - p) * share) for p, q in zip(a, b, strict=True)),
        )
    x, r = rng.randint(width // 5, width * 4 // 5), height // 9
    draw.ellipse([x - r, height // 3 - r, x + r, height // 3 + r], fill="#fff7e0")
    for layer, color in enumerate(hills):
        base = height * (55 + layer * 14) // 100
        points = [(0, height)]
        for step in range(9):
            points.append((width * step // 8, base + rng.randint(-height // 12, height // 12)))
        draw.polygon([*points, (width, height)], fill=color)
    output = io.BytesIO()
    image.save(output, "PNG")
    return SimpleUploadedFile(f"{name}.png", output.getvalue(), content_type="image/png")


class Command(BaseCommand):
    help = "TEMPORARY: rebuild the fictitious demo account with every module in use (local only)."

    def add_arguments(self, parser: Any) -> None:
        parser.add_argument(
            "--open-blocks",
            action="store_true",
            help="Only fill the free hours of the existing account with blocks; it keeps its data.",
        )

    def handle(self, *args: Any, **options: Any) -> None:
        if not settings.DEBUG:
            raise CommandError("seed_demo only runs with DEBUG on (local development).")
        self.end = timezone.now()
        self.today = self.end.astimezone(TZ).date()
        if options["open_blocks"]:
            series = CalendarEventSeries.objects.filter(
                user__email=EMAIL, external_id="demo-deep_work"
            ).first()
            if series is None:
                raise CommandError("There is no demo account yet: run seed_demo first.")
            self.stdout.write(f"{self.open_blocks(series)} blocks added.")
            return
        if self.today <= START + timedelta(days=120) and self.today < date(2026, 12, 20):
            raise CommandError("seed_demo tells a story that ends after 20-12-2026.")
        # Repeatable fictitious data, not security.
        self.rng = random.Random(2026)  # noqa: S311  # nosec B311
        self.failures: list[str] = []
        self.pending: list[tuple[str, dict[str, Any]]] = []
        self.habits: dict[str, dict[str, Any]] = {}
        self.goals: dict[str, dict[str, Any]] = {}
        self.objectives: dict[str, dict[str, Any]] = {}
        self.backlog: dict[str, list[str]] = {}
        self.remove_account()
        self.clock = Clock(self.moment(START, 6))
        eager = current_app.conf.task_always_eager
        current_app.conf.task_always_eager = True
        try:
            with (
                mock.patch("django.utils.timezone.now", self.clock),
                mock.patch.object(APIView, "check_throttles", lambda *_: None),
                mock.patch("tracking.services.logs.evaluate_habit", self.evaluate_later),
                mock.patch("focus.services.sessions.evaluate_habit", self.evaluate_later),
            ):
                self.create_account()
                self.create_calendar()
                self.live()
                self.finish()
        finally:
            current_app.conf.task_always_eager = eager
            for failure in self.failures[:40]:
                self.stderr.write(failure)
        if self.failures:
            raise CommandError(f"{len(self.failures)} calls failed; the account is incomplete.")
        self.stdout.write(f"Demo account ready: {EMAIL} (password in {__name__}.PASSWORD).")

    # ------------------------------------------------------------------ helpers

    def moment(self, day: date, hour: float) -> datetime:
        return datetime.combine(day, time(), TZ) + timedelta(hours=hour)

    def new_id(self) -> str:
        return str(uuid.UUID(int=self.rng.getrandbits(128), version=4))

    def stamp(self) -> str:
        return self.clock().isoformat()

    def call(self, method: str, path: str, body: Any = None, **extra: Any) -> Any:
        """One API request as the demo user; a refusal is kept and reported at the end."""
        client = APIClient(SERVER_NAME="localhost")
        client.force_authenticate(get_user_model().objects.get(id=self.user_id))
        headers = {"HTTP_IDEMPOTENCY_KEY": self.new_id(), **extra.pop("headers", {})}
        response = getattr(client, method)(
            f"{API}{path}", body, format=extra.pop("format", "json"), **headers
        )
        payload = json.loads(response.content) if response.content else None
        if response.status_code >= 400:
            day = self.clock.current.astimezone(TZ).date()
            self.failures.append(
                f"{day} {method.upper()} {path} {response.status_code} "
                f"{json.dumps(payload, ensure_ascii=False)[:400]} <- {str(body)[:200]}"
            )
        return payload

    def push(self, operations: list[tuple[str, dict[str, Any]]]) -> None:
        if not operations:
            return
        body = {
            "device_id": "demo",
            "operations": [{"entity": e, "op": "upsert", "data": d} for e, d in operations],
        }
        answer = self.call("post", "/sync/push", body)
        day = self.clock.current.astimezone(TZ).date()
        for result in (answer or {}).get("results", []):
            if result["status"] not in ("applied", "duplicate"):
                sent = operations[result["index"]]
                self.failures.append(f"{day} sync {json.dumps(result)[:300]} <- {str(sent)[:200]}")

    # ------------------------------------------------------------------ account

    def remove_account(self) -> None:
        """Delete the previous demo account, and only that one."""
        user = get_user_model().objects.filter(email=EMAIL).first()
        if user is None:
            return
        for purger in registry.purgers():
            purger(user)
        # The rows that protect others go first.
        PeriodResult.objects.filter(habit__user=user).delete()
        Habit.objects.filter(user=user).delete()
        user.delete()

    def create_account(self) -> None:
        now = self.clock()
        user = get_user_model().objects.create_user(
            email=EMAIL,
            password=PASSWORD,
            display_name="Valentina Ríos",
            locale="es",
            timezone=str(TZ),
            email_verified=True,
            privacy_policy_version=str(settings.PRIVACY_POLICY_VERSION),
            privacy_accepted_at=now,
            sensitive_data_consent_at=now,
            birth_date=date(1996, 4, 18),
            onboarding_completed_at=now,
        )
        self.user_id = user.id
        EmailAddress.objects.create(user=user, email=EMAIL, primary=True, verified=True)
        OnboardingAnswers.objects.create(user=user, **data.ONBOARDING)
        set_photo(user, picture("photo", (512, 512), 3))

    def create_calendar(self) -> None:
        """A connected calendar with its events; no token, so nothing ever calls Google."""
        user = get_user_model().objects.get(id=self.user_id)
        connection = CalendarConnection.objects.create(
            user=user,
            account_email=EMAIL,
            access_token="",  # nosec B106
            token_expires_at=self.moment(date(2036, 1, 1), 0),
            scopes=list(SCOPES),
            last_synced_at=self.end,
        )
        sources = {
            name: CalendarSource.objects.create(
                user=user,
                connection=connection,
                external_id=f"demo-{index}",
                name=name,
                color=color,
                is_primary=index == 0,
                included=included,
            )
            for index, (name, color, included) in enumerate(data.CALENDARS)
        }
        self.series: dict[str, str] = {}
        self.blocks: dict[tuple[str, date], CalendarEventInstance] = {}
        for key, (source, title, weekdays, hour, minutes) in data.SERIES.items():
            series = CalendarEventSeries.objects.create(
                user=user,
                source=sources[source],
                external_id=f"demo-{key}",
                title=title,
                recurrence="RRULE:FREQ=WEEKLY",
                is_recurring=True,
                last_seen_at=self.end,
            )
            self.series[key] = str(series.id)
            day = START
            while day <= self.today + timedelta(days=AHEAD):
                if day.isoweekday() in weekdays:
                    start = self.moment(day, hour)
                    self.blocks[key, day] = CalendarEventInstance.objects.create(
                        user=user,
                        series=series,
                        external_id=f"demo-{key}-{day}",
                        title=title,
                        start_at=start,
                        end_at=start + timedelta(minutes=minutes),
                    )
                day += timedelta(days=1)
        self.open_blocks(CalendarEventSeries.objects.get(id=self.series["deep_work"]))

    def open_blocks(self, series: CalendarEventSeries) -> int:
        """Blocks of the store in the hours no event takes, from today on, so a session can be
        started at any time but during an event without a habit. They never overlap another event.
        """
        added = 0
        for offset in range(AHEAD):
            day = self.today + timedelta(days=offset)
            opens, closes = self.moment(day, 0), self.moment(day + timedelta(days=1), 0)
            busy = CalendarEventInstance.objects.filter(
                user_id=series.user_id, start_at__lt=closes, end_at__gt=opens
            )
            spans = [(event.start_at, event.end_at) for event in busy]
            for start, end in free_spans(opens, closes, spans):
                CalendarEventInstance.objects.create(
                    user_id=series.user_id,
                    series=series,
                    external_id=f"demo-open-{start.isoformat()}",
                    title="Rato libre para la tienda",
                    start_at=start,
                    end_at=end,
                )
                added += 1
        return added

    # -------------------------------------------------------------- day by day

    def live(self) -> None:
        story = self.story()
        day = START
        while day <= self.today:
            plan: list[tuple[float, Callable[[], None]]] = []
            if self.evaluates_on(day):
                plan.append((5, self.evaluate))
            plan += [(hour, step) for on, hour, step in story if on == day]
            plan += self.sessions(day)
            plan += [(21.5 if day < self.today else h, s) for h, s in self.logs(day)]
            for hour, step in sorted(plan, key=lambda item: item[0]):
                at = self.moment(day, hour)
                if at > self.end:
                    continue
                self.clock.move_to(at)
                step()
            self.flush()
            if day.day == 1 or day.day == 15:
                self.stdout.write(f"{day}: {len(self.failures)} refused calls")
            day += timedelta(days=1)
        self.clock.move_to(self.end)
        self.evaluate()

    def evaluates_on(self, day: date) -> bool:
        """The real job runs daily; here only when a period may close, since it rereads
        the whole history each time. Every run converges on the same results."""
        recent = day >= self.today - timedelta(days=10)
        return recent or day.day <= 3 or day.isoweekday() in (1, 4)

    def evaluate_later(self, habit: Any, now: datetime | None = None) -> Any:
        """What a log or a session triggers: left to the next `evaluate` in the past."""
        if self.clock.current.astimezone(TZ).date() < self.today - timedelta(days=1):
            return habit
        return evaluate_habit(habit, now)

    def evaluate(self) -> None:
        self.flush()
        evaluate_user(get_user_model().objects.get(id=self.user_id))

    def flush(self) -> None:
        pending, self.pending = self.pending, []
        self.push(pending)

    def logs(self, day: date) -> list[tuple[float, Callable[[], None]]]:
        steps: list[tuple[float, Callable[[], None]]] = []
        season = (day - START).days / 120
        for key, spec in data.HABITS.items():
            if spec.get("series") or day < spec.get("from", START) or day > spec.get("to", day):
                continue
            if not spec["due"](day):
                continue
            chance = spec["rate"] + spec.get("trend", 0) * season
            missed = key == data.MISSED_YESTERDAY and day == self.today - timedelta(days=1)
            for hour, value in self.values(spec, chance):
                step = self.log_step(key, day, hour, value)
                if not missed:
                    steps.append((hour, step))
        return steps

    def values(self, spec: dict[str, Any], chance: float) -> list[tuple[float, int]]:
        """What the day held: at the target, over the minimum, short of it or nothing."""
        body, roll, hour = spec["body"], self.rng.random(), spec["hour"]
        low, high, step = body["minimum"], body["target"], spec.get("step", 1)
        if low > high:  # to quit: less is better
            good = self.rng.randint(0, high) if roll < chance * 0.6 else self.rng.randint(high, low)
            value = good if roll < chance else low + self.rng.randint(1, max(1, low // 2))
            return [(hour, value // step * step)]
        if body["unit"] == "yes_no":
            return [(hour, 1)] if roll < chance else []
        if roll < chance * 0.6:
            value = self.rng.randint(high, high + high // 6)
        elif roll < chance:
            value = self.rng.randint(low, high)
        elif roll < chance + (1 - chance) * 0.5:
            value = low * self.rng.randint(30, 80) // 100
        else:
            return []
        value = value // step * step
        if not body.get("serving"):
            return [(hour, value)] if value else []
        serving = body["serving"]
        count = value // serving
        return [(hour + 12 * n / max(count, 1), serving) for n in range(count)]

    def log_step(self, key: str, day: date, hour: float, value: int) -> Callable[[], None]:
        spec = data.HABITS[key]
        moments = spec["body"].get("moments")
        note = self.rng.choice(spec["notes"]) if spec.get("notes") and self.chance(0.12) else None
        stopwatch = bool(spec.get("stopwatch")) and self.chance(spec.get("stopwatch_share", 0.15))

        def step() -> None:
            habit = self.habits.get(key)
            if habit is None:
                return
            if stopwatch and value and day < self.today:
                self.stopwatch(habit["id"], day, value)
                return
            stamp = self.stamp()
            row = {
                "id": self.new_id(),
                "habit": habit["id"],
                "local_date": str(day),
                "value": value,
                "source": "serving" if spec["body"].get("serving") else "manual",
                "client_created_at": stamp,
                "updated_at": stamp,
            }
            if moments:
                row["moment"] = moments[0 if hour < 12 else 1 if hour < 18 else 2]
            if note:
                row["note"] = note
            self.pending.append(("habit_log", row))

        return step

    def stopwatch(self, habit: str, day: date, minutes: int) -> None:
        run = self.new_id()
        started = self.clock.current - timedelta(minutes=minutes)
        body = {"id": run, "habit": habit, "local_date": str(day), "updated_at": self.stamp()}
        self.call("post", "/stopwatch-runs", {**body, "started_at": started.isoformat()})
        stop = {
            "stopped_at": self.stamp(),
            "paused_seconds": 0,
            "confirmed_minutes": minutes,
            "log_id": self.new_id(),
        }
        self.call("post", f"/stopwatch-runs/{run}/stop", stop)

    def chance(self, share: float) -> bool:
        return self.rng.random() < share

    # ---------------------------------------------------------------- sessions

    def sessions(self, day: date) -> list[tuple[float, Callable[[], None]]]:
        steps: list[tuple[float, Callable[[], None]]] = []
        for key, spec in data.HABITS.items():
            block = self.blocks.get((spec.get("series", ""), day))
            if block is None or not (self.chance(spec["rate"]) or day == self.today):
                continue
            start = block.start_at.astimezone(TZ)
            hour = start.hour + start.minute / 60 + 0.05
            steps.append((hour, partial(self.session, key, block)))
        return steps

    def session(self, key: str, block: CalendarEventInstance) -> None:
        habit = self.habits.get(key)
        if habit is None:
            return
        session = self.new_id()
        started = self.clock()
        ends = block.end_at - timedelta(minutes=2)
        if ends > self.end:
            return
        self.call(
            "post",
            "/focus/sessions",
            {
                "id": session,
                "habit": habit["id"],
                "event_instance": str(block.id),
                "preset": self.presets[data.HABITS[key]["preset"]],
                "source": "timer",
                "started_at": started.isoformat(),
                "updated_at": started.isoformat(),
            },
        )
        open_items = self.backlog.get(key, [])
        rows: list[dict[str, Any]] = []
        for order, item in enumerate(open_items[: self.rng.choice([0, 1, 2, 2, 3])]):
            row = {"id": self.new_id(), "session": session, "item": item, "sort_order": order}
            rows.append({**row, "moved": False, "done": False, "updated_at": self.stamp()})
        self.push([("session_plan_item", row) for row in rows])
        whole = self.chance(0.86)
        minutes = int((ends - started).total_seconds() // 60)
        if not whole:
            minutes = minutes * self.rng.randint(35, 70) // 100
        self.clock.move_to(started + timedelta(minutes=minutes))
        done = [row for row in rows if self.chance(0.4)]
        self.push(
            [("session_plan_item", {**r, "done": True, "updated_at": self.stamp()}) for r in done]
        )
        for row in done:
            open_items.remove(str(row["item"]))
        ended = self.clock()
        body = {
            "status": "completed" if whole else "interrupted",
            "ended_at": ended.isoformat(),
            "focused_seconds": minutes * 60 * 8 // 9,
            "cycles_completed": 2 if whole else 1,
            "updated_at": ended.isoformat(),
        }
        if self.chance(0.2):
            body["note"] = self.rng.choice(data.SESSION_NOTES)
        self.call("patch", f"/focus/sessions/{session}", body)

    # ------------------------------------------------------------------- story

    def story(self) -> list[tuple[date, float, Callable[[], None]]]:
        """What happens once, with its day and hour."""
        steps: list[tuple[date, float, Callable[[], None]]] = [
            (START, 6.1, self.first_day),
            (data.MORE_FROM, 5.6, self.more_habits),
            (date(2026, 12, 29), 6.5, self.plan_next_quarter),
            (date(2026, 9, 28), 8, self.plan_quarter),
            (date(2026, 11, 30), 8, self.plan_december),
            (date(2026, 12, 6), 17, self.plan_next_year),
            (date(2026, 12, 21), 5.5, self.reschedule),
        ]
        steps += [(on, 7.5, partial(self.monthly, k)) for k, on in data.MONTHLY_ON.items()]
        for start, spec in data.WEEKLY.items():
            steps.append((start, 7, partial(self.weekly, start, spec)))
            for offset, share in ((2, 0.4), (4, 0.75), (6, 1.0)):
                on = start + timedelta(days=offset)
                steps.append((on, 19, partial(self.read_metric, str(start), on, share)))
        for key, on, objective, body, readings in data.EXTRA_GOALS:
            steps.append((on, 7.6, partial(self.extra_goal, key, objective, body)))
            steps += [
                (day, 19, partial(self.goal_reading, key, day, value)) for day, value in readings
            ]
        for key, readings in data.GOAL_READINGS.items():
            steps += [
                (on, 19, partial(self.goal_reading, key, on, value)) for on, value in readings
            ]
        for key, values in data.OBJECTIVE_READINGS.items():
            steps += [
                (on, 8, partial(self.objective_reading, key, on, value, note))
                for on, value, note in values
            ]
        steps += [
            (on, 12, partial(self.save_money, on, amount, note))
            for on, amount, note in data.SAVINGS
        ]
        steps += [(on, 18, partial(self.finish_task, title)) for title, on in data.done_tasks()]
        steps += [
            (date(2026, 10, 12), 9, lambda: self.archive_habit("french")),
            (date(2026, 10, 25), 9, lambda: self.end_objective("surf", "drop", data.DROP_NOTE)),
            (date(2026, 11, 14), 21, lambda: self.end_objective("anniversary", "achieve")),
            (date(2026, 12, 12), 18, lambda: self.end_objective("studio", "achieve")),
            (date(2026, 10, 30), 9, self.buy_freeze),
            (date(2026, 10, 4), 17, self.review_quarter),
        ]
        day = date(2026, 10, 31)
        while day <= self.today:
            if self.evaluates_on(day):
                steps.append((day, 23.5, partial(self.protect, day)))
            day += timedelta(days=1)
        day = date(2026, 11, 30)
        while day <= self.today:
            steps.append((day, 7.8, partial(self.mark_routine, day)))
            day += timedelta(days=1)
        return steps

    def first_day(self) -> None:
        for name, body in data.PRESETS.items():
            self.call("post", "/focus/presets", {"name": name, **body})
        presets = self.call("get", "/focus/presets")["results"]
        self.presets = {p["name"]: p["id"] for p in presets}
        self.labels = {n: self.call("post", "/labels", {"name": n})["id"] for n in data.LABELS}
        own = self.call("post", "/subcategories", data.OWN_SUBCATEGORY)
        self.subcategories = {"own": own["id"]}
        for key, spec in data.HABITS.items():
            if not spec.get("checkpoint") and spec.get("from", START) == START:
                self.create_habit(key)
        self.call("put", "/visions/2026", {"phrase": data.PHRASES[2026]})
        self.call(
            "put",
            "/visions/2026/cover",
            {"image": picture("cover", (1600, 900), 0)},
            format="multipart",
        )
        self.create_objectives(2026)
        for key, spec in data.HABITS.items():
            if spec.get("checkpoint"):
                self.create_habit(key)
        plan = self.call(
            "post",
            f"/objectives/{self.objectives['laptop']['id']}/savings-plans",
            data.SAVINGS_PLAN,
        )
        self.savings_plan = plan["plans"][0]["id"]

    def more_habits(self) -> None:
        for key, spec in data.HABITS.items():
            if spec.get("from") == data.MORE_FROM:
                self.create_habit(key)

    def subcategory(self, key: str) -> str:
        if key not in self.subcategories:
            self.subcategories[key] = str(Subcategory.objects.get(key=key).id)
        return self.subcategories[key]

    def create_habit(self, key: str) -> None:
        spec = data.HABITS[key]
        body = {"link_type": "free", "horizon_days": 90, "start": "today", **spec["body"]}
        body["subcategory"] = self.subcategory(spec["subcategory"])
        if spec.get("label"):
            body["label"] = self.labels[spec["label"]]
        if spec.get("series"):
            body |= {"link_type": "calendar", "calendar_series": self.series[spec["series"]]}
        if spec.get("checkpoint"):
            objective, start = spec["checkpoint"]
            body["checkpoint"] = self.checkpoint(objective, start)
        if spec.get("serves"):
            kind, name = spec["serves"]
            body[kind] = (
                self.goals[name]["id"]
                if kind == "goal"
                else self.checkpoint(name, date(2026, 10, 1))
            )
        habit = self.call("post", "/habits", body)
        if habit and "id" in habit:
            self.habits[key] = habit
        else:
            return
        self.backlog[key] = []
        for stage, titles in data.BACKLOGS.get(key, {}).items():
            view = self.call("post", f"/habits/{habit['id']}/backlog/stages", {"title": stage})
            stage_id = view["stages"][-1]["id"]
            for title in titles:
                item = {"title": title, "stage": stage_id}
                view = self.call("post", f"/habits/{habit['id']}/backlog/items", item)
                self.backlog[key].append(
                    next(i["id"] for i in view["items"] if i["title"] == title)
                )

    def archive_habit(self, key: str) -> None:
        self.call("post", f"/habits/{self.habits[key]['id']}/archive")

    # ------------------------------------------------------------------ vision

    def create_objectives(self, year: int) -> None:
        for index, (key, spec) in enumerate(data.OBJECTIVES[year].items()):
            body = dict(spec["body"])
            if spec.get("habit"):
                body["habit"] = self.habits[spec["habit"]]["id"]
            created = self.call("post", f"/visions/{year}/objectives", body)
            if not created or "id" not in created:
                continue
            self.objectives[key] = created
            for number, (title, description) in enumerate(data.OBJECTIVE_IMAGES[key]):
                self.call(
                    "post",
                    f"/objectives/{created['id']}/images",
                    {
                        "image": picture(key, (1200, 900), year + index * 3 + number),
                        "title": title,
                        "description": description,
                    },
                    format="multipart",
                )

    def checkpoint(self, objective: str, start: date) -> str:
        found = self.call("get", f"/objectives/{self.objectives[objective]['id']}")
        return next(
            c["id"]
            for c in found["checkpoints"]
            if c["period_start"] == str(start) and c["span"] == "quarter"
        )

    def objective_reading(self, key: str, on: date, value: int, note: str | None) -> None:
        body = {"local_date": str(on), "value": value, "note": note}
        self.call("post", f"/objectives/{self.objectives[key]['id']}/readings", body)

    def save_money(self, on: date, amount: int, note: str | None) -> None:
        body = {"amount": amount, "local_date": str(on), "note": note}
        self.call("post", f"/savings-plans/{self.savings_plan}/movements", body)

    def end_objective(self, key: str, action: str, note: str | None = None) -> None:
        body = {"note": note} if note else {}
        self.call("post", f"/objectives/{self.objectives[key]['id']}/{action}", body)

    def plan_next_year(self) -> None:
        self.call("put", "/visions/2027", {"phrase": data.PHRASES[2027]})
        cover = {"image": picture("cover", (1600, 900), 5)}
        self.call("put", "/visions/2027/cover", cover, format="multipart")
        self.create_objectives(2027)
        trip = self.objectives["trip"]["id"]
        self.call("post", f"/objectives/{trip}/savings-plans", data.TRIP_PLAN)

    def review_quarter(self) -> None:
        for key, decision in data.REVIEW.items():
            objective = self.objectives[key]["id"]
            self.call("put", f"/objectives/{objective}/reviews/3", decision)

    # ------------------------------------------------------------------- goals

    def create_goal(self, key: str, body: dict[str, Any], habits: list[str]) -> str | None:
        ids = {name: self.habits[name]["id"] for name in habits}
        metrics = [
            {**m, "habit": ids[m["habit"]]} if m.get("habit") else m for m in body["metrics"]
        ]
        goal = self.call("post", "/goals", {**body, "metrics": metrics, "habits": [*ids.values()]})
        if not goal or "id" not in goal:
            return None
        if body.get("subgoal_of"):  # the answer is the goal above, with its sub-goals
            goal = next(s for s in goal["subgoals"] if s["title"] == body["title"])
        self.goals[key] = goal
        return str(goal["id"])

    def extra_goal(self, key: str, objective: str | None, body: dict[str, Any]) -> None:
        """Another goal of a period that already has one, for an objective or for none (R34)."""
        link = {"objective": self.objectives[objective]["id"]} if objective else {}
        self.create_goal(key, {**body, **link}, [])

    def add_tasks(self, path: str, stages: dict[str, list[tuple[str, date, Any]]]) -> None:
        for stage, tasks in stages.items():
            view = self.call("post", f"{path}/task-stages", {"title": stage})
            stage_id = view["stages"][-1]["id"] if "stages" in view else view.get("id")
            for title, due, _done in tasks:
                view = self.call(
                    "post",
                    f"{path}/tasks",
                    {"title": title, "stage": stage_id, "due_date": str(due)},
                )
                for task in view.get("tasks", []):
                    self.tasks[task["title"]] = task["id"]

    def finish_task(self, title: str) -> None:
        self.call("patch", f"/tasks/{self.tasks[title]}", {"done": True})

    def plan_quarter(self) -> None:
        self.tasks: dict[str, str] = {}
        store = self.checkpoint("store", date(2026, 10, 1))
        goal = self.create_goal(
            "quarter", {**data.QUARTER_GOAL, "checkpoint": store}, ["deep_work"]
        )
        if goal:
            for key, spec in data.QUARTER_SUBGOALS.items():
                self.create_goal(key, {**spec["body"], "subgoal_of": goal}, [])
            self.add_tasks(f"/goals/{goal}", data.STORE_TASKS)
        english = self.checkpoint("english", date(2026, 10, 1))
        self.add_tasks(f"/checkpoints/{english}", data.ENGLISH_TASKS)
        habit = self.habits["english"]
        self.call(
            "patch", f"/habits/{habit['id']}", {"checkpoint": english, "updated_at": self.stamp()}
        )

    def plan_next_quarter(self) -> None:
        """The quarter that comes: its goal, sub-goals and tasks, and the week after this one."""
        sales = self.checkpoint("sales", data.NEXT_QUARTER)
        # Its habits still feed the metrics of open goals, so they cannot move yet (409).
        goal = self.create_goal("next_quarter", {**data.NEXT_GOAL, "checkpoint": sales}, [])
        if goal:
            for key, spec in data.NEXT_SUBGOALS.items():
                self.create_goal(key, {**spec["body"], "subgoal_of": goal}, [])
            self.add_tasks(f"/goals/{goal}", data.NEXT_TASKS)
        for key, stages in data.CHECKPOINT_TASKS.items():
            checkpoint = self.checkpoint(key, data.NEXT_QUARTER)
            self.add_tasks(f"/checkpoints/{checkpoint}", stages)
        self.weekly(data.NEXT_WEEK, data.NEXT_WEEK_GOAL)

    def monthly(self, key: str) -> None:
        spec = data.MONTHLY[key]
        body = dict(spec["body"])
        if spec.get("under_quarter"):
            body["parent"] = self.goals["quarter"]["id"]
        goal = self.create_goal(key, body, spec.get("habits", []))
        for category, title, metric, levels in data.MONTH_SUBGOALS.get(key, []) if goal else []:
            sub = {
                "subgoal_of": goal,
                "category": category,
                "title": title,
                "why": "Una parte pequeña que puedo medir.",
                "verification": "La cuenta que llevo aquí mismo.",
                "metrics": [data.outcome(metric, "times", 0, *levels)],
            }
            self.create_goal(f"{key}:{category}", sub, [])

    def plan_december(self) -> None:
        goal = self.goals.get("december")
        if goal is None:
            return
        training = self.habits["training"]["id"]
        lists = [
            {
                "habit": training,
                "weekday": weekday,
                "name": name,
                "items": [{"text": text} for text in items],
            }
            for weekday, name, items in data.ROUTINE
        ]
        self.call("put", f"/goals/{goal['id']}/routine", {"lists": lists})

    def mark_routine(self, on: date) -> None:
        if (
            on.isoweekday() not in (1, 3, 5)
            or on < date(2026, 12, 1)
            or "december" not in self.goals
        ):
            return
        view = self.call("get", f"/goals/{self.goals['december']['id']}/routine")
        current = (view or {}).get("current")
        if not current:
            return
        rows = []
        for day_list in current["lists"]:
            if day_list["weekday"] != on.isoweekday():
                continue
            for item in day_list["items"]:
                if self.chance(0.85 if on < self.today else 0.5):
                    row = {"id": self.new_id(), "routine": current["id"], "item": item["id"]}
                    row |= {"local_date": str(on), "done": True, "updated_at": self.stamp()}
                    rows.append(("routine_mark", row))
        self.push(rows)

    def weekly(self, start: date, spec: dict[str, Any]) -> None:
        if str(start) in self.goals:
            return
        body = {
            "horizon": "weekly",
            "period_start": str(start),
            "area": spec["area"],
            "category": spec["category"],
            "title": spec["title"],
            "why": spec["why"],
            "verification": spec["check"],
            "metrics": [data.outcome(spec["metric"], spec["unit"], 0, *spec["levels"])],
        }
        self.create_goal(str(start), body, [])

    def read_metric(self, key: str, on: date, share: float) -> None:
        goal, spec = self.goals.get(key), data.WEEKLY[date.fromisoformat(key)]
        value = int(spec["result"] * share)
        if goal and value:
            self.goal_reading(key, on, value)

    def goal_reading(self, key: str, on: date, value: int) -> None:
        goal = self.goals.get(key)
        if goal is None:
            return
        metric = next(m for m in goal["metrics"] if m["kind"] == "outcome")
        body = {"local_date": str(on), "value": value}
        self.call("post", f"/goal-metrics/{metric['id']}/readings", body)

    def reschedule(self) -> None:
        """The week of 14-12 fell short: its goal moves to the week of 28-12."""
        old = self.goals.get(str(data.FAILED_WEEK))
        if old is None or self.today < data.RETRY_WEEK - timedelta(days=7):
            return
        self.call("post", f"/goals/{old['id']}/close")
        spec = data.WEEKLY[data.RETRY_WEEK]
        body = {
            "horizon": "weekly",
            "period_start": str(data.RETRY_WEEK),
            "area": spec["area"],
            "category": spec["category"],
            "title": spec["title"],
            "why": spec["why"],
            "verification": spec["check"],
            "rescheduled_from": old["id"],
            "metrics": [data.outcome(spec["metric"], spec["unit"], 0, *spec["levels"])],
        }
        self.create_goal(str(data.RETRY_WEEK), body, [])

    # -------------------------------------------------------------------- shop

    def buy_freeze(self) -> None:
        self.call("post", "/store/streak-freezes/purchase")

    def protect(self, today: date) -> None:
        """Use a freeze on the first habit that is about to miss today (R19)."""
        wallet = self.call("get", "/wallet")
        if not wallet or wallet["available_freezes"] < 1:
            return
        options = self.call("get", "/store/streak-freezes/today")["habits"]
        open_today = {option["habit"] for option in options if option["can_protect"]}
        for key in data.PROTECTED:
            habit = self.habits[key]["id"]
            if habit in open_today:
                self.call("post", f"/habits/{habit}/streak-freeze", {"period_start": str(today)})
                return

    # --------------------------------------------------------------------- end

    def finish(self) -> None:
        """Leave a few things unread, as an account in use has them."""
        news = self.call("get", "/notifications?page_size=100")["results"]
        for item in news[UNREAD:]:
            if item["read_at"] is None:
                self.call("post", f"/notifications/{item['id']}/read")
        unseen = Milestone.objects.filter(
            user_id=self.user_id, seen_at__isnull=True, revoked_at__isnull=True
        )
        for milestone in list(unseen.order_by("-achieved_at", "-id"))[1:]:
            self.call("post", f"/milestones/{milestone.id}/seen")
        for horizon in ("week", "month", "quarter", "year"):
            for report in self.call("get", f"/reports?horizon={horizon}")["results"][1:]:
                self.call("post", f"/reports/{horizon}/{report['period_start']}/read")
