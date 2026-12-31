import { Banner, Button } from '@mikairo/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { VisionBalance } from '@/features/vision/use-balance';
import { formatLocalDate } from '@/shared/lib/dates';

/** The way into the balance of a year while it can be written (flow 28, step 8). */
export function BalanceBanner({
  balance,
  onDismiss,
}: {
  balance: VisionBalance;
  onDismiss: () => void;
}) {
  const { t, i18n } = useTranslation('vision');
  const navigate = useNavigate();
  return (
    <Banner
      tone="info"
      title={t('balance.banner.title', { year: balance.year })}
      dismissLabel={t('dismiss')}
      onDismiss={onDismiss}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ArrowRight}
          onClick={() => void navigate(`/vision/${balance.year}/balance`)}
        >
          {t('balance.open')}
        </Button>
      }
    >
      {t('balance.banner.body', {
        date: formatLocalDate(balance.closes_on, i18n.language, { day: 'numeric', month: 'long' }),
      })}
    </Banner>
  );
}
