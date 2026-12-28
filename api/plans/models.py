"""Action plans of a checkpoint or a goal (ADR 0021 section 5): tasks (flow 22)."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.models import BaseModel, ChangeSeqModel


class PlanRow(BaseModel, ChangeSeqModel):
    """A soft deleted row that belongs to one checkpoint or to one goal."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    checkpoint = models.ForeignKey(
        "vision.Checkpoint",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="%(class)ss",
    )
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.CASCADE, related_name="%(class)ss"
    )
    position = models.PositiveIntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True
        ordering = ["position", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(checkpoint__isnull=False, goal__isnull=True)
                | Q(checkpoint__isnull=True, goal__isnull=False),
                name="%(class)s_has_one_owner",
            )
        ]


class TaskStage(PlanRow):
    """A heading of a task list."""

    title = models.CharField(max_length=80)

    def __str__(self) -> str:
        return self.title


class Task(PlanRow):
    """Something to do once (R35). It never touches a habit, a streak or the coins."""

    stage = models.ForeignKey(
        TaskStage, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks"
    )
    title = models.CharField(max_length=120)
    due_date = models.DateField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)
    # When it was last ticked or unticked, on the device that did it: the latest
    # tick wins, whatever was edited in between.
    ticked_at = models.DateTimeField(null=True, blank=True)

    class Meta(PlanRow.Meta):
        indexes = [models.Index(fields=["user", "due_date"])]

    def __str__(self) -> str:
        return self.title
