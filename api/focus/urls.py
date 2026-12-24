from django.urls import path

from focus import views

urlpatterns = [
    path("focus/presets", views.FocusPresetListView.as_view(), name="focus-presets"),
    path("focus/presets/<uuid:id>", views.FocusPresetDetailView.as_view(), name="focus-preset"),
    path("focus/sessions", views.FocusSessionListView.as_view(), name="focus-sessions"),
    path("focus/sessions/<uuid:id>", views.FocusSessionDetailView.as_view(), name="focus-session"),
    path(
        "focus/sessions/<uuid:id>/plan",
        views.FocusSessionPlanView.as_view(),
        name="focus-session-plan",
    ),
    path("focus/current-block", views.CurrentBlockView.as_view(), name="focus-current-block"),
    path("habits/<uuid:id>/backlog", views.BacklogView.as_view(), name="habit-backlog"),
    path(
        "habits/<uuid:id>/backlog/stages",
        views.BacklogStageListView.as_view(),
        name="habit-backlog-stages",
    ),
    path(
        "habits/<uuid:id>/backlog/items",
        views.BacklogItemListView.as_view(),
        name="habit-backlog-items",
    ),
    path(
        "habits/<uuid:id>/backlog/order",
        views.BacklogOrderView.as_view(),
        name="habit-backlog-order",
    ),
    path("backlog-stages/<uuid:id>", views.BacklogStageDetailView.as_view(), name="backlog-stage"),
    path("backlog-items/<uuid:id>", views.BacklogItemDetailView.as_view(), name="backlog-item"),
]
