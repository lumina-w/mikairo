"""Session plans (flow 16, R27): the backlog items picked for one focus session.

Rows come from the device through `/sync/push` (picking, reordering and
ticking work offline, R30). A change dated after the session ended may only
tick or untick (decision 6). Ticking sets the backlog item's `done_at` when it
was empty; unticking clears it only when this session set it (decision 7).
"""

import uuid
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.db.models import Max
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.errors import ApiError, ErrorCode, field_error
from core.models import update_with_change_seq
from focus.models import BacklogItem, FocusSession, FocusStatus, SessionPlanItem

MAX_PLAN_ITEMS = 20


def live_rows(session: FocusSession) -> Any:
    return SessionPlanItem.objects.filter(session=session, is_deleted=False)


def plan_of(session: FocusSession) -> list[SessionPlanItem]:
    return list(live_rows(session).select_related("item").order_by("sort_order", "created_at"))


def refresh_session_plan(session: FocusSession) -> None:
    """The session's caches; saved only when they change. `updated_at` stays the
    device's, so a cache refresh never wins a sync conflict."""
    rows = live_rows(session)
    planned = rows.count()
    done = rows.filter(done=True).count()
    pct = (
        (Decimal(done * 100) / Decimal(planned)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if planned
        else None
    )
    if (session.planned_items, session.done_items, session.plan_progress_pct) != (
        planned,
        done,
        pct,
    ):
        session.planned_items, session.done_items, session.plan_progress_pct = planned, done, pct
        session.save(update_fields=["planned_items", "done_items", "plan_progress_pct"])


def _tick(session: FocusSession, item_id: Any, done: bool) -> None:
    item = BacklogItem.objects.select_for_update().get(id=item_id)
    if done and item.done_at is None and item.deleted_at is None:
        item.done_at, item.done_session = timezone.now(), session
    elif not done and item.done_session_id == session.id:
        item.done_at, item.done_session = None, None
    else:
        return
    item.save(update_fields=["done_at", "done_session", "updated_at"])
    from goals.services.progress import refresh_for_backlog

    refresh_for_backlog(item.habit)


def _limit(session: FocusSession) -> None:
    if live_rows(session).count() >= MAX_PLAN_ITEMS:
        raise ApiError(
            422,
            "plan_limit_reached",
            _("This session plan is full."),
            extra={"limit": MAX_PLAN_ITEMS},
        )


def _pickable(session: FocusSession, item_id: Any) -> BacklogItem:
    """A live, pending item of the session's habit that is not in its plan yet."""
    item = BacklogItem.objects.filter(
        id=item_id, user_id=session.user_id, habit_id=session.habit_id, deleted_at__isnull=True
    ).first()
    if item is None or item.done_at is not None:
        raise field_error("item", "not_pending", _("Choose a pending item of this habit."))
    if live_rows(session).filter(item=item).exists():
        raise field_error("item", "duplicate", _("That item is already in the plan."))
    return item


def _session_for(user: Any, session_id: Any) -> FocusSession:
    session = (
        FocusSession.objects.live()
        .select_for_update(of=("self",))
        .filter(id=session_id, user=user, habit__deleted_at__isnull=True)
        .first()
    )
    if session is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return session


def _after_end(session: FocusSession, updated_at: Any) -> bool:
    return session.ended_at is not None and updated_at > session.ended_at


def push_row(
    user: Any, op: str, values: dict[str, Any], existing: SessionPlanItem | None, updated_at: Any
) -> SessionPlanItem:
    """Apply one pushed plan row (already checked for duplicates and conflicts)."""
    if op == "delete":
        if existing is None:
            raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
        session = _session_for(user, existing.session_id)
        if _after_end(session, updated_at):
            raise field_error("session", "closed", _("The session has ended."))
        if existing.done:
            _tick(session, existing.item_id, False)
        existing.is_deleted, existing.updated_at = True, updated_at
        existing.save(update_fields=["is_deleted", "updated_at"])
        refresh_session_plan(session)
        return existing

    session = _session_for(user, values["session"])
    closed = _after_end(session, updated_at)
    if existing is not None:
        if (existing.session_id, existing.item_id) != (session.id, values["item"]):
            raise field_error("item", "immutable", _("Cannot change."))
        changed = {
            name for name in ("sort_order", "moved") if getattr(existing, name) != values[name]
        }
        if existing.is_deleted:
            changed.add("is_deleted")
        if closed and changed:
            raise field_error(sorted(changed)[0], "closed", _("The session has ended."))
        if existing.is_deleted:
            _pickable(session, existing.item_id)
            _limit(session)
        row = existing
    else:
        if closed:
            raise field_error("session", "closed", _("The session has ended."))
        _pickable(session, values["item"])
        _limit(session)
        row = SessionPlanItem(id=values["id"], user=user, session=session, item_id=values["item"])
    was_done = row.done and not row.is_deleted
    row.sort_order, row.moved, row.done = values["sort_order"], values["moved"], values["done"]
    row.is_deleted, row.updated_at = False, updated_at
    row.save()
    if row.done != was_done:
        _tick(session, row.item_id, row.done)
    refresh_session_plan(session)
    return row


def add_new_item(user: Any, item: BacklogItem, session_id: Any) -> None:
    """A backlog item written during a running session also joins its plan (R27)."""
    session = (
        FocusSession.objects.live()
        .select_for_update(of=("self",))
        .filter(id=session_id, user=user, habit_id=item.habit_id, status=FocusStatus.IN_PROGRESS)
        .first()
    )
    if session is None:
        raise field_error("session", "not_running", _("Choose a running session of this habit."))
    _limit(session)
    top = live_rows(session).aggregate(top=Max("sort_order"))["top"]
    SessionPlanItem.objects.create(
        id=uuid.uuid4(),
        user=user,
        session=session,
        item=item,
        sort_order=0 if top is None else top + 1,
        updated_at=timezone.now(),
    )
    refresh_session_plan(session)


def drop_plan(session: FocusSession) -> None:
    """A deleted session takes its plan rows with it; the backlog keeps its done items."""
    update_with_change_seq(live_rows(session), is_deleted=True)


def export_plan_items(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(r.id),
            "session": str(r.session_id),
            "item": str(r.item_id),
            "title": r.item.title,
            "sort_order": r.sort_order,
            "moved": r.moved,
            "done": r.done,
        }
        for r in SessionPlanItem.objects.filter(
            user=user, is_deleted=False, session__is_deleted=False
        )
        .select_related("item")
        .order_by("session__started_at", "sort_order")
    ]
