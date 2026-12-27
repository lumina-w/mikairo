import { zodResolver } from '@hookform/resolvers/zod';
import { Banner, Button, FormField, LabeledDivider, Link, Stack, Text, toast } from '@mikairo/ui';
import { LogIn, RefreshCw, Send } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { safeNext } from '@/shared/lib/safe-next';
import { AuthPage } from '@/features/auth/auth-page';
import {
  busy,
  EMAIL_MAX_LENGTH,
  fieldProps,
  PASSWORD_MAX_LENGTH,
  useFieldCopy,
} from '@/features/auth/field-copy';
import { GoogleButton } from '@/features/auth/google-button';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { PendingDeletionDialog } from '@/features/auth/pending-deletion-dialog';
import { loginSchema, type LoginValues } from '@/features/auth/schemas';
import { startGoogleSignIn, useLogin, useResendVerification } from '@/features/auth/use-auth';
import { isPendingDeletion } from '@/features/auth/use-restore';

type Problem = 'invalid' | 'unverified' | 'generic' | 'rateLimited' | 'restoreExpired' | 'google';

/**
 * Sign in (flow 01, journey B): email and password, Google, the unverified account path and an
 * account pending deletion, which can cancel it (flow 05).
 */
export function LoginPage() {
  const { t } = useTranslation('auth');
  const copy = useFieldCopy();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const login = useLogin();
  const resend = useResendVerification();
  // The Google return screen sends an error or a cancel back here (flow 01, journey C).
  const [problem, setProblem] = useState<Problem | null>(() =>
    (location.state as { googleFailed?: boolean } | null)?.googleFailed ? 'google' : null,
  );
  // The API's words for a failure the login has no message of its own for.
  const [failure, setFailure] = useState<string>();
  const [purgeAfter, setPurgeAfter] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setProblem(null);
    setFailure(undefined);
    try {
      const result = await login.mutateAsync(values);
      if (result.authenticated) void navigate(next, { replace: true });
      else if (result.pendingFlow === 'verify_email') setProblem('unverified');
      else setProblem('generic');
    } catch (error) {
      if (isPendingDeletion(error) && isApiError(error) && error.purgeAfter) {
        setPurgeAfter(error.purgeAfter);
      } else if (!isApiError(error)) {
        setFailure(describeError(error));
        setProblem('generic');
      } else if (error.code === 'email_password_mismatch') {
        setProblem('invalid');
      } else if (error.code === 'too_many_login_attempts' || error.code === 'rate_limited') {
        setProblem('rateLimited');
      } else {
        setFailure(describeError(error));
        setProblem('generic');
      }
    }
  });

  const retry = () => void onSubmit();
  const forgotLink = (
    <Link asChild variant="standalone">
      <RouterLink to="/forgot-password">{t('login.forgot')}</RouterLink>
    </Link>
  );
  const banners: Record<Problem, { tone: 'error' | 'warning'; action: ReactNode }> = {
    invalid: { tone: 'error', action: forgotLink },
    rateLimited: { tone: 'error', action: forgotLink },
    generic: {
      tone: 'error',
      action: (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={retry}>
          {t('ui.tryAgain')}
        </Button>
      ),
    },
    restoreExpired: {
      tone: 'warning',
      action: (
        <Button variant="secondary" size="sm" icon={LogIn} onClick={retry}>
          {t('ui.signInAgain')}
        </Button>
      ),
    },
    google: {
      tone: 'error',
      action: (
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          onClick={() => void startGoogleSignIn(next)}
        >
          {t('ui.tryAgain')}
        </Button>
      ),
    },
    unverified: {
      tone: 'warning',
      action: (
        <Button
          variant="secondary"
          size="sm"
          icon={Send}
          {...busy(resend.isPending, t('ui.sending'))}
          onClick={() => void resend.mutateAsync().then(() => toast(t('verify.resent')))}
        >
          {t('errors.resendLink')}
        </Button>
      ),
    },
  };
  const bodies: Record<Problem, string> = {
    invalid: t('errors.invalidCredentials'),
    rateLimited: t('errors.tooManyLoginAttempts'),
    generic: failure ?? t('errors.generic'),
    restoreExpired: t('restore.expired'),
    google: t('google.failed'),
    unverified: t('errors.unverified', { email: form.getValues('email') }),
  };

  return (
    <AuthPage
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      banner={
        problem ? (
          <Banner
            key={problem}
            tone={banners[problem].tone}
            title={t(`ui.bannerTitles.${problem}`)}
            dismissLabel={t('ui.dismiss')}
            action={banners[problem].action}
            onDismiss={() => setProblem(null)}
          >
            {bodies[problem]}
          </Banner>
        ) : undefined
      }
      footer={
        <>
          <Text as="p" variant="bodySm" tone="muted">
            {t('login.noAccount')}{' '}
            <Link asChild>
              <RouterLink to="/register">{t('login.createAccount')}</RouterLink>
            </Link>
          </Text>
          {/* A message takes the room of what is not needed to fix it, so the page never scrolls. */}
          {problem ? null : <LanguageSwitch />}
        </>
      }
    >
      <Stack
        as="form"
        gap={4}
        noValidate
        aria-label={t('login.submit')}
        onSubmit={(event) => void onSubmit(event)}
      >
        <GoogleButton next={next} />
        <LabeledDivider label={t('ui.or')} />
        <FormField
          type="email"
          label={t('login.email')}
          placeholder={t('ui.emailPlaceholder')}
          autoComplete="email"
          required
          maxLength={EMAIL_MAX_LENGTH}
          errorMessages={copy.emailMessages}
          error={copy.message(errors.email?.message)}
          {...fieldProps(form.register('email'))}
        />
        <FormField
          type="password"
          label={t('login.password')}
          revealLabel={t('login.showPassword')}
          placeholder={t('login.passwordPlaceholder')}
          autoComplete="current-password"
          required
          maxLength={PASSWORD_MAX_LENGTH}
          errorMessages={copy.passwordMessages}
          error={copy.message(errors.password?.message)}
          {...fieldProps(form.register('password'))}
        />
        {problem ? null : forgotLink}
        <Button type="submit" icon={LogIn} fullWidth {...busy(login.isPending, t('ui.signingIn'))}>
          {t('login.submit')}
        </Button>
      </Stack>
      <PendingDeletionDialog
        purgeAfter={purgeAfter}
        onRestored={() => void navigate(next, { replace: true })}
        onExpired={() => {
          setPurgeAfter(null);
          setProblem('restoreExpired');
        }}
        onFailed={() => {
          setPurgeAfter(null);
          setProblem('generic');
        }}
        onExit={() => {
          setPurgeAfter(null);
          toast(t('restore.kept'), { tone: 'info' });
        }}
      />
    </AuthPage>
  );
}
