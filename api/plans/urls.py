from django.urls import path

from plans import views

CHECKPOINT = "checkpoints/<uuid:id>"
OBJECTIVE = "objectives/<uuid:id>"
GOAL = "goals/<uuid:id>"

urlpatterns = [
    path(f"{CHECKPOINT}/tasks", views.CheckpointTasksView.as_view(), name="checkpoint-tasks"),
    path(
        f"{CHECKPOINT}/task-stages",
        views.CheckpointTaskStagesView.as_view(),
        name="checkpoint-task-stages",
    ),
    path(
        f"{CHECKPOINT}/tasks/order",
        views.CheckpointTaskOrderView.as_view(),
        name="checkpoint-task-order",
    ),
    path(
        f"{CHECKPOINT}/tasks/move",
        views.CheckpointTaskMoveView.as_view(),
        name="checkpoint-task-move",
    ),
    path(f"{GOAL}/tasks", views.GoalTasksView.as_view(), name="goal-tasks"),
    path(f"{GOAL}/task-stages", views.GoalTaskStagesView.as_view(), name="goal-task-stages"),
    path(f"{GOAL}/tasks/order", views.GoalTaskOrderView.as_view(), name="goal-task-order"),
    path(f"{CHECKPOINT}/routine", views.CheckpointRoutineView.as_view(), name="checkpoint-routine"),
    path(
        f"{CHECKPOINT}/routine/copy",
        views.CheckpointRoutineCopyView.as_view(),
        name="checkpoint-routine-copy",
    ),
    path(f"{GOAL}/routine", views.GoalRoutineView.as_view(), name="goal-routine"),
    path(f"{GOAL}/routine/copy", views.GoalRoutineCopyView.as_view(), name="goal-routine-copy"),
    path("tasks/<uuid:id>", views.TaskDetailView.as_view(), name="task-detail"),
    path("task-stages/<uuid:id>", views.TaskStageDetailView.as_view(), name="task-stage-detail"),
    path(f"{OBJECTIVE}/savings-plans", views.SavingsPlanListView.as_view(), name="savings-plans"),
    path(
        f"{OBJECTIVE}/savings-plans/preview",
        views.SavingsPlanPreviewView.as_view(),
        name="savings-plan-preview",
    ),
    path(
        f"{OBJECTIVE}/savings-plans/checkpoints",
        views.SavingsCheckpointsView.as_view(),
        name="savings-checkpoints",
    ),
    path(
        "savings-plans/<uuid:id>", views.SavingsPlanDetailView.as_view(), name="savings-plan-detail"
    ),
    path(
        "savings-plans/<uuid:id>/movements",
        views.SavingsMovementListView.as_view(),
        name="savings-movements",
    ),
    path(
        "savings-movements/<uuid:id>",
        views.SavingsMovementDetailView.as_view(),
        name="savings-movement-detail",
    ),
]
