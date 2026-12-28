"""Offline sync (R13, api/docs/architecture/offline-sync.md)."""

import base64
import binascii
import logging
from datetime import datetime, timedelta
from typing import Any

from django.conf import settings
from django.db import transaction
from django.db.models import BooleanField, ExpressionWrapper, Value
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from core.consent import ensure_sensitive_consent
from core.errors import ApiError, ErrorCode
from core.models import (
    SyncTombstone,
    committed_change_seq,
    is_account_delete,
    lock_change_seq,
    next_change_seq,
)
from core.time import local_today
from tracking.models import HabitLog
from tracking.services.logs import clamp_updated_at, create_log, delete_log, update_log

logger = logging.getLogger(__name__)

APPLIED, DUPLICATE, CONFLICT, REJECTED = "applied", "duplicate", "conflict", "rejected"


# ------------------------------------------------------------------ tombstones


def record_tombstone(user_id: Any, entity: str, object_id: Any, origin: Any = None) -> None:
    """`origin` is the object whose delete cascaded here (Django's `post_delete`
    argument). When it is the account itself no device will pull again, and the
    tombstone would point at a user row the same transaction removes."""
    if user_id is None or is_account_delete(origin):
        return
    SyncTombstone.objects.create(
        user_id=user_id, entity=entity, object_id=object_id, change_seq=next_change_seq()
    )


def purge_tombstones() -> int:
    """Daily cleaner: soft-deleted logs and sessions and tombstones past retention."""
    from focus.models import FocusSession

    limit = timezone.now() - timedelta(days=settings.TOMBSTONE_RETENTION_DAYS)
    total = SyncTombstone.objects.filter(deleted_at__lt=limit).delete()[0]
    total += HabitLog.objects.filter(is_deleted=True, updated_at__lt=limit).delete()[0]
    total += FocusSession.objects.filter(is_deleted=True, updated_at__lt=limit).delete()[0]
    return total


# ---------------------------------------------------------------------- cursor


def encode_cursor(seq: int, issued: datetime | None = None) -> str:
    issued = issued or timezone.now()
    raw = f"v1:{seq}:{int(issued.timestamp())}".encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode_cursor(cursor: str) -> int:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        version, seq, issued = base64.urlsafe_b64decode(padded).decode().split(":")
        if version != "v1":
            raise ValueError(version)
        value, stamp = int(seq), int(issued)
    except (ValueError, UnicodeDecodeError, binascii.Error) as exc:
        raise ApiError(400, ErrorCode.INVALID_CURSOR, _("The cursor is not valid.")) from exc
    age = timezone.now().timestamp() - stamp
    if age > settings.TOMBSTONE_RETENTION_DAYS * 86400:
        raise ApiError(
            410, "sync_cursor_expired", _("The cursor expired. Pull again without a cursor.")
        )
    return value


# ------------------------------------------------------------------------ push


def _errors_of(exc: Any) -> dict[str, Any] | None:
    if isinstance(exc, ApiError):
        return exc.errors
    return None


def _rejected(index: int, entity: str, item_id: Any, exc: Any) -> dict[str, Any]:
    errors: dict[str, Any] | None
    if isinstance(exc, serializers.ValidationError):
        detail: Any = exc.detail
        errors = {
            k: [{"code": getattr(m, "code", "invalid"), "message": str(m)} for m in v]
            for k, v in (detail.items() if isinstance(detail, dict) else [])
        }
        code: str = ErrorCode.VALIDATION_ERROR
    else:
        code, errors = exc.code, _errors_of(exc)
    return {
        "index": index,
        "entity": entity,
        "id": item_id,
        "status": REJECTED,
        "code": code,
        "errors": errors or None,
        "clock_skew": False,
        "server_version": None,
    }


def _result(index: int, entity: str, row: Any, status: str, skew: bool) -> dict[str, Any]:
    return {
        "index": index,
        "entity": entity,
        "id": row.id,
        "status": status,
        "code": None,
        "errors": None,
        "clock_skew": skew,
        "server_version": row,
    }


def _owned(model: Any, user: Any, item_id: Any) -> Any:
    row = model.objects.select_for_update().filter(id=item_id).first()
    if row is not None and row.user_id != user.id:
        raise ApiError(404, ErrorCode.NOT_FOUND)
    return row


def _push_log(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from tracking.serializers import HabitLogCreateSerializer
    from tracking.view_serializers import SyncDeleteSerializer

    payload: Any = (SyncDeleteSerializer if op == "delete" else HabitLogCreateSerializer)(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    existing = _owned(HabitLog, user, values["id"])
    if existing is None:
        if op == "delete":
            raise ApiError(404, ErrorCode.NOT_FOUND)
        values["updated_at"] = updated_at
        log, _created = create_log(user, values)
        return log, APPLIED, skew
    if updated_at == existing.updated_at:
        return existing, DUPLICATE, skew
    if updated_at < existing.updated_at:
        return existing, CONFLICT, skew
    if op == "delete":
        delete_log(existing, updated_at)
    else:
        if values["habit"] != existing.habit_id:
            raise ApiError(
                400,
                ErrorCode.VALIDATION_ERROR,
                _("One or more fields are invalid."),
                errors={"habit": [{"code": "immutable", "message": str(_("Cannot change."))}]},
            )
        update_log(existing, values, updated_at)
    existing.refresh_from_db()
    return existing, APPLIED, skew


def _push_session(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from focus.models import FocusSession
    from focus.serializers import FocusSessionSyncSerializer
    from focus.services.sessions import delete_session, sync_session
    from tracking.view_serializers import SyncDeleteSerializer

    serializer: Any = SyncDeleteSerializer if op == "delete" else FocusSessionSyncSerializer
    payload = serializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    existing = _owned(FocusSession, user, values["id"])
    if existing is not None:
        if updated_at == existing.updated_at:
            return existing, DUPLICATE, skew
        if updated_at < existing.updated_at:
            return existing, CONFLICT, skew
    if op == "delete":
        if existing is None:
            raise ApiError(404, ErrorCode.NOT_FOUND)
        delete_session(existing, updated_at)
        existing.refresh_from_db()
        return existing, APPLIED, skew
    return sync_session(user, values, existing, updated_at), APPLIED, skew


def _push_run(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    """A run is never deleted: a pushed delete discards it."""
    from tracking.models import StopwatchRun, StopwatchStatus
    from tracking.serializers import StopwatchRunSyncSerializer
    from tracking.services.stopwatch import discard_run, sync_run
    from tracking.view_serializers import SyncDeleteSerializer

    serializer: Any = SyncDeleteSerializer if op == "delete" else StopwatchRunSyncSerializer
    payload = serializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    existing = _owned(StopwatchRun, user, values["id"])
    if existing is not None:
        if updated_at == existing.updated_at:
            return existing, DUPLICATE, skew
        if updated_at < existing.updated_at:
            return existing, CONFLICT, skew
    if op == "delete":
        if existing is None:
            raise ApiError(404, ErrorCode.NOT_FOUND)
        if existing.status == StopwatchStatus.DISCARDED:
            return existing, DUPLICATE, skew
        return discard_run(existing, updated_at), APPLIED, skew
    return sync_run(user, values, existing, updated_at), APPLIED, skew


def _push_plan_item(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from focus.models import SessionPlanItem
    from focus.serializers import SessionPlanItemSyncSerializer
    from focus.services.plans import push_row
    from tracking.view_serializers import SyncDeleteSerializer

    serializer: Any = SyncDeleteSerializer if op == "delete" else SessionPlanItemSyncSerializer
    payload = serializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    existing = _owned(SessionPlanItem, user, values["id"])
    if existing is not None:
        if updated_at == existing.updated_at:
            return existing, DUPLICATE, skew
        if updated_at < existing.updated_at:
            return existing, CONFLICT, skew
    return push_row(user, op, values, existing, updated_at), APPLIED, skew


def _push_reading(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from goals.serializers import MetricReadingSyncSerializer
    from goals.services.readings import push_reading
    from tracking.view_serializers import SyncDeleteSerializer

    serializer: Any = SyncDeleteSerializer if op == "delete" else MetricReadingSyncSerializer
    payload = serializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    row, status = push_reading(user, op, values, updated_at)
    return row, status, skew


def _push_task(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from plans.models import Task
    from plans.serializers import TaskTickSyncSerializer
    from plans.services.tasks import push_tick

    if op == "delete":
        raise ApiError(422, ErrorCode.VALIDATION_ERROR, _("Tasks are deleted online."))
    payload = TaskTickSyncSerializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    ticked_at, skew = clamp_updated_at(values["updated_at"])
    _owned(Task, user, values["id"])
    row, status = push_tick(user, values, ticked_at)
    return row, status, skew


def _push_mark(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from plans.models import RoutineMark
    from plans.serializers import RoutineMarkSyncSerializer
    from plans.services.routines import push_mark

    if op == "delete":
        raise ApiError(422, ErrorCode.VALIDATION_ERROR, _("Untick the item instead."))
    payload = RoutineMarkSyncSerializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    ticked_at, skew = clamp_updated_at(values["updated_at"])
    _owned(RoutineMark, user, values["id"])
    row, status = push_mark(user, values, ticked_at)
    return row, status, skew


def _push_movement(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from plans.models import SavingsMovement
    from plans.serializers import SavingsMovementSyncSerializer
    from plans.services.savings import push_movement

    if op == "delete":
        raise ApiError(422, ErrorCode.VALIDATION_ERROR, _("Movements are deleted online."))
    payload = SavingsMovementSyncSerializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    _owned(SavingsMovement, user, values["id"])
    row, status = push_movement(user, values, updated_at)
    return row, status, skew


def _push_value(user: Any, op: str, data: dict[str, Any]) -> tuple[Any, str, bool]:
    from vision.serializers import ObjectiveReadingSyncSerializer
    from vision.services.visions import push_objective_reading

    if op == "delete":
        raise ApiError(422, ErrorCode.VALIDATION_ERROR, _("Values are deleted online."))
    payload = ObjectiveReadingSyncSerializer(data=data)
    payload.is_valid(raise_exception=True)
    values = dict(payload.validated_data)
    updated_at, skew = clamp_updated_at(values["updated_at"])
    row, status = push_objective_reading(user, values, updated_at)
    return row, status, skew


PUSHERS = {
    "habit_log": _push_log,
    "focus_session": _push_session,
    "stopwatch_run": _push_run,
    "session_plan_item": _push_plan_item,
    "metric_reading": _push_reading,
    "task": _push_task,
    "routine_mark": _push_mark,
    "savings_movement": _push_movement,
    "objective_reading": _push_value,
}


def push(user: Any, operations: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Apply each operation in order, each in its own transaction (R13). While
    the sensitive data consent is withdrawn, every write but a deletion is
    rejected with `sensitive_consent_required` and the device keeps it queued
    (flow 05, decision 4)."""
    results = []
    for index, operation in enumerate(operations):
        entity, op, data = operation["entity"], operation["op"], operation["data"]
        item_id = data.get("id") if isinstance(data, dict) else None
        try:
            if op != "delete":
                ensure_sensitive_consent(user)
            with transaction.atomic():
                lock_change_seq()  # before the row lock in _owned (ADR 0013)
                row, status, skew = PUSHERS[entity](user, op, data)
            results.append(_result(index, entity, row, status, skew))
        except (ApiError, serializers.ValidationError) as exc:
            results.append(_rejected(index, entity, item_id, exc))
    return results


# ------------------------------------------------------------------------ pull


def _sources(user: Any) -> list[tuple[str, Any, Any, Any]]:
    """(entity, queryset, tombstone filter, serializer class) for every pulled table."""
    from django.db.models import Count, Q

    from categories.models import Label, Subcategory
    from categories.serializers import LabelSerializer, SubcategorySerializer
    from focus.models import (
        BacklogItem,
        BacklogStage,
        FocusPreset,
        FocusSession,
        SessionPlanItem,
    )
    from focus.serializers import (
        BacklogItemSerializer,
        BacklogStageSerializer,
        FocusPresetSerializer,
        FocusSessionSerializer,
        SessionPlanItemSerializer,
    )
    from goals.models import Goal, GoalMetric, MetricReading
    from goals.serializers import (
        GoalMetricSerializer,
        GoalSyncSerializer,
        MetricReadingSerializer,
    )
    from habits.models import Habit, HabitHorizon, Reminder
    from habits.selectors.habits import with_details
    from habits.serializers import HabitHorizonSyncSerializer, HabitSerializer, ReminderSerializer
    from notifications.models import Notification
    from notifications.serializers import MilestoneSerializer, NotificationSerializer
    from plans.models import (
        Routine,
        RoutineMark,
        SavingsMovement,
        SavingsPlan,
        Task,
        TaskStage,
    )
    from plans.serializers import (
        RoutineMarkSerializer,
        RoutineSyncSerializer,
        SavingsMovementSerializer,
        SavingsPlanSyncSerializer,
        TaskSerializer,
        TaskStageSerializer,
    )
    from tracking.models import Milestone, PeriodResult, StopwatchRun
    from tracking.serializers import (
        HabitLogSerializer,
        PeriodResultSerializer,
        StopwatchRunSerializer,
    )
    from vision.models import Checkpoint, Objective, ObjectiveReview, Vision
    from vision.selectors.visions import images_prefetch
    from vision.serializers import (
        CheckpointSyncSerializer,
        ObjectiveReviewSerializer,
        ObjectiveSyncSerializer,
        VisionSyncSerializer,
    )

    deleted_at = Q(deleted_at__isnull=False)
    tombstone = Q(is_deleted=True)
    return [
        (
            "subcategory",
            Subcategory.objects.filter(user=user).select_related("category"),
            deleted_at,
            SubcategorySerializer,
        ),
        (
            "label",
            Label.objects.filter(user=user).annotate(
                habits_count=Count("habits", filter=Q(habits__deleted_at__isnull=True))
            ),
            deleted_at,
            LabelSerializer,
        ),
        ("vision", Vision.objects.filter(user=user), None, VisionSyncSerializer),
        (
            "objective",
            Objective.objects.filter(user=user)
            .select_related("area", "vision", "user")
            .prefetch_related(images_prefetch()),
            deleted_at,
            ObjectiveSyncSerializer,
        ),
        (
            "checkpoint",
            Checkpoint.objects.filter(user=user),
            deleted_at,
            CheckpointSyncSerializer,
        ),
        (
            "objective_review",
            ObjectiveReview.objects.filter(user=user),
            None,
            ObjectiveReviewSerializer,
        ),
        (
            "goal",
            Goal.objects.filter(user=user).select_related("area", "category"),
            deleted_at,
            GoalSyncSerializer,
        ),
        ("goal_metric", GoalMetric.objects.filter(user=user), deleted_at, GoalMetricSerializer),
        (
            "metric_reading",
            MetricReading.objects.filter(user=user),
            None,
            MetricReadingSerializer,
        ),
        (
            "habit",
            with_details(Habit.objects.filter(user=user), user),
            deleted_at,
            HabitSerializer,
        ),
        ("habit_horizon", HabitHorizon.objects.filter(user=user), None, HabitHorizonSyncSerializer),
        ("reminder", Reminder.objects.filter(user=user), None, ReminderSerializer),
        ("habit_log", HabitLog.objects.filter(user=user), tombstone, HabitLogSerializer),
        (
            "focus_session",
            FocusSession.objects.filter(user=user),
            tombstone,
            FocusSessionSerializer,
        ),
        (
            "focus_preset",
            FocusPreset.objects.filter(Q(user=user) | Q(user__isnull=True)),
            None,
            FocusPresetSerializer,
        ),
        ("task_stage", TaskStage.objects.filter(user=user), deleted_at, TaskStageSerializer),
        ("task", Task.objects.filter(user=user), deleted_at, TaskSerializer),
        ("routine", Routine.objects.filter(user=user), deleted_at, RoutineSyncSerializer),
        ("routine_mark", RoutineMark.objects.filter(user=user), None, RoutineMarkSerializer),
        (
            "savings_plan",
            SavingsPlan.objects.filter(user=user),
            deleted_at,
            SavingsPlanSyncSerializer,
        ),
        (
            "savings_movement",
            SavingsMovement.objects.filter(user=user),
            None,
            SavingsMovementSerializer,
        ),
        (
            "backlog_stage",
            BacklogStage.objects.filter(user=user),
            deleted_at,
            BacklogStageSerializer,
        ),
        ("backlog_item", BacklogItem.objects.filter(user=user), deleted_at, BacklogItemSerializer),
        (
            "session_plan_item",
            SessionPlanItem.objects.filter(user=user).select_related("item"),
            tombstone,
            SessionPlanItemSerializer,
        ),
        ("stopwatch_run", StopwatchRun.objects.filter(user=user), None, StopwatchRunSerializer),
        (
            "period_result",
            PeriodResult.objects.filter(user=user).select_related("config_version", "user"),
            None,
            PeriodResultSerializer,
        ),
        (
            "milestone",
            Milestone.objects.filter(user=user).select_related("habit"),
            None,
            MilestoneSerializer,
        ),
        ("notification", Notification.objects.filter(user=user), None, NotificationSerializer),
    ]


def pull(user: Any, cursor: str | None, limit: int) -> dict[str, Any]:
    snapshot = cursor is None
    after = -1 if snapshot else decode_cursor(cursor)  # type: ignore[arg-type]
    # ADR 0013: every change_seq up to the watermark is committed, nothing
    # above it is returned, so a slow writer that commits later is not skipped.
    watermark = committed_change_seq()
    changes: list[dict[str, Any]] = []
    for entity, queryset, deleted_q, serializer in _sources(user):
        rows = queryset.filter(change_seq__gt=after, change_seq__lte=watermark)
        if deleted_q is None:
            rows = rows.annotate(tomb=Value(False, output_field=BooleanField()))
        elif snapshot:
            rows = rows.exclude(deleted_q).annotate(tomb=Value(False, output_field=BooleanField()))
        else:
            rows = rows.annotate(tomb=ExpressionWrapper(deleted_q, output_field=BooleanField()))
        for row in rows.order_by("change_seq")[: limit + 1]:
            deleted = bool(row.tomb)
            changes.append(
                {
                    "entity": entity,
                    "id": row.id,
                    "op": "delete" if deleted else "upsert",
                    "change_seq": row.change_seq,
                    "row": None if deleted else row,
                    "serializer": serializer,
                }
            )
    if not snapshot:
        for tomb in SyncTombstone.objects.filter(
            user=user, change_seq__gt=after, change_seq__lte=watermark
        ).order_by("change_seq")[: limit + 1]:
            changes.append(
                {
                    "entity": tomb.entity,
                    "id": tomb.object_id,
                    "op": "delete",
                    "change_seq": tomb.change_seq,
                    "row": None,
                    "serializer": None,
                }
            )
    changes.sort(key=lambda c: c["change_seq"])
    page, has_more = changes[:limit], len(changes) > limit
    # A full page continues after its last row; otherwise everything up to the
    # watermark has been seen, gaps included.
    last = page[-1]["change_seq"] if has_more else max(watermark, after, 0)
    # The habit's horizon is the one in force today, as GET /habits gives it.
    context = {"today": local_today(user)}
    for change in page:
        row, serializer = change.pop("row"), change.pop("serializer")
        change["data"] = serializer(row, context=context).data if row is not None else None
    return {"changes": page, "next_cursor": encode_cursor(last), "has_more": has_more}
