import logging
from datetime import date

from celery import shared_task
from django.contrib.auth import get_user_model

logger = logging.getLogger(__name__)


@shared_task(autoretry_for=(Exception,), retry_backoff=True, max_retries=5)
def generate_report(user_id: str, horizon: str, period_start: str) -> bool:
    """R11: build or rebuild one report (background-jobs.md)."""
    from reports.services.reports import generate

    user = get_user_model().objects.filter(id=user_id, is_active=True).first()
    if user is None:
        return False
    generate(user, horizon, date.fromisoformat(period_start))
    logger.info("report_generated", extra={"horizon": horizon, "period_start": period_start})
    return True
