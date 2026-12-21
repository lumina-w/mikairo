import { ProviderButton } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { startGoogleSignIn } from '@/features/auth/use-auth';

/** "Continue with Google": the form post that starts the OAuth flow (flow 01, journey C). */
export function GoogleButton({ next }: { next?: string }) {
  const { t } = useTranslation('auth');
  const [redirecting, setRedirecting] = useState(false);
  return (
    <ProviderButton
      provider="google"
      fullWidth
      {...busy(redirecting, t('ui.openingGoogle'))}
      onClick={() => {
        setRedirecting(true);
        void startGoogleSignIn(next).catch(() => setRedirecting(false));
      }}
    >
      {t('login.google')}
    </ProviderButton>
  );
}
