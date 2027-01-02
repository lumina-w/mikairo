"""Stable error codes and the exception every service raises.

Codes are the contract's `ErrorCode` enum; they never change meaning.
"""

from typing import Any

from django.utils.translation import gettext_lazy as _


class ErrorCode:
    ACCOUNT_PENDING_DELETION = "account_pending_deletion"
    AGE_BELOW_MINIMUM = "age_below_minimum"
    ONBOARDING_INCOMPLETE = "onboarding_incomplete"
    SENSITIVE_CONSENT_REQUIRED = "sensitive_consent_required"
    SUBCATEGORY_NAME_TAKEN = "subcategory_name_taken"
    SUBCATEGORY_IN_USE = "subcategory_in_use"
    LABEL_NAME_TAKEN = "label_name_taken"
    ACCOUNT_RESTORE_UNAVAILABLE = "account_restore_unavailable"
    VALIDATION_ERROR = "validation_error"
    CONFIRMATION_MISMATCH = "confirmation_mismatch"
    INVALID_CURSOR = "invalid_cursor"
    AUTHENTICATION_REQUIRED = "authentication_required"
    REAUTHENTICATION_REQUIRED = "reauthentication_required"
    PERMISSION_DENIED = "permission_denied"
    NOT_FOUND = "not_found"
    METHOD_NOT_ALLOWED = "method_not_allowed"
    NOT_ACCEPTABLE = "not_acceptable"
    STALE_UPDATE = "stale_update"
    CALENDAR_ALREADY_CONNECTED = "calendar_already_connected"
    DAY_ALREADY_LOGGED = "day_already_logged"
    HABIT_ARCHIVED = "habit_archived"
    HABIT_TITLE_TAKEN = "habit_title_taken"
    MONTH_DAY_CONFIRMATION_REQUIRED = "month_day_confirmation_required"
    CALENDAR_CONNECTION_REQUIRED = "calendar_connection_required"
    CALENDAR_SERIES_INVALID = "calendar_series_invalid"
    CALENDAR_SERIES_TAKEN = "calendar_series_taken"
    CALENDAR_SERIES_OVERLAPS = "calendar_series_overlaps"
    HABIT_TRACKED_BY_SESSIONS = "habit_tracked_by_sessions"
    GOAL_PERIOD_INVALID = "goal_period_invalid"
    GOAL_CREATION_LOCKED = "goal_creation_locked"
    GOAL_PARENT_INVALID = "goal_parent_invalid"
    SUBGOAL_CATEGORY_INVALID = "subgoal_category_invalid"
    GOAL_LIMIT_REACHED = "goal_limit_reached"
    GOAL_STARTED = "goal_started"
    GOAL_HAS_CALENDAR_HABITS = "goal_has_calendar_habits"
    GOAL_BRANCH_MISMATCH = "goal_branch_mismatch"
    GOAL_NOT_OPEN = "goal_not_open"
    GOAL_METRIC_REQUIRED = "goal_metric_required"
    GOAL_NOT_DUE = "goal_not_due"
    GOAL_NOT_APPROVED = "goal_not_approved"
    GOAL_NOT_RESCHEDULABLE = "goal_not_reschedulable"
    METRIC_NOT_OUTCOME = "metric_not_outcome"
    READING_IS_START = "reading_is_start"
    HABIT_FEEDS_METRIC = "habit_feeds_metric"
    VISION_YEAR_INVALID = "vision_year_invalid"
    VISION_YEAR_CLOSED = "vision_year_closed"
    OBJECTIVE_LIMIT_REACHED = "objective_limit_reached"
    OBJECTIVE_NOT_ACTIVE = "objective_not_active"
    OBJECTIVE_NOT_MET = "objective_not_met"
    OBJECTIVE_IN_USE = "objective_in_use"
    OBJECTIVE_ALREADY_CARRIED = "objective_already_carried"
    BALANCE_CLOSED = "balance_closed"
    OBJECTIVE_COMPUTED = "objective_computed"
    CHECKPOINT_PERIOD_INVALID = "checkpoint_period_invalid"
    CHECKPOINT_PERIOD_TAKEN = "checkpoint_period_taken"
    CHECKPOINT_NOT_OPEN = "checkpoint_not_open"
    CHECKPOINT_NOT_PLANNABLE = "checkpoint_not_plannable"
    CHECKPOINT_CLOSED = "checkpoint_closed"
    CHECKPOINT_REQUIRED = "checkpoint_required"
    IMAGE_LIMIT_REACHED = "image_limit_reached"
    TASKS_NEED_PARENT_GOAL = "tasks_need_parent_goal"
    TASK_LIMIT_REACHED = "task_limit_reached"
    TASKS_CLOSED = "tasks_closed"
    ROUTINE_NEEDS_PARENT_GOAL = "routine_needs_parent_goal"
    ROUTINE_LIMIT_REACHED = "routine_limit_reached"
    ROUTINE_CLOSED = "routine_closed"
    ROUTINE_DAY_CLOSED = "routine_day_closed"
    REVIEW_NOT_OPEN = "review_not_open"
    REVIEW_CLOSED = "review_closed"
    SAVINGS_NOT_AVAILABLE = "savings_not_available"
    SAVINGS_LIMIT_REACHED = "savings_limit_reached"
    SAVINGS_BALANCE_NEGATIVE = "savings_balance_negative"
    BACKLOG_NEEDS_CALENDAR_HABIT = "backlog_needs_calendar_habit"
    BACKLOG_LIMIT_REACHED = "backlog_limit_reached"
    HABIT_LIMIT_REACHED = "habit_limit_reached"
    SUBCATEGORY_LIMIT_REACHED = "subcategory_limit_reached"
    LABEL_LIMIT_REACHED = "label_limit_reached"
    STOPWATCH_ALREADY_RUNNING = "stopwatch_already_running"
    STOPWATCH_NOT_ALLOWED = "stopwatch_not_allowed"
    STOPWATCH_CLOSED = "stopwatch_closed"
    EXPORT_EXPIRED = "export_expired"
    EMAIL_CHANGE_UNAVAILABLE = "email_change_unavailable"
    PAYLOAD_TOO_LARGE = "payload_too_large"
    UNSUPPORTED_MEDIA_TYPE = "unsupported_media_type"
    IDEMPOTENCY_KEY_REQUIRED = "idempotency_key_required"
    IDEMPOTENCY_KEY_REUSED = "idempotency_key_reused"
    RATE_LIMITED = "rate_limited"
    SERVER_ERROR = "server_error"


TITLES: dict[str, Any] = {
    ErrorCode.ACCOUNT_PENDING_DELETION: _("Account pending deletion"),
    ErrorCode.AGE_BELOW_MINIMUM: _("Below the minimum age"),
    ErrorCode.ONBOARDING_INCOMPLETE: _("Onboarding incomplete"),
    ErrorCode.SENSITIVE_CONSENT_REQUIRED: _("Sensitive data consent required"),
    ErrorCode.SUBCATEGORY_NAME_TAKEN: _("That subcategory already exists"),
    ErrorCode.SUBCATEGORY_IN_USE: _("The subcategory has active habits"),
    ErrorCode.LABEL_NAME_TAKEN: _("That label already exists"),
    ErrorCode.ACCOUNT_RESTORE_UNAVAILABLE: _("The deletion can no longer be cancelled here"),
    ErrorCode.VALIDATION_ERROR: _("Validation error"),
    ErrorCode.CONFIRMATION_MISMATCH: _("Confirmation does not match"),
    ErrorCode.INVALID_CURSOR: _("Invalid cursor"),
    ErrorCode.AUTHENTICATION_REQUIRED: _("Authentication required"),
    ErrorCode.REAUTHENTICATION_REQUIRED: _("Recent authentication required"),
    ErrorCode.PERMISSION_DENIED: _("Permission denied"),
    ErrorCode.NOT_FOUND: _("Not found"),
    ErrorCode.METHOD_NOT_ALLOWED: _("Method not allowed"),
    ErrorCode.NOT_ACCEPTABLE: _("Not acceptable"),
    ErrorCode.STALE_UPDATE: _("The resource changed since you read it"),
    ErrorCode.CALENDAR_ALREADY_CONNECTED: _("Calendar already connected"),
    ErrorCode.STOPWATCH_ALREADY_RUNNING: _("A stopwatch is already open"),
    ErrorCode.STOPWATCH_NOT_ALLOWED: _("The stopwatch does not time this habit"),
    ErrorCode.STOPWATCH_CLOSED: _("The stopwatch is closed"),
    "focus_habit_not_linked": _("Habit not linked to the calendar"),
    "focus_unit_not_time": _("Habit not measured in time"),
    "focus_calendar_not_connected": _("Calendar not connected"),
    "focus_calendar_link_broken": _("Calendar link broken"),
    "focus_session_running": _("A session is already running"),
    "focus_seconds_exceed_duration": _("Focused time exceeds the duration"),
    "focus_block_overlaps": _("The block shares its time with another one"),
    "focus_no_block": _("No calendar block to start"),
    "plan_limit_reached": _("Session plan limit reached"),
    "preset_not_editable": _("Default presets are read-only"),
    "insufficient_coins": _("Not enough coins"),
    "freeze_limit_reached": _("Streak freeze limit reached"),
    "freeze_not_available": _("No streak freeze available"),
    "freeze_not_today": _("Only today can be protected"),
    "freeze_day_not_due": _("The habit is not due today"),
    "freeze_habit_not_eligible": _("This habit cannot take streak freezes"),
    "freeze_week_used": _("A day of that week is already protected"),
    "freeze_consecutive_day": _("Protected days cannot be in a row"),
    "freeze_day_taken": _("That date is already protected"),
    "period_not_failed": _("The period was not failed"),
    "period_already_protected": _("The period is already protected"),
    "sync_cursor_expired": _("Sync cursor expired"),
    ErrorCode.DAY_ALREADY_LOGGED: _("Already logged"),
    ErrorCode.HABIT_ARCHIVED: _("The habit is archived"),
    ErrorCode.HABIT_TITLE_TAKEN: _("That habit already exists"),
    ErrorCode.MONTH_DAY_CONFIRMATION_REQUIRED: _("Confirm the last day of short months"),
    ErrorCode.CALENDAR_CONNECTION_REQUIRED: _("Calendar connection required"),
    ErrorCode.CALENDAR_SERIES_INVALID: _("Invalid calendar series"),
    ErrorCode.CALENDAR_SERIES_TAKEN: _("Calendar series already linked"),
    ErrorCode.CALENDAR_SERIES_OVERLAPS: _("Calendar series at the same time"),
    ErrorCode.HABIT_TRACKED_BY_SESSIONS: _("This habit is tracked by focus sessions"),
    ErrorCode.GOAL_PERIOD_INVALID: _("Goal period not available"),
    ErrorCode.GOAL_CREATION_LOCKED: _("Goal horizon locked"),
    ErrorCode.GOAL_PARENT_INVALID: _("Invalid parent goal"),
    ErrorCode.SUBGOAL_CATEGORY_INVALID: _("Category outside the goal's area"),
    ErrorCode.GOAL_LIMIT_REACHED: _("Goal limit reached"),
    ErrorCode.GOAL_STARTED: _("The goal's period has started"),
    ErrorCode.GOAL_HAS_CALENDAR_HABITS: _("The goal has calendar habits"),
    ErrorCode.GOAL_BRANCH_MISMATCH: _("Habit and goal in different branches"),
    ErrorCode.GOAL_NOT_OPEN: _("The goal is not open"),
    ErrorCode.GOAL_METRIC_REQUIRED: _("A goal needs a metric"),
    ErrorCode.GOAL_NOT_DUE: _("The goal is not due yet"),
    ErrorCode.GOAL_NOT_APPROVED: _("The goal is not approved"),
    ErrorCode.GOAL_NOT_RESCHEDULABLE: _("The goal cannot be rescheduled"),
    ErrorCode.METRIC_NOT_OUTCOME: _("Process metrics are computed"),
    ErrorCode.READING_IS_START: _("That is the starting value"),
    ErrorCode.HABIT_FEEDS_METRIC: _("The habit feeds a goal metric"),
    ErrorCode.VISION_YEAR_INVALID: _("That year cannot be planned"),
    ErrorCode.VISION_YEAR_CLOSED: _("The year has ended"),
    ErrorCode.OBJECTIVE_LIMIT_REACHED: _("Objective limit reached"),
    ErrorCode.OBJECTIVE_NOT_ACTIVE: _("The objective is not active"),
    ErrorCode.OBJECTIVE_NOT_MET: _("The objective is not met yet"),
    ErrorCode.OBJECTIVE_IN_USE: _("The objective has open work"),
    ErrorCode.OBJECTIVE_COMPUTED: _("The value comes from a habit"),
    ErrorCode.CHECKPOINT_PERIOD_INVALID: _("Checkpoint period not available"),
    ErrorCode.CHECKPOINT_PERIOD_TAKEN: _("That period already has a checkpoint"),
    ErrorCode.CHECKPOINT_NOT_OPEN: _("The checkpoint is not open yet"),
    ErrorCode.CHECKPOINT_NOT_PLANNABLE: _("The checkpoint takes no plan"),
    ErrorCode.CHECKPOINT_CLOSED: _("The checkpoint has ended"),
    ErrorCode.CHECKPOINT_REQUIRED: _("The period needs a checkpoint"),
    ErrorCode.IMAGE_LIMIT_REACHED: _("Image limit reached"),
    ErrorCode.TASKS_NEED_PARENT_GOAL: _("A sub-goal has no tasks of its own"),
    ErrorCode.TASK_LIMIT_REACHED: _("Task limit reached"),
    ErrorCode.TASKS_CLOSED: _("The task list is closed"),
    ErrorCode.ROUTINE_NEEDS_PARENT_GOAL: _("A sub-goal has no routine of its own"),
    ErrorCode.ROUTINE_LIMIT_REACHED: _("Routine limit reached"),
    ErrorCode.ROUTINE_CLOSED: _("The routine is closed"),
    ErrorCode.ROUTINE_DAY_CLOSED: _("That day of the routine is closed"),
    ErrorCode.REVIEW_NOT_OPEN: _("The review is not open yet"),
    ErrorCode.REVIEW_CLOSED: _("The review is closed"),
    ErrorCode.BALANCE_CLOSED: _("The balance is closed"),
    ErrorCode.OBJECTIVE_ALREADY_CARRIED: _("The objective was already carried"),
    ErrorCode.SAVINGS_NOT_AVAILABLE: _("The objective takes no savings plan"),
    ErrorCode.SAVINGS_LIMIT_REACHED: _("Savings plan limit reached"),
    ErrorCode.SAVINGS_BALANCE_NEGATIVE: _("Not enough saved"),
    ErrorCode.BACKLOG_NEEDS_CALENDAR_HABIT: _("Only calendar habits have a backlog"),
    ErrorCode.BACKLOG_LIMIT_REACHED: _("Backlog limit reached"),
    ErrorCode.HABIT_LIMIT_REACHED: _("Habit limit reached"),
    ErrorCode.SUBCATEGORY_LIMIT_REACHED: _("Subcategory limit reached"),
    ErrorCode.LABEL_LIMIT_REACHED: _("Label limit reached"),
    ErrorCode.EXPORT_EXPIRED: _("Export expired"),
    ErrorCode.EMAIL_CHANGE_UNAVAILABLE: _("The confirmation link no longer works"),
    ErrorCode.PAYLOAD_TOO_LARGE: _("Payload too large"),
    ErrorCode.UNSUPPORTED_MEDIA_TYPE: _("Unsupported media type"),
    ErrorCode.IDEMPOTENCY_KEY_REQUIRED: _("Idempotency-Key header required"),
    ErrorCode.IDEMPOTENCY_KEY_REUSED: _("Idempotency-Key reused with another request"),
    ErrorCode.RATE_LIMITED: _("Too many requests"),
    ErrorCode.SERVER_ERROR: _("Server error"),
}


class ApiError(Exception):
    """Business or protocol error rendered as an RFC 9457 problem."""

    def __init__(
        self,
        status: int,
        code: str,
        detail: Any = None,
        *,
        errors: dict[str, list[dict[str, str]]] | None = None,
        extra: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(code)
        self.status = status
        self.code = code
        self.detail = detail
        self.errors = errors
        self.extra = extra or {}
        self.headers = headers or {}


def field_error(field: str, code: str, message: Any) -> ApiError:
    """400 validation_error for one field."""
    return ApiError(
        400,
        ErrorCode.VALIDATION_ERROR,
        _("One or more fields are invalid."),
        errors={field: [{"code": code, "message": str(message)}]},
    )


ERROR_CODES: list[str] = sorted(TITLES)
