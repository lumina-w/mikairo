import { AppLink } from '@/shared/ui/molecules/app-link';
import { AuthFooter } from '@/shared/ui/molecules/auth-footer';
import { PasswordRequirements } from '@/shared/ui/molecules/password-requirements';
import { Stack } from '@/shared/ui/atoms/stack';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { isApiError } from '@/shared/api/problem';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { PasswordField, TextField } from '@/shared/ui/molecules/text-field';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { ConsentFields } from '@/features/auth/consent-fields';
import { GoogleButton } from '@/features/auth/google-button';
import { OrDivider } from '@/shared/ui/molecules/or-divider';
import {
  consentParams,
  passwordRules,
  registerSchema,
  type RegisterValues,
} from '@/features/auth/schemas';
import { useSignup } from '@/features/auth/use-auth';

/**
 * Register (artboard 3d) with live password rules. Adds the separate consent
 * for sensitive data that Law 1581 and the contract require (composed from
 * the same Checkbox and FieldMessage pieces).
 */
export function RegisterPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const location = useLocation();
  const signup = useSignup();
  const [failed, setFailed] = useState(false);
  const prefill = (location.state as { email?: string } | null)?.email ?? '';
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { display_name: '', email: prefill, password: '' },
  });
  const { errors } = form.formState;
  const [password, email] = useWatch({ control: form.control, name: ['password', 'email'] });
  const consentsGiven = useWatch({
    control: form.control,
    name: ['terms', 'sensitive_data_consent'],
  }).every(Boolean);
  const rules = [
    { key: 'length', ok: passwordRules.length(password) },
    { key: 'notEmail', ok: password.length > 0 && passwordRules.notEmail(password, email) },
  ];

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      await signup.mutateAsync(values);
      void navigate('/verify-email', { state: { email: values.email, fromSignup: true } });
    } catch (error) {
      if (isApiError(error)) {
        for (const [field, list] of Object.entries(error.fieldErrors)) {
          if (field === 'email' || field === 'password' || field === 'display_name')
            form.setError(field, { message: list[0]?.message });
          const consent = consentParams[field];
          if (consent) form.setError(consent, { message: list[0]?.message });
        }
      }
      setFailed(true);
    }
  });

  return (
    <AuthTemplate
      title={t('register.title')}
      subtitle={t('register.subtitle')}
      footer={
        <AuthFooter>
          {t('register.haveAccount')}{' '}
          <AppLink to="/login" variant="inline">
            {t('register.signIn')}
          </AppLink>
        </AuthFooter>
      }
    >
      {failed && !Object.keys(errors).length ? (
        <Banner variant="error">{t('errors.emailTaken')}</Banner>
      ) : null}
      <GoogleButton next="/welcome/preferences" />
      <OrDivider label={t('login.divider')} />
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
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="email"
          error={
            errors.email?.message
              ? t(`errors.${errors.email.message}`, errors.email.message)
              : undefined
          }
          {...form.register('email')}
        />
        <Stack gap="2">
          <PasswordField
            label={t('login.password')}
            autoComplete="new-password"
            aria-describedby="password-rules"
            error={
              errors.password?.message
                ? t(`errors.${errors.password.message}`, errors.password.message)
                : undefined
            }
            {...form.register('password')}
          />
          <PasswordRequirements
            label={t('register.rulesTitle')}
            rules={rules.map((rule) => ({
              key: rule.key,
              ok: rule.ok,
              label: t(`register.rules.${rule.key}`),
            }))}
          />
        </Stack>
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
          {t('register.submit')}
        </Button>
      </StackedForm>
    </AuthTemplate>
  );
}
