from django.urls import path, register_converter

from vision import views


class QuarterConverter:
    """A quarter of the year, 1 to 4; anything else is not a route."""

    regex = "[1-4]"

    def to_python(self, value: str) -> int:
        return int(value)

    def to_url(self, value: int) -> str:
        return str(value)


register_converter(QuarterConverter, "quarter")

OBJECTIVE = "objectives/<uuid:id>"

urlpatterns = [
    path("vision-reviews/current", views.CurrentReviewView.as_view(), name="current-review"),
    path(
        "visions/<int:year>/reviews/<quarter:quarter>",
        views.VisionReviewView.as_view(),
        name="vision-review",
    ),
    path(
        f"{OBJECTIVE}/reviews/<quarter:quarter>",
        views.ObjectiveReviewView.as_view(),
        name="objective-review",
    ),
    path("visions", views.VisionListView.as_view(), name="vision-list"),
    path("visions/<int:year>", views.VisionView.as_view(), name="vision"),
    path("visions/<int:year>/cover", views.VisionCoverView.as_view(), name="vision-cover"),
    path("visions/<int:year>/overview", views.VisionOverviewView.as_view(), name="vision-overview"),
    path("visions/<int:year>/balance", views.VisionBalanceView.as_view(), name="vision-balance"),
    path("visions/<int:year>/plan", views.VisionPlanView.as_view(), name="vision-plan"),
    path(
        "visions/<int:year>/objectives", views.ObjectiveListView.as_view(), name="vision-objectives"
    ),
    path(OBJECTIVE, views.ObjectiveDetailView.as_view(), name="objective-detail"),
    path(f"{OBJECTIVE}/achieve", views.ObjectiveAchieveView.as_view(), name="objective-achieve"),
    path(f"{OBJECTIVE}/move", views.ObjectiveMoveView.as_view(), name="objective-move"),
    path(f"{OBJECTIVE}/progress", views.ObjectiveProgressView.as_view(), name="objective-progress"),
    path(f"{OBJECTIVE}/carry", views.ObjectiveCarryView.as_view(), name="objective-carry"),
    path(f"{OBJECTIVE}/drop", views.ObjectiveDropView.as_view(), name="objective-drop"),
    path(f"{OBJECTIVE}/reopen", views.ObjectiveReopenView.as_view(), name="objective-reopen"),
    path(
        f"{OBJECTIVE}/readings", views.ObjectiveReadingListView.as_view(), name="objective-readings"
    ),
    path(f"{OBJECTIVE}/images", views.ObjectiveImageListView.as_view(), name="objective-images"),
    path(
        f"{OBJECTIVE}/checkpoints", views.CheckpointListView.as_view(), name="objective-checkpoints"
    ),
    path(
        f"{OBJECTIVE}/checkpoints/bulk",
        views.CheckpointBulkView.as_view(),
        name="objective-checkpoints-bulk",
    ),
    path(
        "objective-readings/<uuid:id>",
        views.ObjectiveReadingDetailView.as_view(),
        name="objective-reading-detail",
    ),
    path("checkpoints/<uuid:id>", views.CheckpointDetailView.as_view(), name="checkpoint-detail"),
    path("vision-images/<uuid:id>", views.VisionImageView.as_view(), name="vision-image"),
]
