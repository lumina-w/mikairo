import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { Button } from '@/shared/ui/atoms/button';
import { ErrorPage } from '@/shared/ui/templates/error-page';

export function NotFoundPage() {
  const { t } = useTranslation('errors');
  const navigate = useNavigate();
  return (
    <ErrorPage
      code={t('notFound.code')}
      title={t('notFound.title')}
      body={t('notFound.body')}
      actions={
        <Button size={48} fullWidth onClick={() => navigate('/today')}>
          {t('notFound.cta')}
        </Button>
      }
    />
  );
}
