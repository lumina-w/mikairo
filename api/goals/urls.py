from django.urls import path

from goals import views

urlpatterns = [
    path("goals", views.GoalListView.as_view(), name="goals"),
    path("goals/locks", views.GoalLockListView.as_view(), name="goal-locks"),
    path("goals/<uuid:id>", views.GoalDetailView.as_view(), name="goal-detail"),
    path("goals/<uuid:id>/metrics", views.GoalMetricListView.as_view(), name="goal-metrics"),
    path("goals/<uuid:id>/close", views.GoalCloseView.as_view(), name="goal-close"),
    path("goals/<uuid:id>/archive", views.GoalArchiveView.as_view(), name="goal-archive"),
    path("goals/<uuid:id>/unarchive", views.GoalUnarchiveView.as_view(), name="goal-unarchive"),
    path("goal-metrics/<uuid:id>", views.GoalMetricDetailView.as_view(), name="goal-metric-detail"),
    path(
        "goal-metrics/<uuid:id>/history",
        views.MetricHistoryView.as_view(),
        name="goal-metric-history",
    ),
    path(
        "goal-metrics/<uuid:id>/readings",
        views.MetricReadingListView.as_view(),
        name="goal-metric-readings",
    ),
    path(
        "metric-readings/<uuid:id>",
        views.MetricReadingDetailView.as_view(),
        name="metric-reading-detail",
    ),
]
