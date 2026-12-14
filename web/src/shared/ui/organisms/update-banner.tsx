import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';

export interface UpdateBannerProps {
  /** A focus session is running: the update waits until it ends (PWA doc: never applied mid-session). */
  waitingForSession?: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

/**
 * New app version notice (service worker update, `registerType: prompt`).
 * Built from the Banner pattern and Button atoms; not modal, so it never
 * interrupts logging.
 */
export function UpdateBanner({
  waitingForSession = false,
  onUpdate,
  onDismiss,
}: UpdateBannerProps) {
  const { t } = useTranslation('common');
  return (
    <section
      aria-labelledby="update-banner-title"
      className="fixed inset-x-3 bottom-24 z-40 flex animate-toast-in flex-col gap-3 rounded-card border border-border bg-elevated p-4 shadow-float md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 flex-none items-center justify-center rounded-control bg-info-soft text-info-text">
          <RefreshCw size={20} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="update-banner-title" className="text-md font-semibold text-ink">
            {t('update.title')}
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            {waitingForSession ? t('update.waitingSession') : t('update.body')}
          </p>
        </div>
      </div>
      <div className="flex gap-2 [&>*]:flex-1">
        <Button variant="secondary" size={40} onClick={onDismiss}>
          {t('update.later')}
        </Button>
        <Button size={40} disabled={waitingForSession} onClick={onUpdate}>
          {t('update.action')}
        </Button>
      </div>
    </section>
  );
}
