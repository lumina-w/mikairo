import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/shared/ui/atoms/button';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { Page } from '@/shared/ui/templates/page';

/**
 * Stands in for the habit screens while the habit rules redesign (ADR 0020,
 * flows 06 to 10) waits for its new components. The API already serves the
 * new contract; the screens come back built on it.
 */
export function RedesignPage() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  return (
    <Page title={t('redesign.title')}>
      <EmptyState
        title={t('redesign.title')}
        body={t('redesign.body')}
        action={<Button onClick={() => void navigate('/week')}>{t('redesign.cta')}</Button>}
      />
    </Page>
  );
}
