import { AuthLoading, Banner, Button, Illustration, Link, Stack, toast } from '@mikairo/ui';
import { LogIn, Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Link as RouterLink,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router';
import { env } from '@/app/env/env';
import { AuthPage } from '@/features/auth/auth-page';
import { busy } from '@/features/auth/field-copy';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { useResendVerification, useVerifyEmail } from '@/features/auth/use-auth';

const COOLDOWN_SECONDS = 60;

/**
 * The emailed link (flow 01, step A.4): confirms the key, which signs the user in, and goes on
 * to the onboarding; a used or expired key says so.
 */
function ConfirmKey({ verificationKey }: { verificationKey: string }) {
  const { t } = useTranslation(['auth', 'common']);
  const verify = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    verify.mutate(verificationKey, {
      onSuccess: () => toast(t('verify.verified')),
    });
  }, [verificationKey, verify, t]);

  if (verify.isSuccess)
    return <Navigate to={verify.data.authenticated ? '/welcome/preferences' : '/login'} replace />;
  if (verify.isError)
    return (
      <AuthPage
        title={t('verify.title')}
        subtitle={t('verify.invalidSubtitle')}
        banner={
          <Banner
            tone="error"
            title={t('ui.bannerTitles.linkInvalid')}
            dismissLabel={t('ui.dismiss')}
            action={
              <Link asChild variant="standalone">
                <RouterLink to="/login">{t('recover.backToLogin')}</RouterLink>
              </Link>
            }
          >
            {t('errors.verifyInvalid')}
          </Banner>
        }
        footer={<LanguageSwitch />}
      >
        <Illustration name="verify-email" />
      </AuthPage>
    );
  return <AuthLoading label={t('verify.verifying')} mainId="main" productName={env.appName} />;
}

/** "Check your inbox" (flow 01, step A.3) with a 60 s resend cooldown and "use another email". */
export function VerifyEmailPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const key = params.get('key');
  const email = (location.state as { email?: string } | null)?.email ?? '';
  const resend = useResendVerification();
  const [cooldownUntil, setCooldownUntil] = useState(() => Date.now() + COOLDOWN_SECONDS * 1000);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (now >= cooldownUntil) return;
    const id = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(id);
  }, [now, cooldownUntil]);

  if (key) return <ConfirmKey verificationKey={key} />;

  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const waiting = remaining > 0;

  return (
    <AuthPage
      title={t('verify.title')}
      subtitle={t('verify.subtitle', { email })}
      footer={<LanguageSwitch />}
    >
      <Illustration name="verify-email" />
      <Stack gap={3}>
        <Button icon={LogIn} fullWidth onClick={() => void navigate('/login')}>
          {t('verify.done')}
        </Button>
        <Button
          variant="secondary"
          icon={Send}
          fullWidth
          {...(waiting
            ? ({ disabled: true, disabledReason: t('ui.resendWait') } as const)
            : busy(resend.isPending, t('ui.sending')))}
          onClick={() =>
            void resend.mutateAsync().then(() => {
              toast(t('verify.resent'));
              setCooldownUntil(Date.now() + COOLDOWN_SECONDS * 1000);
              setNow(Date.now());
            })
          }
        >
          {waiting
            ? t('verify.resendIn', { time: `0:${String(remaining).padStart(2, '0')}` })
            : t('verify.resend')}
        </Button>
        <Link asChild variant="standalone">
          <RouterLink to="/register" state={{ email }}>
            {t('verify.changeEmail')}
          </RouterLink>
        </Link>
      </Stack>
    </AuthPage>
  );
}
