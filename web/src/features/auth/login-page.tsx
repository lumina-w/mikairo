import { AppLink } from '@/shared/ui/molecules/app-link';
import { AuthFooter } from '@/shared/ui/molecules/auth-footer';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { isApiError } from '@/shared/api/problem';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { PasswordField, TextField } from '@/shared/ui/molecules/text-field';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { toast } from '@/shared/ui/organisms/toast-store';
import { GoogleButton } from '@/features/auth/google-button';
import { OrDivider } from '@/shared/ui/molecules/or-divider';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { PendingDeletionDialog } from '@/features/auth/pending-deletion-dialog';
import { loginSchema, type LoginValues } from '@/features/auth/schemas';
import { useLogin, useResendVerification } from '@/features/auth/use-auth';
import { isPendingDeletion } from '@/features/auth/use-restore';
import { safeNext } from '@/shared/lib/safe-next';

/**
 * Sign in (artboards 3a to 3c, 3l): credentials error, the unverified account
 * path and an account pending deletion, which can cancel it (owner decision).
 */
export function LoginPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const login = useLogin();
  const resend = useResendVerification();
  const [problem, setProblem] = useState<
    'invalid' | 'unverified' | 'generic' | 'rateLimited' | 'restoreExpired' | 'deletionKept' | null
  >(null);
  const [purgeAfter, setPurgeAfter] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setProblem(null);
    try {
      const result = await login.mutateAsync(values);
      if (result.authenticated) void navigate(next, { replace: true });
      else if (result.pendingFlow === 'verify_email') setProblem('unverified');
      else setProblem('generic');
    } catch (error) {
      if (isPendingDeletion(error) && isApiError(error) && error.purgeAfter) {
        setPurgeAfter(error.purgeAfter);
        return;
      }
      if (!isApiError(error)) {
        setProblem('generic');
      } else if (error.code === 'email_password_mismatch') {
        setProblem('invalid');
      } else if (error.code === 'too_many_login_attempts' || error.code === 'rate_limited') {
        setProblem('rateLimited');
      } else {
        setProblem('generic');
      }
    }
  });

  return (
    <AuthTemplate
      title={t('login.title')}
      subtitle={t('login.subtitle')}
      footer={
        <AuthFooter extra={<LanguageSwitch />}>
          {t('login.noAccount')}{' '}
          <AppLink to="/register" variant="inline">
            {t('login.createAccount')}
          </AppLink>
        </AuthFooter>
      }
    >
      {problem === 'invalid' ? (
        <Banner variant="error">{t('errors.invalidCredentials')}</Banner>
      ) : null}
      {problem === 'generic' ? <Banner variant="error">{t('errors.generic')}</Banner> : null}
      {problem === 'rateLimited' ? (
        <Banner variant="error">{t('errors.tooManyLoginAttempts')}</Banner>
      ) : null}
      {problem === 'restoreExpired' ? (
        <Banner variant="warning">{t('restore.expired')}</Banner>
      ) : null}
      {problem === 'deletionKept' ? <Banner variant="info">{t('restore.kept')}</Banner> : null}
      {problem === 'unverified' ? (
        <Banner
          variant="warning"
          action={{
            label: t('errors.resendLink'),
            onClick: () => void resend.mutateAsync().then(() => toast.success(t('verify.resent'))),
          }}
        >
          {t('errors.unverified', { email: form.getValues('email') })}
        </Banner>
      ) : null}
      <GoogleButton next={next} />
      <OrDivider label={t('login.divider')} />
      <StackedForm onSubmit={(event) => void onSubmit(event)}>
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message ? t(`errors.${errors.email.message}`) : undefined}
          {...form.register('email')}
        />
        <PasswordField
          label={t('login.password')}
          autoComplete="current-password"
          error={errors.password?.message ? t(`errors.${errors.password.message}`) : undefined}
          {...form.register('password')}
        />
        <AppLink to="/forgot-password" variant="end">
          {t('login.forgot')}
        </AppLink>
        <Button type="submit" size={48} fullWidth loading={login.isPending}>
          {t('login.submit')}
        </Button>
      </StackedForm>
      <PendingDeletionDialog
        purgeAfter={purgeAfter}
        onRestored={() => void navigate(next, { replace: true })}
        onExpired={() => {
          setPurgeAfter(null);
          setProblem('restoreExpired');
        }}
        onExit={() => {
          setPurgeAfter(null);
          setProblem('deletionKept');
        }}
      />
    </AuthTemplate>
  );
}
