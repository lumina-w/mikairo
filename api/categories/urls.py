from django.urls import path

from categories.views import (
    CategoryDetailView,
    CategoryListView,
    LabelDetailView,
    LabelListView,
    LifeAreaListView,
    LifeAreaTreeView,
    SubcategoryCreateView,
    SubcategoryDetailView,
)

urlpatterns = [
    path("categories", CategoryListView.as_view(), name="categories"),
    path("life-areas", LifeAreaListView.as_view(), name="life-areas"),
    path("life-areas/tree", LifeAreaTreeView.as_view(), name="life-area-tree"),
    path("subcategories", SubcategoryCreateView.as_view(), name="subcategories"),
    path("subcategories/<uuid:id>", SubcategoryDetailView.as_view(), name="subcategory-detail"),
    path("labels", LabelListView.as_view(), name="labels"),
    path("labels/<uuid:id>", LabelDetailView.as_view(), name="label-detail"),
    path("categories/<uuid:id>", CategoryDetailView.as_view(), name="category-detail"),
]
