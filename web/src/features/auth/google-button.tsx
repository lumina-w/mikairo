import { GoogleMark } from '@/shared/ui/atoms/google-mark';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';
import { startGoogleSignIn } from '@/features/auth/use-auth';

export function GoogleButton({ next }: { next?: string }) {
  const { t } = useTranslation('auth');
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="secondary"
      size={48}
      fullWidth
      loading={busy}
      icon={<GoogleMark />}
      onClick={() => {
        setBusy(true);
        void startGoogleSignIn(next).catch(() => setBusy(false));
      }}
    >
      {t('login.google')}
    </Button>
  );
}
