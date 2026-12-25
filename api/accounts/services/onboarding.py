"""Onboarding rules (flow 03): minimum age (R31), the answers and completion."""

from datetime import date
from typing import Any

from django.db import transaction
from django.utils.translation import gettext_lazy as _

from accounts.models import OnboardingAnswers
from core.errors import ApiError, ErrorCode, field_error
from core.time import local_today

MINIMUM_AGE = 18
EARLIEST_BIRTH_DATE = date(1900, 1, 1)


def age_on(birth_date: date, today: date) -> int:
    before_birthday = (today.month, today.day) < (birth_date.month, birth_date.day)
    return today.year - birth_date.year - int(before_birthday)


def validate_birth_date(user: Any, birth_date: date) -> None:
    """R31: refuse a date that gives an age under 18 on today's date in the user's timezone."""
    today = local_today(user)
    if birth_date > today or birth_date < EARLIEST_BIRTH_DATE:
        raise field_error("birth_date", "invalid", _("Enter a valid birth date."))
    if age_on(birth_date, today) < MINIMUM_AGE:
        raise ApiError(
            422,
            ErrorCode.AGE_BELOW_MINIMUM,
            _("You must be 18 or older to use the app."),
        )


def get_answers(user: Any) -> OnboardingAnswers:
    """The stored answers, or an unsaved empty row before the first answer."""
    answers = OnboardingAnswers.objects.filter(user=user).first()
    return answers or OnboardingAnswers(user=user)


@transaction.atomic
def update_answers(user: Any, data: dict[str, Any]) -> OnboardingAnswers:
    answers, _created = OnboardingAnswers.objects.select_for_update().get_or_create(user=user)
    for name, value in data.items():
        setattr(answers, name, value)
    answers.save()
    return answers


def missing_for_completion(user: Any) -> list[str]:
    from habits.models import Habit

    missing = []
    if user.birth_date is None:
        missing.append("birth_date")
    if not user.has_usable_password():
        missing.append("password")
    if not get_answers(user).is_complete():
        missing.append("answers")
    if not Habit.objects.live().filter(user=user).exists():
        missing.append("habit")
    return missing


def ensure_can_complete(user: Any) -> None:
    missing = missing_for_completion(user)
    if missing:
        raise ApiError(
            422,
            ErrorCode.ONBOARDING_INCOMPLETE,
            _("Finish every onboarding step first."),
            extra={"missing": missing},
        )


def export_onboarding_answers(user: Any) -> list[dict[str, Any]]:
    answers = OnboardingAnswers.objects.filter(user=user).first()
    if answers is None:
        return []
    row: dict[str, Any] = {name: getattr(answers, name) for name in answers.ANSWER_FIELDS}
    row["focus_area_keys"] = ",".join(answers.focus_area_keys or [])
    row["updated_at"] = answers.updated_at
    return [row]
