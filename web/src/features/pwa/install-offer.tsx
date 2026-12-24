import { Banner, Button } from '@mikairo/ui';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { IosInstallSheet } from '@/features/pwa/ios-install-sheet';
import { useInstallOffer } from '@/features/pwa/use-install-offer';

/**
 * The one-time install offer of Today (flow 20, decision 1): Install opens the browser's prompt or,
 * on iOS, the steps sheet; Not now hides it for 30 days. Settings › App always keeps the option.
 */
export function InstallOffer() {
  const { t } = useTranslation('common');
  const offer = useInstallOffer();
  return (
    <>
      {offer.show ? (
        <Banner
          tone="info"
          title={t('pwa.install.title', { appName: env.appName })}
          action={
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Download}
                onClick={() => void offer.install()}
              >
                {t('pwa.install.action')}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => void offer.notNow()}>
                {t('pwa.install.later')}
              </Button>
            </>
          }
        >
          {t('pwa.install.body')}
        </Banner>
      ) : null}
      <IosInstallSheet open={offer.iosSheetOpen} onClose={() => void offer.closeIosSheet()} />
    </>
  );
}
