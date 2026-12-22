import { Button, ErrorTemplate } from '@mikairo/ui';
import { LogIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';

/** The page that replaces the shell once the server ends the session (16b). */
export function SessionExpired({ onSignIn }: { onSignIn: () => void }) {
  const { t } = useTranslation('errors');
  return (
    <ErrorTemplate
      code={t('sessionExpired.code')}
      title={t('sessionExpired.title')}
      body={t('sessionExpired.body')}
      productName={env.appName}
      documentTitle={`${t('sessionExpired.title')} · ${env.appName}`}
      mainId="main"
      actions={
        <Button icon={LogIn} fullWidth onClick={onSignIn}>
          {t('sessionExpired.cta')}
        </Button>
      }
    />
  );
}
