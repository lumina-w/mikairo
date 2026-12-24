import { Banner, Button, toast } from '@mikairo/ui';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { describeError } from '@/shared/api/describe-error';

/**
 * While the sensitive data consent is withdrawn (flow 05, decision 4) Today says that nothing new
 * is saved and offers to give the consent again, which needs the network. A failure stays in
 * the Banner, never in a toast.
 */
export function SensitiveConsentBanner() {
  const { t } = useTranslation('settings');
  const { pathname } = useLocation();
  const me = useMe();
  const update = useUpdateMe();
  if (pathname !== '/today' || !me.data || me.data.sensitive_data_consent) return null;
  return (
    <Banner
      tone={update.isError ? 'error' : 'warning'}
      title={update.isError ? t('privacy.consentFailedTitle') : t('privacy.pausedTitle')}
      dismissLabel={t('privacy.dismissAlert')}
      action={
        <Button
          variant="secondary"
          size="sm"
          icon={ShieldCheck}
          {...busy(update.isPending, t('privacy.saving'))}
          onClick={() =>
            update.mutate(
              { sensitive_data_consent: true },
              { onSuccess: () => toast(t('privacy.granted')) },
            )
          }
        >
          {t('privacy.giveAgain')}
        </Button>
      }
    >
      {update.isError ? describeError(update.error) : t('privacy.pausedBody')}
    </Banner>
  );
}
