import { Button, ErrorTemplate } from '@mikairo/ui';
import { CalendarCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { env } from '@/app/env/env';

/** A route the app does not know, or an object that no longer exists (artboard 16c). */
export function NotFoundPage() {
  const { t } = useTranslation('errors');
  const navigate = useNavigate();
  return (
    <ErrorTemplate
      code={t('notFound.code')}
      title={t('notFound.title')}
      body={t('notFound.body')}
      productName={env.appName}
      documentTitle={`${t('notFound.title')} · ${env.appName}`}
      mainId="main"
      actions={
        <Button icon={CalendarCheck} fullWidth onClick={() => void navigate('/today')}>
          {t('notFound.cta')}
        </Button>
      }
    />
  );
}
