import uuid

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.request import Request
from rest_framework.response import Response

from categories.models import LifeArea
from categories.selectors.categories import categories_for
from categories.selectors.tree import labels_for, life_area_tree, own_subcategories
from categories.serializers import (
    CategoryInputSerializer,
    CategorySerializer,
    CategoryUpdateSerializer,
    LabelInputSerializer,
    LabelSerializer,
    LabelUpdateSerializer,
    LifeAreaSerializer,
    LifeAreaTreeSerializer,
    SubcategoryCreateSerializer,
    SubcategorySerializer,
    SubcategoryUpdateSerializer,
)
from categories.services.categories import create_category, delete_category, update_category
from categories.services.custom import (
    create_label,
    create_subcategory,
    delete_label,
    delete_subcategory,
    update_label,
    update_subcategory,
)
from core.concurrency import ensure_not_stale
from core.errors import field_error
from core.schema import IF_UNMODIFIED_SINCE


class CategoryListView(generics.ListAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        return categories_for(self.request.user)

    @extend_schema(operation_id="listCategories", tags=["categories"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createCategory",
        tags=["categories"],
        request=CategoryInputSerializer,
        responses={201: CategorySerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = CategoryInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = create_category(request.user, serializer.validated_data)
        return Response(
            CategorySerializer(categories_for(request.user).get(id=category.id)).data, status=201
        )


class CategoryDetailView(generics.GenericAPIView):
    serializer_class = CategorySerializer
    lookup_field = "id"

    def get_queryset(self):
        return categories_for(self.request.user)

    @extend_schema(
        operation_id="getCategory", tags=["categories"], responses={200: CategorySerializer}
    )
    def get(self, request: Request, id: str) -> Response:
        return Response(CategorySerializer(self.get_object()).data)

    @extend_schema(
        operation_id="updateCategory",
        tags=["categories"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=CategoryUpdateSerializer,
        responses={200: CategorySerializer},
    )
    def patch(self, request: Request, id: str) -> Response:
        category = self.get_object()
        serializer = CategoryUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        ensure_not_stale(request, category, CategorySerializer(category).data)
        update_category(category, serializer.validated_data)
        return Response(CategorySerializer(self.get_queryset().get(id=category.id)).data)

    @extend_schema(
        operation_id="deleteCategory",
        tags=["categories"],
        parameters=[
            OpenApiParameter(
                "reassign_to", OpenApiTypes.UUID, OpenApiParameter.QUERY, required=False
            ),
        ],
        responses={204: None},
    )
    def delete(self, request: Request, id: str) -> Response:
        category = self.get_object()
        raw = request.query_params.get("reassign_to")
        reassign: uuid.UUID | None = None
        if raw:
            try:
                reassign = uuid.UUID(raw)
            except ValueError as exc:
                raise field_error("reassign_to", "invalid", "Must be a UUID.") from exc
        delete_category(category, reassign)
        return Response(status=204)


class LifeAreaListView(generics.ListAPIView):
    serializer_class = LifeAreaSerializer
    pagination_class = None
    queryset = LifeArea.objects.order_by("sort_order")

    @extend_schema(operation_id="listLifeAreas", tags=["categories"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)


class LifeAreaTreeView(generics.GenericAPIView):
    serializer_class = LifeAreaTreeSerializer
    pagination_class = None

    @extend_schema(
        operation_id="getLifeAreaTree",
        tags=["categories"],
        responses={200: LifeAreaTreeSerializer(many=True)},
    )
    def get(self, request: Request) -> Response:
        return Response(LifeAreaTreeSerializer(life_area_tree(request.user), many=True).data)


class SubcategoryCreateView(generics.GenericAPIView):
    serializer_class = SubcategorySerializer

    @extend_schema(
        operation_id="createSubcategory",
        tags=["categories"],
        request=SubcategoryCreateSerializer,
        responses={201: SubcategorySerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = SubcategoryCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subcategory = create_subcategory(request.user, serializer.validated_data)
        return Response(
            SubcategorySerializer(own_subcategories(request.user).get(id=subcategory.id)).data,
            status=201,
        )


class SubcategoryDetailView(generics.GenericAPIView):
    serializer_class = SubcategorySerializer
    lookup_field = "id"

    def get_queryset(self):
        return own_subcategories(self.request.user)

    @extend_schema(
        operation_id="updateSubcategory",
        tags=["categories"],
        request=SubcategoryUpdateSerializer,
        responses={200: SubcategorySerializer},
    )
    def patch(self, request: Request, id: str) -> Response:
        subcategory = self.get_object()
        serializer = SubcategoryUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        update_subcategory(subcategory, serializer.validated_data)
        return Response(SubcategorySerializer(self.get_queryset().get(id=subcategory.id)).data)

    @extend_schema(operation_id="deleteSubcategory", tags=["categories"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_subcategory(self.get_object())
        return Response(status=204)


class LabelListView(generics.ListAPIView):
    serializer_class = LabelSerializer

    def get_queryset(self):
        return labels_for(self.request.user)

    @extend_schema(operation_id="listLabels", tags=["categories"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createLabel",
        tags=["categories"],
        request=LabelInputSerializer,
        responses={201: LabelSerializer},
    )
    def post(self, request: Request) -> Response:
        serializer = LabelInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        label = create_label(request.user, serializer.validated_data)
        return Response(LabelSerializer(self.get_queryset().get(id=label.id)).data, status=201)


class LabelDetailView(generics.GenericAPIView):
    serializer_class = LabelSerializer
    lookup_field = "id"

    def get_queryset(self):
        return labels_for(self.request.user)

    @extend_schema(
        operation_id="updateLabel",
        tags=["categories"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=LabelUpdateSerializer,
        responses={200: LabelSerializer},
    )
    def patch(self, request: Request, id: str) -> Response:
        label = self.get_object()
        serializer = LabelUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        ensure_not_stale(request, label, LabelSerializer(label).data)
        update_label(label, serializer.validated_data)
        return Response(LabelSerializer(self.get_queryset().get(id=label.id)).data)

    @extend_schema(operation_id="deleteLabel", tags=["categories"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_label(self.get_object())
        return Response(status=204)
