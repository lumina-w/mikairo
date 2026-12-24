import { BottomSheet, FeatureList, Stack, Text } from '@mikairo/ui';
import { BellRing, Database, Share, SquarePlus, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';

/**
 * The install steps on iOS, where Safari has no install prompt (flow 20, decision 1): Share, Add
 * to Home Screen and Add, then the limits of the installed app on iOS (`web/docs/pwa.md`).
 */
export function IosInstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation('common');
  const appName = env.appName;
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('pwa.ios.title', { appName })}
      description={t('pwa.ios.description')}
      closeLabel={t('pwa.ios.close')}
    >
      <Stack gap={6}>
        <FeatureList
          ordered
          density="compact"
          aria-label={t('pwa.ios.stepsLabel')}
          items={[
            {
              icon: Share,
              title: t('pwa.ios.steps.share.title'),
              description: t('pwa.ios.steps.share.description'),
            },
            {
              icon: SquarePlus,
              title: t('pwa.ios.steps.add.title'),
              description: t('pwa.ios.steps.add.description'),
            },
            {
              icon: Smartphone,
              title: t('pwa.ios.steps.confirm.title'),
              description: t('pwa.ios.steps.confirm.description', { appName }),
            },
          ]}
        />
        <Stack gap={3}>
          <Text as="h3" variant="label">
            {t('pwa.ios.limitsTitle')}
          </Text>
          <FeatureList
            density="compact"
            items={[
              {
                icon: BellRing,
                tone: 'info',
                title: t('pwa.ios.limits.notifications.title'),
                description: t('pwa.ios.limits.notifications.description'),
              },
              {
                icon: Database,
                tone: 'info',
                title: t('pwa.ios.limits.storage.title'),
                description: t('pwa.ios.limits.storage.description'),
              },
            ]}
          />
        </Stack>
      </Stack>
    </BottomSheet>
  );
}
