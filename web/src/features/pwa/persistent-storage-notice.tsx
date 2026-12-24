import { Banner } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { usePersistentStorageDenied } from '@/shared/offline/persistent-storage';

/**
 * The warning of Settings › Sync when the browser denied persistent storage (flow 20, decision 3).
 * It stays while the denial lasts, so it has no close button; nothing renders otherwise.
 */
export function PersistentStorageNotice() {
  const { t } = useTranslation('common');
  const denied = usePersistentStorageDenied();
  if (!denied) return null;
  return (
    <Banner tone="warning" title={t('pwa.storage.title')} action={null}>
      {t('pwa.storage.body')}
    </Banner>
  );
}
