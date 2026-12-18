from django.urls import path

from categories.views import CategoryDetailView, CategoryListView, LifeAreaListView

urlpatterns = [
    path("categories", CategoryListView.as_view(), name="categories"),
    path("life-areas", LifeAreaListView.as_view(), name="life-areas"),
    path("categories/<uuid:id>", CategoryDetailView.as_view(), name="category-detail"),
]
