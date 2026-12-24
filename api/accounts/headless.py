"""First Google sign-in of a new account (allauth `provider_signup` flow).

Kept apart from `accounts.forms`: allauth imports that module as the base of
its own signup forms, so importing allauth's headless inputs there is circular.
"""

from typing import Any

from allauth.headless.socialaccount.inputs import SignupInput
from allauth.headless.socialaccount.views import ProviderSignupView as BaseProviderSignupView


class ProviderSignupInput(SignupInput):
    """The email is the one Google verified.

    The PWA posts only the profile and the consents, so the email comes from the
    pending social login and any value in the body is ignored: the account
    always gets the address Google vouched for.
    """

    data: Any  # untyped on the allauth base form

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        email = self.initial.get("email")
        if email and self.is_bound:
            data = dict(self.data.items())
            data["email"] = email
            self.data = data


class ProviderSignupView(BaseProviderSignupView):
    input_class = ProviderSignupInput
