import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useSessionStore } from '@/features/sessions/session-store';
import { UpdateBanner } from '@/shared/ui/organisms/update-banner';

/** Registers the service worker and offers new versions; the user decides when to apply them. */
export function UpdatePrompt() {
  const sessionRunning = useSessionStore((store) => Boolean(store.active));
  const [dismissed, setDismissed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  if (!needRefresh || dismissed) return null;
  return (
    <UpdateBanner
      waitingForSession={sessionRunning}
      onUpdate={() => void updateServiceWorker(true)}
      onDismiss={() => setDismissed(true)}
    />
  );
}
