from django.urls import path

from reports import views

urlpatterns = [
    path("reports", views.ReportListView.as_view(), name="reports"),
    path("reports/<str:horizon>/current", views.CurrentReportView.as_view(), name="report-current"),
    path(
        "reports/<str:horizon>/<isodate:period_start>",
        views.ReportDetailView.as_view(),
        name="report",
    ),
    path(
        "reports/<str:horizon>/<isodate:period_start>/read",
        views.ReportReadView.as_view(),
        name="report-read",
    ),
]
