import { Banner, Button, Illustration, Link, PageLoading, toast } from '@mikairo/ui';
import { RotateCw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, Navigate, useSearchParams } from 'react-router';
import { AuthPage } from '@/features/auth/auth-page';
import { useConfirmEmailChange } from '@/features/profile/use-profile';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';

/**
 * The link sent to a new email (flow 04): it confirms the change for the signed-in account and
 * goes to the profile. A used or expired link, or one of another account, says so.
 */
export function ConfirmEmailPage() {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const [params] = useSearchParams();
  const key = params.get('key') ?? '';
  const confirm = useConfirmEmailChange();
  const started = useRef(false);
  const { mutate } = confirm;

  useEffect(() => {
    if (!key || started.current) return;
    started.current = true;
    mutate(key);
  }, [key, mutate]);
  const changed = confirm.data?.email;
  useEffect(() => {
    if (changed) toast(t('email.changed', { email: changed }));
  }, [changed, t]);

  if (confirm.isSuccess) return <Navigate to="/settings/profile" replace />;
  if (key && !confirm.isError) return <PageLoading label={t('email.confirming')} mainId="main" />;

  // The link itself is the problem, or only the request was: then it can be sent again.
  const { error } = confirm;
  const dead = !key || (isApiError(error) && (error.status === 410 || error.status === 400));
  return (
    <AuthPage
      title={t('email.confirmTitle')}
      subtitle={t('email.confirmSubtitle')}
      banner={
        <Banner
          tone="error"
          title={dead ? t('auth:ui.bannerTitles.linkInvalid') : t('email.failedTitle')}
          dismissLabel={t('auth:ui.dismiss')}
          action={
            dead ? (
              <Link asChild variant="standalone">
                <RouterLink to="/settings/profile">{t('email.backToProfile')}</RouterLink>
              </Link>
            ) : (
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => mutate(key)}>
                {t('privacy.tryAgain')}
              </Button>
            )
          }
        >
          {dead ? t('email.linkInvalid') : describeError(error)}
        </Banner>
      }
    >
      <Illustration name="verify-email" />
    </AuthPage>
  );
}
