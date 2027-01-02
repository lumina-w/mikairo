from typing import Any

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework.parsers import MultiPartParser
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.concurrency import ensure_not_stale
from core.consent import requires_sensitive_consent
from core.idempotency import idempotent
from core.images import CONTENT_TYPE
from core.schema import IDEMPOTENCY_KEY, IF_UNMODIFIED_SINCE
from vision.models import Objective, Vision
from vision.selectors.balance import vision_balance
from vision.selectors.following import objective_progress_detail
from vision.selectors.overview import vision_overview
from vision.selectors.plan import vision_plan
from vision.selectors.visions import objectives_of, years_of
from vision.serializers import (
    BalanceInputSerializer,
    CheckpointBulkSerializer,
    CheckpointInputSerializer,
    CheckpointUpdateSerializer,
    CurrentReviewSerializer,
    ObjectiveAchieveSerializer,
    ObjectiveCarrySerializer,
    ObjectiveCreateSerializer,
    ObjectiveDropSerializer,
    ObjectiveImageUploadSerializer,
    ObjectiveMoveSerializer,
    ObjectiveProgressSerializer,
    ObjectiveReadingInputSerializer,
    ObjectiveReadingSerializer,
    ObjectiveSerializer,
    ObjectiveUpdateSerializer,
    ReviewInputSerializer,
    ReviewSerializer,
    VisionBalanceSerializer,
    VisionImageUpdateSerializer,
    VisionImageUploadSerializer,
    VisionInputSerializer,
    VisionOverviewSerializer,
    VisionPlanQuerySerializer,
    VisionPlanSerializer,
    VisionSerializer,
    VisionYearsSerializer,
)
from vision.services.balance import carry_objective, write_balance
from vision.services.checkpoints import (
    add_checkpoint,
    add_checkpoints,
    checkpoint_for,
    delete_checkpoint,
    update_checkpoint,
)
from vision.services.images import (
    add_image,
    delete_image,
    describe_image,
    image_for,
    remove_cover,
    set_cover,
)
from vision.services.reviews import decide, open_review, review_of
from vision.services.visions import (
    achieve_objective,
    create_objective,
    delete_objective,
    delete_reading,
    drop_objective,
    move_objective,
    objective_for,
    reading_for,
    record_reading,
    reopen_objective,
    save_vision,
    update_objective,
    vision_for,
)


def _vision_out(user: Any, vision: Vision) -> dict:
    rows = list(objectives_of(user).filter(vision=vision))
    return dict(VisionSerializer(vision, context={"objectives": rows}).data)


def _objective_out(user: Any, objective_id: Any) -> dict:
    return dict(ObjectiveSerializer(objectives_of(user).get(id=objective_id)).data)


def _valid(serializer_class: Any, request: Request, **kwargs: Any) -> dict[str, Any]:
    serializer = serializer_class(data=request.data, **kwargs)
    serializer.is_valid(raise_exception=True)
    return dict(serializer.validated_data)


class ImageUploadView(APIView):
    """Uploads take their own rate limit; the other methods the user's."""

    parser_classes = [MultiPartParser]

    def get_throttles(self) -> list[Any]:
        upload = self.request.method in ("PUT", "POST")
        self.throttle_scope = "vision_image" if upload else None
        return super().get_throttles()


class VisionListView(APIView):
    @extend_schema(
        operation_id="listVisionYears", tags=["vision"], responses={200: VisionYearsSerializer}
    )
    def get(self, request: Request) -> Response:
        return Response(VisionYearsSerializer({"years": years_of(request.user)}).data)


class VisionView(APIView):
    @extend_schema(operation_id="getVision", tags=["vision"], responses={200: VisionSerializer})
    def get(self, request: Request, year: int) -> Response:
        return Response(_vision_out(request.user, vision_for(request.user, year)))

    @extend_schema(
        operation_id="saveVision",
        tags=["vision"],
        request=VisionInputSerializer,
        responses={200: VisionSerializer, 201: VisionSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, year: int) -> Response:
        vision, created = save_vision(request.user, year, _valid(VisionInputSerializer, request))
        return Response(_vision_out(request.user, vision), status=201 if created else 200)


class VisionOverviewView(APIView):
    @extend_schema(
        operation_id="getVisionOverview",
        tags=["vision"],
        responses={200: VisionOverviewSerializer},
    )
    def get(self, request: Request, year: int) -> Response:
        overview = vision_overview(vision_for(request.user, year))
        return Response(VisionOverviewSerializer(overview).data)


class VisionBalanceView(APIView):
    @extend_schema(
        operation_id="getVisionBalance",
        tags=["vision"],
        responses={200: VisionBalanceSerializer},
    )
    def get(self, request: Request, year: int) -> Response:
        balance = vision_balance(vision_for(request.user, year))
        return Response(VisionBalanceSerializer(balance).data)

    @extend_schema(
        operation_id="saveVisionBalance",
        tags=["vision"],
        request=BalanceInputSerializer,
        responses={200: VisionBalanceSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, year: int) -> Response:
        vision = vision_for(request.user, year)
        write_balance(vision, _valid(BalanceInputSerializer, request)["learned"])
        return Response(VisionBalanceSerializer(vision_balance(vision)).data)


class VisionPlanView(APIView):
    @extend_schema(
        operation_id="getVisionPlan",
        tags=["vision"],
        parameters=[
            OpenApiParameter("quarter", OpenApiTypes.INT, required=True, enum=[1, 2, 3, 4])
        ],
        responses={200: VisionPlanSerializer},
    )
    def get(self, request: Request, year: int) -> Response:
        vision = vision_for(request.user, year)
        query = VisionPlanQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        plan = vision_plan(vision, query.validated_data["quarter"])
        return Response(VisionPlanSerializer(plan).data)


class CurrentReviewView(APIView):
    @extend_schema(
        operation_id="getCurrentReview",
        tags=["vision"],
        responses={200: CurrentReviewSerializer},
    )
    def get(self, request: Request) -> Response:
        return Response(CurrentReviewSerializer({"review": open_review(request.user)}).data)


class VisionReviewView(APIView):
    @extend_schema(
        operation_id="getVisionReview", tags=["vision"], responses={200: ReviewSerializer}
    )
    def get(self, request: Request, year: int, quarter: int) -> Response:
        return Response(ReviewSerializer(review_of(vision_for(request.user, year), quarter)).data)


class ObjectiveReviewView(APIView):
    @extend_schema(
        operation_id="reviewObjective",
        tags=["vision"],
        request=ReviewInputSerializer,
        responses={200: ReviewSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str, quarter: int) -> Response:
        objective = objective_for(request.user, id)
        decide(objective, quarter, _valid(ReviewInputSerializer, request))
        return Response(ReviewSerializer(review_of(objective.vision, quarter)).data)


class VisionCoverView(ImageUploadView):
    @extend_schema(
        operation_id="setVisionCover",
        tags=["vision"],
        request={"multipart/form-data": VisionImageUploadSerializer},
        responses={200: VisionSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, year: int) -> Response:
        vision = vision_for(request.user, year)
        set_cover(vision, _valid(VisionImageUploadSerializer, request)["image"])
        return Response(_vision_out(request.user, vision))

    @extend_schema(
        operation_id="removeVisionCover",
        tags=["vision"],
        request=None,
        responses={200: VisionSerializer},
    )
    def delete(self, request: Request, year: int) -> Response:
        vision = remove_cover(vision_for(request.user, year))
        return Response(_vision_out(request.user, vision))


class ObjectiveListView(APIView):
    @extend_schema(
        operation_id="createObjective",
        tags=["vision"],
        parameters=[IDEMPOTENCY_KEY],
        request=ObjectiveCreateSerializer,
        responses={201: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    @idempotent("createObjective")
    def post(self, request: Request, year: int) -> Response:
        vision = vision_for(request.user, year)
        objective = create_objective(vision, _valid(ObjectiveCreateSerializer, request))
        return Response(_objective_out(request.user, objective.id), status=201)


class ObjectiveDetailView(APIView):
    @extend_schema(
        operation_id="getObjective", tags=["vision"], responses={200: ObjectiveSerializer}
    )
    def get(self, request: Request, id: str) -> Response:
        return Response(_objective_out(request.user, objective_for(request.user, id).id))

    @extend_schema(
        operation_id="updateObjective",
        tags=["vision"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=ObjectiveUpdateSerializer,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        data = _valid(ObjectiveUpdateSerializer, request, partial=True)
        ensure_not_stale(request, objective, _objective_out(request.user, objective.id))
        data.pop("updated_at", None)
        update_objective(objective, data)
        return Response(_objective_out(request.user, objective.id))

    @extend_schema(operation_id="deleteObjective", tags=["vision"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_objective(objective_for(request.user, id))
        return Response(status=204)


class ObjectiveAchieveView(APIView):
    @extend_schema(
        operation_id="achieveObjective",
        tags=["vision"],
        request=ObjectiveAchieveSerializer,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        achieve_objective(objective, _valid(ObjectiveAchieveSerializer, request).get("achieved_on"))
        return Response(_objective_out(request.user, objective.id))


class ObjectiveMoveView(APIView):
    @extend_schema(
        operation_id="moveObjective",
        tags=["vision"],
        request=ObjectiveMoveSerializer,
        responses={200: VisionSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        data = _valid(ObjectiveMoveSerializer, request)
        move_objective(objective, data["status"], data.get("before"))
        return Response(_vision_out(request.user, objective.vision))


class ObjectiveProgressView(APIView):
    @extend_schema(
        operation_id="getObjectiveProgress",
        tags=["vision"],
        responses={200: ObjectiveProgressSerializer},
    )
    def get(self, request: Request, id: str) -> Response:
        found = objective_progress_detail(objective_for(request.user, id))
        return Response(ObjectiveProgressSerializer(found).data)


class ObjectiveCarryView(APIView):
    @extend_schema(
        operation_id="carryObjective",
        tags=["vision"],
        parameters=[IDEMPOTENCY_KEY],
        request=ObjectiveCarrySerializer,
        responses={201: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    @idempotent("carryObjective")
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        carried = carry_objective(objective, _valid(ObjectiveCarrySerializer, request))
        return Response(_objective_out(request.user, carried.id), status=201)


class ObjectiveDropView(APIView):
    @extend_schema(
        operation_id="dropObjective",
        tags=["vision"],
        request=ObjectiveDropSerializer,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        drop_objective(objective, _valid(ObjectiveDropSerializer, request).get("note"))
        return Response(_objective_out(request.user, objective.id))


class ObjectiveReopenView(APIView):
    @extend_schema(
        operation_id="reopenObjective",
        tags=["vision"],
        request=None,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective: Objective = reopen_objective(objective_for(request.user, id))
        return Response(_objective_out(request.user, objective.id))


class ObjectiveReadingListView(APIView):
    @extend_schema(
        operation_id="listObjectiveReadings",
        tags=["vision"],
        responses={200: ObjectiveReadingSerializer(many=True)},
    )
    def get(self, request: Request, id: str) -> Response:
        rows = objective_for(request.user, id).readings.all()
        return Response(ObjectiveReadingSerializer(rows, many=True).data)

    @extend_schema(
        operation_id="recordObjectiveReading",
        tags=["vision"],
        request=ObjectiveReadingInputSerializer,
        responses={200: ObjectiveReadingSerializer, 201: ObjectiveReadingSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        reading, created = record_reading(
            objective, _valid(ObjectiveReadingInputSerializer, request)
        )
        return Response(ObjectiveReadingSerializer(reading).data, status=201 if created else 200)


class ObjectiveReadingDetailView(APIView):
    @extend_schema(operation_id="deleteObjectiveReading", tags=["vision"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_reading(reading_for(request.user, id))
        return Response(status=204)


class ObjectiveImageListView(ImageUploadView):
    @extend_schema(
        operation_id="addObjectiveImage",
        tags=["vision"],
        request={"multipart/form-data": ObjectiveImageUploadSerializer},
        responses={201: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        data = _valid(ObjectiveImageUploadSerializer, request)
        add_image(objective, data["image"], data["title"], data["description"])
        return Response(_objective_out(request.user, objective.id), status=201)


class VisionImageView(APIView):
    @extend_schema(
        operation_id="getVisionImage",
        tags=["vision"],
        responses={
            (200, CONTENT_TYPE): OpenApiResponse(OpenApiTypes.BINARY, description="Image"),
        },
    )
    def get(self, request: Request, id: str) -> HttpResponse:
        image = image_for(request.user, id)
        return HttpResponse(bytes(image.content), content_type=CONTENT_TYPE)

    @extend_schema(
        operation_id="updateVisionImage",
        tags=["vision"],
        request=VisionImageUpdateSerializer,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        image = image_for(request.user, id)
        data = _valid(VisionImageUpdateSerializer, request, partial=True)
        objective = describe_image(image, data)
        return Response(_objective_out(request.user, objective.id))

    @extend_schema(operation_id="deleteVisionImage", tags=["vision"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_image(image_for(request.user, id))
        return Response(status=204)


class CheckpointListView(APIView):
    @extend_schema(
        operation_id="createCheckpoint",
        tags=["vision"],
        request=CheckpointInputSerializer,
        responses={201: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        add_checkpoint(objective, _valid(CheckpointInputSerializer, request))
        return Response(_objective_out(request.user, objective.id), status=201)


class CheckpointBulkView(APIView):
    @extend_schema(
        operation_id="createCheckpoints",
        tags=["vision"],
        request=CheckpointBulkSerializer,
        responses={201: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        add_checkpoints(objective, _valid(CheckpointBulkSerializer, request)["checkpoints"])
        return Response(_objective_out(request.user, objective.id), status=201)


class CheckpointDetailView(APIView):
    @extend_schema(
        operation_id="updateCheckpoint",
        tags=["vision"],
        request=CheckpointUpdateSerializer,
        responses={200: ObjectiveSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        checkpoint = checkpoint_for(request.user, id)
        update_checkpoint(checkpoint, _valid(CheckpointUpdateSerializer, request, partial=True))
        return Response(_objective_out(request.user, checkpoint.objective_id))

    @extend_schema(operation_id="deleteCheckpoint", tags=["vision"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_checkpoint(checkpoint_for(request.user, id))
        return Response(status=204)
