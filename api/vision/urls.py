from django.urls import path

from vision import views

OBJECTIVE = "objectives/<uuid:id>"

urlpatterns = [
    path("visions/<int:year>", views.VisionView.as_view(), name="vision"),
    path("visions/<int:year>/cover", views.VisionCoverView.as_view(), name="vision-cover"),
    path(
        "visions/<int:year>/objectives", views.ObjectiveListView.as_view(), name="vision-objectives"
    ),
    path(OBJECTIVE, views.ObjectiveDetailView.as_view(), name="objective-detail"),
    path(f"{OBJECTIVE}/achieve", views.ObjectiveAchieveView.as_view(), name="objective-achieve"),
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
        "objective-readings/<uuid:id>",
        views.ObjectiveReadingDetailView.as_view(),
        name="objective-reading-detail",
    ),
    path("checkpoints/<uuid:id>", views.CheckpointDetailView.as_view(), name="checkpoint-detail"),
    path("vision-images/<uuid:id>", views.VisionImageView.as_view(), name="vision-image"),
]
