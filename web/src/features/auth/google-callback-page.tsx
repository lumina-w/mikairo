import { AppLink } from '@/shared/ui/molecules/app-link';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { env } from '@/app/env/env';
import { isApiError } from '@/shared/api/problem';
import { safeNext } from '@/shared/lib/safe-next';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { TextField } from '@/shared/ui/molecules/text-field';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { ConsentFields } from '@/features/auth/consent-fields';
import { PendingDeletionDialog } from '@/features/auth/pending-deletion-dialog';
import {
  consentParams,
  providerSignupSchema,
  type ProviderSignupValues,
} from '@/features/auth/schemas';
import { useAuthSession, useProviderSignup } from '@/features/auth/use-auth';
import { usePendingRestore } from '@/features/auth/use-restore';

/** Google matched an account pending deletion: offer to cancel it (owner decision, 10-11-2026). */
function GooglePendingDeletion({ next }: { next: string }) {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const pending = usePendingRestore(true);
  const [closed, setClosed] = useState(false);
  const [expired, setExpired] = useState(false);

  if (pending.isPending) return <PageSkeleton />;
  const purgeAfter = pending.data?.purge_after ?? null;
  return (
    <AuthTemplate title={t('login.title')}>
      {expired || pending.isError ? (
        <Banner variant="warning">{t('restore.expired')}</Banner>
      ) : null}
      {closed ? <Banner variant="info">{t('restore.kept')}</Banner> : null}
      <AppLink to="/login" variant="center">
        {t('google.backToLogin')}
      </AppLink>
      <PendingDeletionDialog
        purgeAfter={closed || expired ? null : purgeAfter}
        onRestored={() => void navigate(next, { replace: true })}
        onExpired={() => setExpired(true)}
        onExit={() => setClosed(true)}
      />
    </AuthTemplate>
  );
}

/**
 * Google returns here. A known account goes on to `next`; a new one is in the
 * `provider_signup` flow and completes its name and the same consents as the
 * email signup before it exists (composed from the register form pieces).
 */
export function GoogleCallbackPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const providerError = params.has('error');
  const pendingDeletion = params.get('error') === 'account_pending_deletion';
  const session = useAuthSession();
  const signup = useProviderSignup();
  const [failed, setFailed] = useState(false);
  const form = useForm<ProviderSignupValues>({
    resolver: zodResolver(providerSignupSchema),
    mode: 'onTouched',
    defaultValues: { display_name: '' },
  });
  const { errors } = form.formState;
  const consentsGiven = useWatch({
    control: form.control,
    name: ['terms', 'sensitive_data_consent'],
  }).every(Boolean);
  const authenticated = session.data?.authenticated === true;

  useEffect(() => {
    if (authenticated && !providerError) void navigate(next, { replace: true });
  }, [authenticated, providerError, navigate, next]);

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      const result = await signup.mutateAsync(values);
      if (result.authenticated) void navigate('/welcome/preferences', { replace: true });
      else if (result.pendingFlow === 'verify_email')
        void navigate('/verify-email', { replace: true });
      else setFailed(true);
    } catch (error) {
      if (isApiError(error)) {
        for (const [field, list] of Object.entries(error.fieldErrors)) {
          if (field === 'display_name') form.setError(field, { message: list[0]?.message });
          const consent = consentParams[field];
          if (consent) form.setError(consent, { message: list[0]?.message });
        }
      }
      setFailed(true);
    }
  });

  if (pendingDeletion) return <GooglePendingDeletion next={next} />;
  if (session.isPending || (authenticated && !providerError)) return <PageSkeleton />;

  if (providerError || session.data?.pendingFlow !== 'provider_signup') {
    return (
      <AuthTemplate title={t('login.title')}>
        <Banner variant="error">{t('google.failed')}</Banner>
        <AppLink to="/login" variant="center">
          {t('google.backToLogin')}
        </AppLink>
      </AuthTemplate>
    );
  }

  return (
    <AuthTemplate
      title={t('google.title')}
      subtitle={t('google.subtitle', { appName: env.appName })}
    >
      {failed && !Object.keys(errors).length ? (
        <Banner variant="error">{t('google.failed')}</Banner>
      ) : null}
      <StackedForm onSubmit={(event) => void onSubmit(event)}>
        <TextField
          label={t('register.name')}
          autoComplete="name"
          error={
            errors.display_name?.message
              ? t(`errors.${errors.display_name.message}`, errors.display_name.message)
              : undefined
          }
          {...form.register('display_name')}
        />
        <ConsentFields
          terms={form.register('terms')}
          sensitive={form.register('sensitive_data_consent')}
          termsError={Boolean(errors.terms)}
          sensitiveError={Boolean(errors.sensitive_data_consent)}
        />
        <Button
          type="submit"
          size={48}
          fullWidth
          disabled={!consentsGiven}
          loading={signup.isPending}
        >
          {t('google.submit')}
        </Button>
      </StackedForm>
    </AuthTemplate>
  );
}
