"""First Google sign-in of a new account (allauth `provider_signup` flow).

Kept apart from `accounts.forms`: allauth imports that module as the base of
its own signup forms, so importing allauth's headless inputs there is circular.
"""

import json
from datetime import date
from typing import Any

from allauth.core import context
from allauth.headless.socialaccount.inputs import SignupInput
from allauth.headless.socialaccount.views import ProviderSignupView as BaseProviderSignupView
from allauth.socialaccount.internal.flows.signup import clear_pending_signup
from django import forms
from django.http import HttpRequest, HttpResponse

from accounts.models import User
from accounts.services.google_profile import BIRTH_DATE_KEY, google_name
from accounts.services.onboarding import validate_birth_date
from core.errors import ApiError, ErrorCode


class ProviderSignupInput(SignupInput):
    """The email is the one Google verified.

    The PWA posts only the profile and the consents, so the email comes from the
    pending social login and any value in the body is ignored: the account
    always gets the address Google vouched for. The same goes for the name when
    Google sends one, and the birth date is never read from the body.
    """

    data: Any  # untyped on the allauth base form

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        email = self.initial.get("email")
        if email and self.is_bound:
            data = dict(self.data.items())
            data["email"] = email
            self.data = data

    def clean(self) -> dict[str, Any]:
        super().clean()
        # Out of `extra_data` before it is saved: the date lives in the user alone. A copy,
        # because the session holds this same dict and a corrected form needs it again.
        extra_data = dict(self.sociallogin.account.extra_data)
        stored = extra_data.pop(BIRTH_DATE_KEY, None)
        self.sociallogin.account.extra_data = extra_data
        from_google = []
        if name := google_name(extra_data):
            self.cleaned_data["display_name"] = name
            from_google.append("display_name")
        birth_date = self._adult_birth_date(stored) if stored else None
        if birth_date is not None:
            self.cleaned_data["birth_date"] = birth_date
            from_google.append("birth_date")
        self.cleaned_data["google_profile_fields"] = from_google
        return self.cleaned_data

    def _adult_birth_date(self, stored: str) -> date | None:
        """R31 on the date of Google: under 18 there is no account and nothing is
        kept; an impossible date counts as missing and the onboarding asks for it."""
        birth_date = date.fromisoformat(stored)
        try:
            validate_birth_date(
                User(timezone=self.cleaned_data.get("timezone") or "UTC"), birth_date
            )
        except ApiError as error:
            if error.code != ErrorCode.AGE_BELOW_MINIMUM:
                return None
            clear_pending_signup(context.request)
            raise forms.ValidationError(str(error.detail), code=error.code) from error
        return birth_date


class ProviderSignupView(BaseProviderSignupView):
    input_class = ProviderSignupInput

    def get(self, request: HttpRequest, *args: Any, **kwargs: Any) -> HttpResponse:
        """allauth's answer plus `profile`, the name and the email the account will take."""
        response = super().get(request, *args, **kwargs)
        body = json.loads(response.content)
        body["data"]["profile"] = {
            "display_name": google_name(self.sociallogin.account.extra_data),
            "email": next((item.email for item in self.sociallogin.email_addresses), ""),
        }
        response.content = json.dumps(body)
        return response
