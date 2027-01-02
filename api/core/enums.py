"""Product-wide enumerations returned as stable codes (GET /meta/enums).

The values are the contract's (api/openapi.yaml); the
frontend translates labels, so the labels here are only for the Django
admin.
"""

from django.db import models


class HabitKind(models.TextChoices):
    POSITIVE = "positive", "positive"
    NEGATIVE = "negative", "negative"


class LinkType(models.TextChoices):
    FREE = "free", "free"
    CALENDAR = "calendar", "calendar"


class Frequency(models.TextChoices):
    """ADR 0019 section 3."""

    DAILY = "daily", "daily"
    WEEKLY = "weekly", "weekly"
    BIWEEKLY = "biweekly", "biweekly"
    MONTHLY = "monthly", "monthly"
    QUARTERLY = "quarterly", "quarterly"


class MonthlyMode(models.TextChoices):
    WEEKDAYS = "weekdays", "weekdays"
    NTH_WEEKDAY = "nth_weekday", "nth_weekday"
    MONTH_DAYS = "month_days", "month_days"
    ANY_DAY = "any_day", "any_day"


class RecurrenceEnd(models.TextChoices):
    NEVER = "never", "never"
    ON_DATE = "on_date", "on_date"
    AFTER_COUNT = "after_count", "after_count"
    ONCE = "once", "once"


class Moment(models.TextChoices):
    MORNING = "morning", "morning"
    AFTERNOON = "afternoon", "afternoon"
    EVENING = "evening", "evening"


class Currency(models.TextChoices):
    COP = "cop", "cop"
    USD = "usd", "usd"


HORIZON_DAYS = (7, 30, 90)
DEFAULT_HORIZON_DAYS = 30


class EvaluationHorizon(models.TextChoices):
    DAY = "day", "day"
    WEEK = "week", "week"
    BIWEEKLY = "biweekly", "biweekly"
    MONTH = "month", "month"
    QUARTER = "quarter", "quarter"


class StreakHorizon(models.TextChoices):
    DAY = "day", "day"
    WEEK = "week", "week"
    MONTH = "month", "month"
    QUARTER = "quarter", "quarter"


class ResultState(models.TextChoices):
    FAILED = "failed", "failed"
    MINIMUM = "minimum", "minimum"
    PARTIAL = "partial", "partial"
    TARGET = "target", "target"
    APPROVED = "approved", "approved"
    APPROVED_TARGET = "approved_target", "approved_target"


class HorizonResult(models.TextChoices):
    OPEN = "open", "open"
    APPROVED = "approved", "approved"
    FAILED = "failed", "failed"
    # Cut short when the habit was linked to a goal, unlinked or moved (flow 13):
    # never evaluated, no coins and no bonus.
    DROPPED = "dropped", "dropped"


class HorizonBonus(models.TextChoices):
    """What an approved implementation horizon gave (flow 19 decision 3)."""

    FREEZE = "freeze", "freeze"
    COINS = "coins", "coins"


class NotificationType(models.TextChoices):
    MILESTONE = "milestone", "milestone"
    REPORT_READY = "report_ready", "report_ready"
    CALENDAR_SYNC_ERROR = "calendar_sync_error", "calendar_sync_error"
    CALENDAR_LINK_BROKEN = "calendar_link_broken", "calendar_link_broken"
    GOAL_CLOSED = "goal_closed", "goal_closed"
    GOAL_PROGRESS = "goal_progress", "goal_progress"
    HABIT_HORIZON_CLOSED = "habit_horizon_closed", "habit_horizon_closed"
    LIMIT_PROPOSAL = "limit_proposal", "limit_proposal"
    EXPORT_READY = "export_ready", "export_ready"
    CHECKPOINT_WINDOW_OPEN = "checkpoint_window_open", "checkpoint_window_open"
    CHECKPOINT_UNPLANNED = "checkpoint_unplanned", "checkpoint_unplanned"
    REVIEW_OPEN = "review_open", "review_open"
    STREAK_LOST = "streak_lost", "streak_lost"


class ReviewDecision(models.TextChoices):
    """What the quarterly review decides about an objective (R38)."""

    KEEP = "keep", "keep"
    ADJUST = "adjust", "adjust"
    ACHIEVE = "achieve", "achieve"
    DROP = "drop", "drop"


class ReviewMissing(models.TextChoices):
    """What to do with what a checkpoint did not reach (R38)."""

    CATCH_UP = "catch_up", "catch_up"
    SPREAD = "spread", "spread"
    COPY_TEXT = "copy_text", "copy_text"


class ObjectiveType(models.TextChoices):
    """What an objective of the vision measures (R32)."""

    MATERIAL = "material", "material"
    PHYSICAL = "physical", "physical"
    MEASURABLE = "measurable", "measurable"
    ACHIEVEMENT = "achievement", "achievement"


class ObjectivePriority(models.TextChoices):
    HIGH = "high", "high"
    NORMAL = "normal", "normal"
    LOW = "low", "low"


class ObjectiveStatus(models.TextChoices):
    PLANNED = "planned", "planned"
    ACTIVE = "active", "active"
    ACHIEVED = "achieved", "achieved"
    DROPPED = "dropped", "dropped"


class ObjectivePace(models.TextChoices):
    """How an objective in progress goes against its expected pace (flow 28)."""

    ON_PACE = "on_pace", "on_pace"
    BEHIND = "behind", "behind"


class AttentionReason(models.TextChoices):
    """Why an objective asks for a decision, in the order they apply (flow 28)."""

    DEADLINE_PASSED = "deadline_passed", "deadline_passed"
    CHECKPOINT_MISSED = "checkpoint_missed", "checkpoint_missed"
    BEHIND = "behind", "behind"
    QUIET = "quiet", "quiet"


class UpcomingKind(models.TextChoices):
    """What a coming date of the year holds (flow 28)."""

    CHECKPOINTS_CLOSE = "checkpoints_close", "checkpoints_close"
    QUARTER_OPENS = "quarter_opens", "quarter_opens"
    DEADLINE = "deadline", "deadline"


# To start and in progress (flow 27): both take plans and values.
OPEN_OBJECTIVE = (ObjectiveStatus.PLANNED, ObjectiveStatus.ACTIVE)


class CheckpointSpan(models.TextChoices):
    HALF_YEAR = "half_year", "half_year"
    QUARTER = "quarter", "quarter"
    MONTH = "month", "month"


class CheckpointResult(models.TextChoices):
    PENDING = "pending", "pending"
    REACHED = "reached", "reached"
    MISSED = "missed", "missed"


CHECKPOINT_STATES = ["locked", "open", "reached", "missed"]


class MilestoneUnit(models.TextChoices):
    """R9: a habit's milestones are counted in the unit of its frequency (flow 18)."""

    DAYS = "days", "days"
    WEEKS = "weeks", "weeks"
    MONTHS = "months", "months"


MILESTONE_THRESHOLDS: dict[str, tuple[int, ...]] = {
    MilestoneUnit.DAYS: (7, 14, 30, 90, 180, 365),
    MilestoneUnit.WEEKS: (4, 12, 26, 52),
    MilestoneUnit.MONTHS: (3, 6, 12),
}

# Live rows per user (flow 06 revision, decision 4); archived habits count.
HABITS_MAX = 100
SUBCATEGORIES_MAX = 30
LABELS_MAX = 50

LIMITS = {
    "habits_max": HABITS_MAX,
    "subcategories_max": SUBCATEGORIES_MAX,
    "labels_max": LABELS_MAX,
    "habit_title_max": 60,
    "habit_description_max": 280,
    "note_max": 280,
    "reminders_per_habit_max": 10,
    "sync_max_operations": 500,
}


class Polarity(models.TextChoices):
    """Build or quit, fixed per subcategory (ADR 0019, R21)."""

    BUILD = "build", "build"
    QUIT = "quit", "quit"


class MeasureUnit(models.TextChoices):
    """The eleven units of ADR 0020 section 6, stored as integers in a base unit."""

    YES_NO = "yes_no", "yes_no"
    TIMES = "times", "times"
    MINUTES = "minutes", "minutes"
    MILLILITERS = "milliliters", "milliliters"
    GRAMS = "grams", "grams"
    STEPS = "steps", "steps"
    METERS = "meters", "meters"
    PAGES = "pages", "pages"
    WORDS = "words", "words"
    KILOCALORIES = "kilocalories", "kilocalories"
    MONEY = "money", "money"


class LifeAreaKey(models.TextChoices):
    """The eight fixed areas of the tree (ADR 0020); the seed rows use these keys."""

    HEALTH = "health", "health"
    RELATIONSHIPS = "relationships", "relationships"
    WORK = "work", "work"
    EDUCATION = "education", "education"
    MONEY = "money", "money"
    PURPOSE = "purpose", "purpose"
    LEISURE = "leisure", "leisure"
    HOME = "home", "home"


class GoalHorizon(models.TextChoices):
    """Calendar periods of a goal (ADR 0019 section 8)."""

    WEEKLY = "weekly", "weekly"
    MONTHLY = "monthly", "monthly"
    QUARTERLY = "quarterly", "quarterly"


class GoalStatus(models.TextChoices):
    ACTIVE = "active", "active"
    APPROVED = "approved", "approved"
    FAILED = "failed", "failed"
    ARCHIVED = "archived", "archived"
    RESCHEDULED = "rescheduled", "rescheduled"


class MetricKind(models.TextChoices):
    OUTCOME = "outcome", "outcome"
    PROCESS = "process", "process"


class ProcessSource(models.TextChoices):
    HABIT_COMPLIANCE = "habit_compliance", "habit_compliance"
    HABIT_TOTAL = "habit_total", "habit_total"
    PLAN_PROGRESS = "plan_progress", "plan_progress"
    TASK_PROGRESS = "task_progress", "task_progress"
    SAVINGS_TOTAL = "savings_total", "savings_total"


class SavingsFrequency(models.TextChoices):
    WEEKLY = "weekly", "weekly"
    BIWEEKLY = "biweekly", "biweekly"
    MONTHLY = "monthly", "monthly"


class SavingsState(models.TextChoices):
    """How a savings plan goes today (R36). Computed, never stored."""

    NOT_STARTED = "not_started", "not_started"
    ON_TIME = "on_time", "on_time"
    AHEAD = "ahead", "ahead"
    BEHIND = "behind", "behind"
    COMPLETE = "complete", "complete"
    OVERDUE = "overdue", "overdue"


class MetricDirection(models.TextChoices):
    UP = "up", "up"
    DOWN = "down", "down"


class MetricUnit(models.TextChoices):
    """The habit units plus centimeters and percent (ADR 0020 section 6)."""

    YES_NO = "yes_no", "yes_no"
    TIMES = "times", "times"
    MINUTES = "minutes", "minutes"
    MILLILITERS = "milliliters", "milliliters"
    GRAMS = "grams", "grams"
    STEPS = "steps", "steps"
    METERS = "meters", "meters"
    PAGES = "pages", "pages"
    WORDS = "words", "words"
    KILOCALORIES = "kilocalories", "kilocalories"
    MONEY = "money", "money"
    CENTIMETERS = "centimeters", "centimeters"
    PERCENT = "percent", "percent"
