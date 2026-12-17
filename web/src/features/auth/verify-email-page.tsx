import { Stack } from '@/shared/ui/atoms/stack';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/shared/ui/atoms/button';
import { VerifyEmailArt } from '@/shared/ui/molecules/app-illustrations';
import { Banner } from '@/shared/ui/molecules/banner';
import { toast } from '@/shared/ui/organisms/toast-store';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { useResendVerification, useVerifyEmail } from '@/features/auth/use-auth';

const COOLDOWN_SECONDS = 60;

/** "Check your email" with a 60 s resend cooldown (3e); with `?key=` it verifies the address. */
export function VerifyEmailPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const key = params.get('key');
  const email = (location.state as { email?: string } | null)?.email ?? '';
  const verify = useVerifyEmail();
  const resend = useResendVerification();
  const [cooldownUntil, setCooldownUntil] = useState(() => Date.now() + COOLDOWN_SECONDS * 1000);
  const [now, setNow] = useState(() => Date.now());
  const started = useRef(false);

  useEffect(() => {
    if (!key || started.current) return;
    started.current = true;
    verify.mutate(key);
  }, [key, verify]);

  useEffect(() => {
    if (now >= cooldownUntil) return;
    const id = window.setTimeout(() => setNow(Date.now()), 1000);
    return () => window.clearTimeout(id);
  }, [now, cooldownUntil]);

  const remaining = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  if (key) {
    const ok = verify.isSuccess;
    return (
      <AuthTemplate
        title={t('verify.title')}
        subtitle={verify.isPending ? t('verify.verifying') : undefined}
      >
        <VerifyEmailArt />
        {ok ? <Banner variant="success">{t('verify.verified')}</Banner> : null}
        {verify.isError ? <Banner variant="error">{t('errors.verifyInvalid')}</Banner> : null}
        {ok ? (
          <Button
            size={48}
            fullWidth
            onClick={() =>
              void navigate(verify.data.authenticated ? '/welcome/preferences' : '/login')
            }
          >
            {t('verify.continue')}
          </Button>
        ) : null}
      </AuthTemplate>
    );
  }

  return (
    <AuthTemplate title={t('verify.title')} subtitle={t('verify.subtitle', { email })}>
      <VerifyEmailArt />
      <Stack gap="3">
        <Button size={48} fullWidth onClick={() => void navigate('/login')}>
          {t('verify.done')}
        </Button>
        <Button
          variant="secondary"
          size={48}
          fullWidth
          disabled={remaining > 0}
          loading={resend.isPending}
          onClick={() =>
            void resend.mutateAsync().then(() => {
              toast.success(t('verify.resent'));
              setCooldownUntil(Date.now() + COOLDOWN_SECONDS * 1000);
              setNow(Date.now());
            })
          }
        >
          {remaining > 0
            ? t('verify.resendIn', { time: `0:${String(remaining).padStart(2, '0')}` })
            : t('verify.resend')}
        </Button>
        <Button
          variant="ghost"
          size={44}
          onClick={() => void navigate('/register', { state: { email } })}
        >
          {t('verify.changeEmail')}
        </Button>
      </Stack>
    </AuthTemplate>
  );
}
