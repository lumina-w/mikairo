import { Banner, Button } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useCurrentReview } from '@/features/vision/use-review';
import { useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate } from '@/shared/lib/dates';

/** The way into the quarterly review while it is open and something is left to decide (flow 25). */
export function ReviewBanner({ online }: { online: boolean }) {
  const { t, i18n } = useTranslation('vision');
  const navigate = useNavigate();
  const { periodName } = useVisionText();
  const review = useCurrentReview(online);
  const [hidden, setHidden] = useState(false);
  if (!review || hidden || review.decided >= review.total) return null;
  return (
    <Banner
      tone="info"
      title={t('review.banner.title', {
        period: periodName({ span: 'quarter', number: review.quarter }),
      })}
      dismissLabel={t('dismiss')}
      onDismiss={() => setHidden(true)}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ArrowRight}
          onClick={() => void navigate(`/vision/review/${review.year}/${review.quarter}`)}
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
