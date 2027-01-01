from typing import Any

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.idempotency import idempotent
from core.pagination import PagePagination
from core.schema import IDEMPOTENCY_KEY
from gamification.models import CoinTransaction, StreakFreeze, TransactionKind
from gamification.selectors.freezes import freeze_events
from gamification.selectors.transactions import transactions_of
from gamification.serializers import (
    CoinTransactionSerializer,
    FreezeDaySerializer,
    StreakFreezeAppliedSerializer,
    StreakFreezeApplySerializer,
    StreakFreezeEventSerializer,
    StreakFreezePurchaseSerializer,
    TransactionQuerySerializer,
    WalletSerializer,
)
from gamification.services.coins import purchase_freeze, repurchase_horizon, wallet
from gamification.services.freezes import apply_freeze, freeze_day
from tracking.services.logs import habit_of


class WalletView(APIView):
    @extend_schema(
        operation_id="getWallet", tags=["gamification"], responses={200: WalletSerializer}
    )
    def get(self, request: Request) -> Response:
        return Response(WalletSerializer(wallet(request.user)).data)


class CoinTransactionListView(generics.ListAPIView):
    serializer_class = CoinTransactionSerializer
    queryset = CoinTransaction.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = PagePagination

    def get_queryset(self):
        query = TransactionQuerySerializer(data=self.request.query_params)
        query.is_valid(raise_exception=True)
        return transactions_of(self.request.user, query.validated_data.get("kind"))

    @extend_schema(
        operation_id="listCoinTransactions",
        tags=["gamification"],
        parameters=[OpenApiParameter("kind", str, enum=TransactionKind.values)],
    )
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)


class PurchaseFreezeView(APIView):
    throttle_scope = "purchase"

    @extend_schema(
        operation_id="purchaseStreakFreeze",
        tags=["gamification"],
        parameters=[IDEMPOTENCY_KEY],
        request=None,
        responses={201: StreakFreezePurchaseSerializer},
    )
    @idempotent("purchaseStreakFreeze")
    def post(self, request: Request) -> Response:
        key = request.META.get("HTTP_IDEMPOTENCY_KEY", "")
        freeze = purchase_freeze(request.user, key)
        user: Any = request.user
        user.refresh_from_db()
        return Response(
            StreakFreezePurchaseSerializer({"freeze": freeze, "wallet": wallet(user)}).data,
            status=201,
        )


class RepurchaseLockView(APIView):
    throttle_scope = "purchase"

    @extend_schema(
        operation_id="repurchaseGoalLock",
        tags=["gamification"],
        parameters=[IDEMPOTENCY_KEY],
        request=None,
        responses={200: WalletSerializer},
    )
    @idempotent("repurchaseGoalLock")
    def post(self, request: Request, horizon: str) -> Response:
        """Flow 19 decision 6: lift every open lock of a goal horizon."""
        key = request.META.get("HTTP_IDEMPOTENCY_KEY", "")
        repurchase_horizon(request.user, horizon, key)
        user: Any = request.user
        user.refresh_from_db()
        return Response(WalletSerializer(wallet(user)).data)


class FreezeDayView(APIView):
    @extend_schema(
        operation_id="getStreakFreezeDay",
        tags=["gamification"],
        responses={200: FreezeDaySerializer},
    )
    def get(self, request: Request) -> Response:
        """R19: what a freeze can protect today, habit by habit."""
        return Response(FreezeDaySerializer(freeze_day(request.user)).data)


class FreezeEventListView(generics.ListAPIView):
    serializer_class = StreakFreezeEventSerializer
    queryset = StreakFreeze.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = PagePagination

    def get_queryset(self):
        return freeze_events(self.request.user)

    @extend_schema(operation_id="listStreakFreezeEvents", tags=["gamification"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        """Flow 19 decision 10: the freezes bought, earned and used."""
        return super().get(request, *args, **kwargs)


class ApplyFreezeView(APIView):
    @extend_schema(
        operation_id="applyStreakFreeze",
        tags=["gamification"],
        request=StreakFreezeApplySerializer,
        responses={200: StreakFreezeAppliedSerializer},
    )
    def post(self, request: Request, id: str) -> Response:
        habit = habit_of(request.user, id)
        data = StreakFreezeApplySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        freeze, streak = apply_freeze(request.user, habit, data.validated_data["period_start"])
        return Response(
            StreakFreezeAppliedSerializer({"freeze": freeze, "current_streak": streak}).data
        )
