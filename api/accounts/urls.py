from allauth.headless.constants import Client
from django.urls import include, path

from accounts.headless import ProviderSignupView
from accounts.views import (
    AccountRestoreView,
    CsrfView,
    EmailChangeConfirmView,
    EmailChangeView,
    ExportDetailView,
    ExportRequestView,
    LatestExportView,
    MeView,
    OnboardingAnswersView,
    PrivacyAcceptanceView,
    ProfilePhotoView,
)
from core.views import not_found

urlpatterns = [
    path("auth/csrf", CsrfView.as_view(), name="auth-csrf"),
    path("auth/restore", AccountRestoreView.as_view(), name="auth-restore"),
    # Before the allauth include so it wins: the first Google sign-in takes the
    # email from Google instead of requiring it in the body.
    path(
        "auth/browser/v1/auth/provider/signup",
        ProviderSignupView.as_api_view(client=Client.BROWSER),
        name="auth-provider-signup",
    ),
    # allauth would change the email without a recent reauthentication, and an
    # unconfirmed address could already sign in: `me/email-change` replaces it.
    path("auth/browser/v1/account/email", not_found, name="auth-account-email-off"),
    # django-allauth headless (browser client) and the provider callbacks.
    path("auth/", include("allauth.headless.urls")),
    path("auth/accounts/", include("allauth.urls")),
    path("me", MeView.as_view(), name="me"),
    path("me/onboarding-answers", OnboardingAnswersView.as_view(), name="me-onboarding-answers"),
    path(
        "me/privacy-acceptance",
        PrivacyAcceptanceView.as_view(),
        name="me-privacy-acceptance",
    ),
    path("me/email-change", EmailChangeView.as_view(), name="me-email-change"),
    path(
        "me/email-change/confirm",
        EmailChangeConfirmView.as_view(),
        name="me-email-change-confirm",
    ),
    path("me/photo", ProfilePhotoView.as_view(), name="me-photo"),
    path("me/export", ExportRequestView.as_view(), name="me-export"),
    path("me/exports/latest", LatestExportView.as_view(), name="me-export-latest"),
    path("me/exports/<uuid:id>", ExportDetailView.as_view(), name="me-export-detail"),
]
