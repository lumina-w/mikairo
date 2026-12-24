import { Button, EmptyState, PageTemplate, Stack } from '@mikairo/ui';
import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';

/**
 * Stands in for the habit screens while the habit rules redesign (ADR 0020,
 * flows 06 to 10) waits for its new components. The API already serves the
 * new contract; the screens come back built on it.
 */
export function RedesignPage() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <PageTemplate
      title={t('redesign.title')}
      documentTitle={t('pageTitle', { page: t('redesign.title') })}
      focusTitle={shouldFocusHeading()}
    >
      <Stack gap={4}>
        <CalendarConnectResult returnTo={pathname === '/habits/new' ? 'habit_form' : 'today'} />
        <EmptyState
          illustration="empty-dashboard"
          title={t('redesign.title')}
          action={
            <Button
              type="button"
              variant="primary"
              icon={CalendarDays}
              onClick={() => void navigate('/week')}
            >
              {t('redesign.cta')}
            </Button>
          }
        >
          {t('redesign.body')}
        </EmptyState>
      </Stack>
    </PageTemplate>
  );
}
