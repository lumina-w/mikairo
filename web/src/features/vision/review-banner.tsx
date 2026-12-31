import { Banner, Button } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { reviewAddress } from '@/features/vision/review-address';
import type { OpenReview } from '@/features/vision/use-review';
import { useVisionText } from '@/features/vision/vision-format';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate } from '@/shared/lib/dates';

/** The way into the quarterly review while it is open and something is left to decide (flow 25). */
export function ReviewBanner({ review, onDismiss }: { review: OpenReview; onDismiss: () => void }) {
  const { t, i18n } = useTranslation('vision');
  const openForm = useOpenForm();
  const { periodName } = useVisionText();
  return (
    <Banner
      tone="info"
      title={t('review.banner.title', {
        period: periodName({ span: 'quarter', number: review.quarter }),
      })}
      dismissLabel={t('dismiss')}
      onDismiss={onDismiss}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ArrowRight}
          onClick={() => openForm(reviewAddress(review.year, review.quarter))}
        >
          {t(review.decided > 0 ? 'review.continue' : 'review.start')}
        </Button>
      }
    >
      {t('review.banner.body', {
        decided: review.decided,
        total: review.total,
        date: formatLocalDate(review.closes_on, i18n.language, { day: 'numeric', month: 'long' }),
      })}
    </Banner>
  );
}
