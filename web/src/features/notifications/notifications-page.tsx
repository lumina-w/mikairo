import { Banner, Stack } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { MainPage } from '@/app/layout/main-page';
import { NoticesSection } from '@/features/notifications/notices-section';
import { useOnline } from '@/shared/hooks/use-online';

/** Notifications (flow 18, decision 7): the bell's page, every notice newest first, readable offline. */
export function NotificationsPage() {
  const { t } = useTranslation('settings');
  const online = useOnline();
  return (
    <MainPage title={t('notices.page.title')} description={t('notices.page.description')}>
      <Stack gap={4}>
        {online ? null : (
          <Banner tone="info" title={t('notices.page.offlineTitle')} action={null}>
            {t('notices.page.offline')}
          </Banner>
        )}
        <NoticesSection />
      </Stack>
    </MainPage>
  );
}
