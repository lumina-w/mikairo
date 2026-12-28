import { zodResolver } from '@hookform/resolvers/zod';
import {
  Banner,
  Button,
  FormField,
  InterstitialTemplate,
  Link,
  PageLoading,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { LogIn, RefreshCw, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router';
import { env } from '@/app/env/env';
import { isApiError } from '@/shared/api/problem';
import { safeNext } from '@/shared/lib/safe-next';
import { AuthPage } from '@/features/auth/auth-page';
import { ConsentFields } from '@/features/auth/consent-fields';
import { busy, fieldProps, NAME_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { PendingDeletionDialog } from '@/features/auth/pending-deletion-dialog';
import {
  consentParams,
  providerSignupSchema,
  type ProviderSignupValues,
} from '@/features/auth/schemas';
import { useAuthSession, useProviderProfile, useProviderSignup } from '@/features/auth/use-auth';
import { usePendingRestore } from '@/features/auth/use-restore';

function Loading() {
  const { t } = useTranslation(['auth', 'common']);
  return <PageLoading label={t('ui.signingIn')} mainId="main" />;
}

/** Google matched an account pending deletion: the same offer as the email sign in (flow 05). */
function GooglePendingDeletion({ next }: { next: string }) {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const pending = usePendingRestore(true);
  const [state, setState] = useState<'open' | 'expired' | 'failed'>('open');

  if (pending.isPending) return <Loading />;
  const purgeAfter = pending.data?.purge_after ?? null;
  const ended = pending.isError || state !== 'open';
  return (
    <AuthPage
      title={t('login.title')}
      subtitle={t('restore.endedSubtitle')}
      banner={
        ended ? (
          <Banner
            tone={state === 'failed' ? 'error' : 'warning'}
            title={t(
              state === 'failed' ? 'ui.bannerTitles.generic' : 'ui.bannerTitles.restoreExpired',
            )}
            dismissLabel={t('ui.dismiss')}
            action={
              <Link asChild variant="standalone">
                <RouterLink to="/login">{t('google.backToLogin')}</RouterLink>
              </Link>
            }
          >
            {t(state === 'failed' ? 'errors.generic' : 'restore.expired')}
          </Banner>
        ) : undefined
      }
      footer={<LanguageSwitch />}
    >
      <PendingDeletionDialog
        purgeAfter={ended ? null : purgeAfter}
        onRestored={() => void navigate(next, { replace: true })}
        onExpired={() => setState('expired')}
        onFailed={() => setState('failed')}
        onExit={() => {
          toast(t('restore.kept'), { tone: 'info' });
          void navigate('/login', { replace: true });
        }}
      />
    </AuthPage>
  );
}

/** Google's birth date is under 18 (R31): no account was created, so there is only a way back. */
function GoogleUnderage() {
  const { t } = useTranslation(['auth', 'onboarding', 'common']);
  const navigate = useNavigate();
  const title = t('onboarding:underage.title', { appName: env.appName });
  return (
    <InterstitialTemplate
      mainId="main"
      productName={env.appName}
      tagline={t('common:app.tagline')}
      documentTitle={t('common:pageTitle', { page: title })}
      title={title}
      subtitle={t('google.underage')}
      actions={
        <Button icon={LogIn} fullWidth onClick={() => void navigate('/login', { replace: true })}>
          {t('google.backToLogin')}
        </Button>
      }
    />
  );
}

interface GoogleSignupFormProps {
  onUnderage: () => void;
  /** What Google sent; null when it could not be read, and the person types the name. */
  profile: { display_name: string; email: string } | null;
}

/** The last step of a new Google account: its data as text, the missing name and the consents. */
function GoogleSignupForm({ onUnderage, profile }: GoogleSignupFormProps) {
  const { t } = useTranslation('auth');
  const copy = useFieldCopy();
  const navigate = useNavigate();
  const signup = useProviderSignup();
  const [failed, setFailed] = useState(false);
  const form = useForm<ProviderSignupValues>({
    resolver: zodResolver(providerSignupSchema),
    mode: 'onTouched',
    defaultValues: { display_name: profile?.display_name ?? '' },
  });
  const { errors } = form.formState;
  const [terms, sensitive] = useWatch({
    control: form.control,
    name: ['terms', 'sensitive_data_consent'],
  });
  const consented = [terms, sensitive].every(Boolean);

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      const result = await signup.mutateAsync(values);
      if (result.authenticated) void navigate('/welcome', { replace: true });
      else if (result.pendingFlow === 'verify_email')
        void navigate('/verify-email', { replace: true });
      else setFailed(true);
    } catch (error) {
      if (isApiError(error) && error.code === 'age_below_minimum') {
        onUnderage();
        return;
      }
      let mapped = false;
      if (isApiError(error)) {
        for (const [field, list] of Object.entries(error.fieldErrors)) {
          const target = field === 'display_name' ? field : consentParams[field];
          if (target) {
            form.setError(target, { message: list[0]?.message });
            mapped = true;
          }
        }
      }
      if (!mapped) setFailed(true);
    }
  });

  return (
    <AuthPage
      title={t('google.title')}
      // Without a name to show, the email takes the subtitle: the form then fits 360x640.
      subtitle={
        profile && !profile.display_name
          ? t('google.subtitleEmail', { email: profile.email })
          : t('google.subtitle', { appName: env.appName })
      }
      banner={
        failed ? (
          <Banner
            tone="error"
            title={t('ui.bannerTitles.generic')}
            dismissLabel={t('ui.dismiss')}
            action={
              <Button
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void onSubmit()}
              >
                {t('ui.tryAgain')}
              </Button>
            }
            onDismiss={() => setFailed(false)}
          >
            {t('google.failed')}
          </Banner>
        ) : undefined
      }
      footer={<LanguageSwitch />}
    >
      <Stack
        as="form"
        gap={3}
        noValidate
        aria-label={t('google.title')}
        onSubmit={(event) => {
          event.preventDefault();
          // Enter submits the form too, so it waits for the consents as the button does.
          if (consented && !signup.isPending) void onSubmit();
        }}
      >
        {profile?.display_name ? (
          <Stack gap={1}>
            <Text variant="title">{profile.display_name}</Text>
            <Text tone="muted">{profile.email}</Text>
          </Stack>
        ) : (
          <FormField
            label={t('register.name')}
            helper={t('register.nameHelper')}
            placeholder={t('register.namePlaceholder')}
            autoComplete="name"
            required
            maxLength={NAME_MAX_LENGTH}
            counterLabel={copy.counterLabel}
            errorMessages={{ valueMissing: t('errors.nameRequired') }}
            error={copy.message(errors.display_name?.message)}
            {...fieldProps(form.register('display_name'))}
          />
        )}
        <ConsentFields
          terms={form.register('terms')}
          sensitive={form.register('sensitive_data_consent')}
          termsError={copy.message(errors.terms?.message)}
          sensitiveError={copy.message(errors.sensitive_data_consent?.message)}
        />
        <Button
          type="submit"
          icon={UserPlus}
          fullWidth
          {...(consented
            ? busy(signup.isPending, t('ui.creatingAccount'))
            : { disabled: true, disabledReason: t('google.consentsFirst') })}
        >
          {t('google.submit')}
        </Button>
      </Stack>
    </AuthPage>
  );
}

/**
 * Google returns here (flow 01, journey C). A known account goes on to `next`; a new one is in the
 * `provider_signup` flow and gives the same consents as the email sign up before it exists; an
 * error or a cancel goes back to sign in with a message.
 */
export function GoogleCallbackPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const providerError = params.has('error');
  const pendingDeletion = params.get('error') === 'account_pending_deletion';
  const session = useAuthSession();
  const pendingSignup = !providerError && session.data?.pendingFlow === 'provider_signup';
  const profile = useProviderProfile(pendingSignup);
  const [underage, setUnderage] = useState(false);
  const authenticated = session.data?.authenticated === true;

  useEffect(() => {
    if (authenticated && !providerError) void navigate(next, { replace: true });
  }, [authenticated, providerError, navigate, next]);

  if (pendingDeletion) return <GooglePendingDeletion next={next} />;
  // Before the session: the API already dropped the pending sign up.
  if (underage) return <GoogleUnderage />;
  if (session.isPending || (authenticated && !providerError)) return <Loading />;
  if (!pendingSignup) return <Navigate to="/login" replace state={{ googleFailed: true }} />;
  if (profile.isPending) return <Loading />;
  return <GoogleSignupForm profile={profile.data ?? null} onUnderage={() => setUnderage(true)} />;
}
