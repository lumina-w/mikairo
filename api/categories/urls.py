from django.urls import path

from categories.views import (
    LabelDetailView,
    LabelListView,
    LifeAreaListView,
    LifeAreaTreeView,
    SubcategoryCreateView,
    SubcategoryDetailView,
)

urlpatterns = [
    path("life-areas", LifeAreaListView.as_view(), name="life-areas"),
    path("life-areas/tree", LifeAreaTreeView.as_view(), name="life-area-tree"),
    path("subcategories", SubcategoryCreateView.as_view(), name="subcategories"),
    path("subcategories/<uuid:id>", SubcategoryDetailView.as_view(), name="subcategory-detail"),
    path("labels", LabelListView.as_view(), name="labels"),
    path("labels/<uuid:id>", LabelDetailView.as_view(), name="label-detail"),
]
