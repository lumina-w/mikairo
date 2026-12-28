import { zodResolver } from '@hookform/resolvers/zod';
import { Banner, Button, FormField, Link, Stack, Text } from '@mikairo/ui';
import { RefreshCw, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { AuthPage } from '@/features/auth/auth-page';
import { busy, EMAIL_MAX_LENGTH, fieldProps, useFieldCopy } from '@/features/auth/field-copy';
import { LanguageSwitch } from '@/features/auth/language-switch';
import { recoverSchema, type RecoverValues } from '@/features/auth/schemas';
import { usePasswordRequest } from '@/features/auth/use-auth';

/**
 * Ask for the link (flow 02, steps 1 and 2). The answer never reveals whether the account
 * exists, and the form stays so the person can fix a typo.
 */
export function ForgotPasswordPage() {
  const { t } = useTranslation('auth');
  const copy = useFieldCopy();
  const request = usePasswordRequest();
  const form = useForm<RecoverValues>({
    resolver: zodResolver(recoverSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const onSubmit = form.handleSubmit((values) => request.mutate(values.email));
  const backToLogin = (
    <Link asChild variant="standalone">
      <RouterLink to="/login">{t('recover.backToLogin')}</RouterLink>
    </Link>
  );

  return (
    <AuthPage
      title={t('recover.title')}
      subtitle={t('recover.subtitle')}
      banner={
        request.isSuccess ? (
          <Banner
            key="sent"
            tone="success"
            title={t('ui.bannerTitles.sent')}
            dismissLabel={t('ui.dismiss')}
            action={backToLogin}
            onDismiss={() => request.reset()}
          >
            {t('recover.sent')}
          </Banner>
        ) : request.isError ? (
          <Banner
            key="error"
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
            onDismiss={() => request.reset()}
          >
            {t('errors.generic')}
          </Banner>
        ) : undefined
      }
      footer={
        <>
          <Text as="p" variant="bodySm" tone="muted">
            {backToLogin}
          </Text>
          <LanguageSwitch />
        </>
      }
    >
      <Stack
        as="form"
        gap={4}
        noValidate
        aria-label={t('recover.submit')}
        onSubmit={(event) => void onSubmit(event)}
      >
        <FormField
          type="email"
          label={t('login.email')}
          helper={t('recover.emailHelper')}
          placeholder={t('ui.emailPlaceholder')}
          autoComplete="email"
          required
          maxLength={EMAIL_MAX_LENGTH}
          errorMessages={copy.emailMessages}
          error={copy.message(form.formState.errors.email?.message)}
          {...fieldProps(form.register('email'))}
        />
        <Button
          type="submit"
          icon={Send}
          fullWidth
          {...(form.formState.isValid
            ? busy(request.isPending, t('ui.sending'))
            : { disabled: true, disabledReason: t('recover.emailFirst') })}
        >
          {t('recover.submit')}
        </Button>
      </Stack>
    </AuthPage>
  );
}
