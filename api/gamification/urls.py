from django.urls import path

from gamification import views

urlpatterns = [
    path("wallet", views.WalletView.as_view(), name="wallet"),
    path(
        "wallet/transactions", views.CoinTransactionListView.as_view(), name="wallet-transactions"
    ),
    path(
        "store/streak-freezes/purchase", views.PurchaseFreezeView.as_view(), name="freeze-purchase"
    ),
    path("store/streak-freezes/today", views.FreezeDayView.as_view(), name="freeze-day"),
    path("store/streak-freezes/events", views.FreezeEventListView.as_view(), name="freeze-events"),
    path(
        "store/goal-locks/<str:horizon>/repurchase",
        views.RepurchaseLockView.as_view(),
        name="goal-lock-repurchase",
    ),
    path("habits/<uuid:id>/streak-freeze", views.ApplyFreezeView.as_view(), name="freeze-apply"),
]
