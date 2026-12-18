from django.urls import path

from goals import views

urlpatterns = [
    path("goals", views.GoalListView.as_view(), name="goals"),
    path("goals/locks", views.GoalLockListView.as_view(), name="goal-locks"),
    path("goals/<uuid:id>", views.GoalDetailView.as_view(), name="goal-detail"),
    path("goals/<uuid:id>/metrics", views.GoalMetricListView.as_view(), name="goal-metrics"),
    path("goal-metrics/<uuid:id>", views.GoalMetricDetailView.as_view(), name="goal-metric-detail"),
]
