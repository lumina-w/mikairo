import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthLoading,
  Banner,
  Button,
  FormField,
  Link,
  PasswordRequirements,
  Stack,
  toast,
} from '@mikairo/ui';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Save } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { env } from '@/app/env/env';
import { isApiError } from '@/shared/api/problem';
// A signed-in result lands in the app shell, whose toasts still come from here.
import { toast as appToast } from '@/shared/ui/organisms/toast-store';
import { AuthPage } from '@/features/auth/auth-page';
import { busy, fieldProps, PASSWORD_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { passwordRules, resetSchema, type ResetValues } from '@/features/auth/schemas';
import { checkResetKey, usePasswordReset } from '@/features/auth/use-auth';

/**
 * Set a new password (flow 02, steps 4 and 5): checks the emailed key first; an expired or used
 * key offers a new link; saving ends every other session and goes back to sign in.
 */
export function ResetPasswordPage() {
  const { t } = useTranslation(['auth', 'common']);
  const copy = useFieldCopy();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const key = params.get('key') ?? '';
  const info = useQuery({
    queryKey: ['auth', 'reset-key', key],
    queryFn: () => checkResetKey(key),
    enabled: key !== '',
    retry: false,
  });
  const reset = usePasswordReset();
  const [keyRejected, setKeyRejected] = useState(false);
  const [failed, setFailed] = useState(false);
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: { password: '', repeat: '' },
  });
  const { errors, isSubmitted } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });

  if (key !== '' && info.isPending)
    return <AuthLoading label={t('ui.checkingLink')} mainId="main" productName={env.appName} />;

  const expired = key === '' || info.isError || keyRejected;
  const requestNew = (
    <Link asChild variant="standalone">
      <RouterLink to="/forgot-password">{t('reset.requestNew')}</RouterLink>
    </Link>
  );

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      const result = await reset.mutateAsync({ key, password: values.password });
      if (result.authenticated) {
        appToast.success(t('reset.done'));
        await navigate('/today', { replace: true });
      } else {
        toast(t('reset.done'));
        await navigate('/login', { replace: true });
      }
    } catch (error) {
      const fields = isApiError(error) ? error.fieldErrors : {};
      if (fields.password?.[0]) form.setError('password', { message: fields.password[0].message });
      else if (fields.key) setKeyRejected(true);
      else setFailed(true);
    }
  });

  return (
    <AuthPage
      title={t('reset.title')}
      subtitle={expired ? t('reset.expiredSubtitle') : t('reset.subtitle')}
      banner={
        expired ? (
          <Banner
            tone="error"
            title={t('ui.bannerTitles.linkInvalid')}
            dismissLabel={t('ui.dismiss')}
            action={requestNew}
          >
            {t('errors.resetExpired')}
          </Banner>
        ) : failed ? (
          <Banner
            key="failed"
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
            {t('errors.generic')}
          </Banner>
        ) : undefined
      }
      footer={<LanguageSwitch />}
    >
      {expired ? null : (
        <Stack
          as="form"
          gap={4}
          noValidate
          aria-label={t('reset.submit')}
          onSubmit={(event) => void onSubmit(event)}
        >
          <Stack gap={2}>
            <FormField
              type="password"
              label={t('reset.newPassword')}
              revealLabel={t('login.showPassword')}
              helper={t('reset.passwordHelper')}
              placeholder={t('register.passwordPlaceholder')}
              autoComplete="new-password"
              required
              maxLength={PASSWORD_MAX_LENGTH}
              errorMessages={copy.passwordMessages}
              error={copy.message(errors.password?.message)}
              {...fieldProps(form.register('password'))}
            />
            <PasswordRequirements
              statusLabels={{
                met: t('ui.ruleMet'),
                pending: t('ui.rulePending'),
                failed: t('ui.ruleFailed'),
              }}
              requirements={[
                {
                  id: 'length',
                  label: t('register.rules.length'),
                  status: passwordRules.length(password)
                    ? 'met'
                    : isSubmitted
                      ? 'failed'
                      : 'pending',
                },
              ]}
            />
          </Stack>
          <FormField
            type="password"
            label={t('reset.repeat')}
            revealLabel={t('login.showPassword')}
            helper={t('register.repeatHelper')}
            placeholder={t('register.repeatPlaceholder')}
            autoComplete="new-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            errorMessages={copy.passwordMessages}
            error={copy.message(errors.repeat?.message)}
            {...fieldProps(form.register('repeat'))}
          />
          <Button
            type="submit"
            icon={Save}
            fullWidth
            {...busy(reset.isPending, t('ui.savingPassword'))}
          >
            {t('reset.submit')}
          </Button>
        </Stack>
      )}
    </AuthPage>
  );
}
