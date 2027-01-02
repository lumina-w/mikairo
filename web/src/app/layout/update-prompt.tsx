import { UpdateNotice } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useNoticesHeld } from '@/app/layout/timer-lock-store';
import { useToasterPlacement } from '@/app/layout/toaster-placement';
import { useSessionStore } from '@/features/sessions/session-store';

/**
 * Registers the service worker and offers new versions; the user decides when to apply them. While
 * a focus session runs, Update now waits with its reason, so the session is never cut. While a timer
 * locks the app, the offer itself waits.
 */
export function UpdatePrompt() {
  const { t } = useTranslation('common');
  const sessionRunning = useSessionStore((store) => Boolean(store.active));
  const held = useNoticesHeld();
  const placement = useToasterPlacement((state) => state.placement);
  const [dismissed, setDismissed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  if (!needRefresh || dismissed || held) return null;
  return (
    <UpdateNotice
      title={t('update.title')}
      laterLabel={t('update.later')}
      updateLabel={t('update.action')}
      updateDisabledReason={sessionRunning ? t('update.waitingSession') : undefined}
      placement={placement}
      onLater={() => setDismissed(true)}
      onUpdate={() => void updateServiceWorker(true)}
    >
      {t('update.body')}
    </UpdateNotice>
  );
}
