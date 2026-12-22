import { zodResolver } from '@hookform/resolvers/zod';
import {
  Banner,
  Button,
  FormField,
  LabeledDivider,
  Link,
  PasswordRequirements,
  Stack,
  Tabs,
  Text,
} from '@mikairo/ui';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useForm, useWatch, type FieldErrors } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router';
import { isApiError } from '@/shared/api/problem';
import { AuthPage } from '@/features/auth/auth-page';
import { ConsentFields } from '@/features/auth/consent-fields';
import {
  busy,
  EMAIL_MAX_LENGTH,
  fieldProps,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  useFieldCopy,
} from '@/features/auth/field-copy';
import { GoogleButton } from '@/features/auth/google-button';
import { LanguageSwitch } from '@/features/auth/language-switch';
import {
  consentParams,
  passwordRules,
  registerSchema,
  type RegisterValues,
} from '@/features/auth/schemas';
import { useSignup } from '@/features/auth/use-auth';

type Step = 'account' | 'email' | 'password' | 'permissions';

/** The tab that holds each field, so a submit with errors opens the first tab to fix. */
const stepFields: Record<Step, (keyof RegisterValues)[]> = {
  account: ['display_name'],
  email: ['email'],
  password: ['password', 'repeat'],
  permissions: ['terms', 'sensitive_data_consent'],
};
const steps = Object.keys(stepFields) as Step[];

function stepsWithErrors(errors: FieldErrors<RegisterValues>): Step[] {
  return steps.filter((step) => stepFields[step].some((field) => errors[field]));
}

/**
 * Sign up (flow 01, journey A): the form split into four tabs so the page does not scroll:
 * Google or the name, the email, the password with its live checklist and its repetition, and the
 * two consents. A submit with errors marks their tabs and opens the first one; then the
 * check-your-inbox screen.
 */
export function RegisterPage() {
  const { t } = useTranslation('auth');
  const copy = useFieldCopy();
  const navigate = useNavigate();
  const location = useLocation();
  const signup = useSignup();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<Step>('account');
  const prefill = (location.state as { email?: string } | null)?.email ?? '';
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { display_name: '', email: prefill, password: '', repeat: '' },
  });
  const { errors, isSubmitted } = form.formState;
  const [password, email] = useWatch({ control: form.control, name: ['password', 'email'] });
  const status = (met: boolean) => (met ? 'met' : isSubmitted ? 'failed' : 'pending');
  const invalidSteps = stepsWithErrors(errors);
  // Rendered at once, so react-hook-form can focus the first field with an error in its tab.
  const openFirstError = (found: FieldErrors<RegisterValues>) => {
    const first = stepsWithErrors(found)[0];
    if (first) flushSync(() => setStep(first));
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      await signup.mutateAsync(values);
      void navigate('/verify-email', { state: { email: values.email, fromSignup: true } });
    } catch (error) {
      let mapped = false;
      if (isApiError(error)) {
        for (const [field, list] of Object.entries(error.fieldErrors)) {
          const target =
            field === 'email' || field === 'password' || field === 'display_name'
              ? field
              : consentParams[field];
          if (target) {
            form.setError(target, { message: list[0]?.message });
            mapped = true;
          }
        }
      }
      if (!mapped) setFailed(true);
      else openFirstError(form.formState.errors);
    }
  }, openFirstError);

  return (
    <AuthPage
      title={t('register.title')}
      subtitle={t('register.subtitle')}
      banner={
        failed ? (
          <Banner
            tone="error"
            title={t('ui.bannerTitles.generic')}
            dismissLabel={t('ui.dismiss')}
            action={
              <Link asChild variant="standalone">
                <RouterLink to="/login">{t('register.signIn')}</RouterLink>
              </Link>
            }
            onDismiss={() => setFailed(false)}
          >
            {t('errors.emailTaken')}
          </Banner>
        ) : undefined
      }
      footer={
        <>
          <Text as="p" variant="bodySm" tone="muted">
            {t('register.haveAccount')}{' '}
            <Link asChild>
              <RouterLink to="/login">{t('register.signIn')}</RouterLink>
            </Link>
          </Text>
          <LanguageSwitch />
        </>
      }
    >
      <Stack
        as="form"
        gap={4}
        noValidate
        aria-label={t('register.submit')}
        onSubmit={(event) => void onSubmit(event)}
      >
        <Tabs
          aria-label={t('register.tabs.label')}
          invalidLabel={t('ui.hasErrors')}
          fullWidth
          value={step}
          onValueChange={(value) => setStep(value as Step)}
          items={[
            {
              value: 'account',
              label: t('register.tabs.account'),
              invalid: invalidSteps.includes('account'),
              // Google is how to sign up, so it is offered only where the account starts.
              panel: (
                <Stack gap={4}>
                  <GoogleButton next="/welcome" />
                  <LabeledDivider label={t('ui.or')} />
                  <FormField
                    label={t('register.name')}
                    placeholder={t('register.namePlaceholder')}
                    autoComplete="name"
                    required
                    maxLength={NAME_MAX_LENGTH}
                    counterLabel={copy.counterLabel}
                    errorMessages={{ valueMissing: t('errors.nameRequired') }}
                    error={copy.message(errors.display_name?.message)}
                    {...fieldProps(form.register('display_name'))}
                  />
                </Stack>
              ),
            },
            {
              value: 'email',
              label: t('register.tabs.email'),
              invalid: invalidSteps.includes('email'),
              panel: (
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
              ),
            },
            {
              value: 'password',
              label: t('register.tabs.password'),
              invalid: invalidSteps.includes('password'),
              panel: (
                <Stack gap={4}>
                  <Stack gap={2}>
                    <FormField
                      type="password"
                      label={t('login.password')}
                      revealLabel={t('login.showPassword')}
                      helper={t('register.passwordHelper')}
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
                          status: status(passwordRules.length(password)),
                        },
                        {
                          id: 'notEmail',
                          label: t('register.rules.notEmail'),
                          status: status(
                            password.length > 0 && passwordRules.notEmail(password, email),
                          ),
                        },
                      ]}
                    />
                  </Stack>
                  <FormField
                    type="password"
                    label={t('reset.repeat')}
                    revealLabel={t('login.showPassword')}
                    placeholder={t('register.repeatPlaceholder')}
                    autoComplete="new-password"
                    required
                    maxLength={PASSWORD_MAX_LENGTH}
                    errorMessages={copy.passwordMessages}
                    error={copy.message(errors.repeat?.message)}
                    {...fieldProps(form.register('repeat'))}
                  />
                </Stack>
              ),
            },
            {
              value: 'permissions',
              label: t('register.tabs.permissions'),
              invalid: invalidSteps.includes('permissions'),
              panel: (
                <ConsentFields
                  terms={form.register('terms')}
                  sensitive={form.register('sensitive_data_consent')}
                  termsError={copy.message(errors.terms?.message)}
                  sensitiveError={copy.message(errors.sensitive_data_consent?.message)}
                />
              ),
            },
          ]}
        />
        <Button
          type="submit"
          icon={UserPlus}
          fullWidth
          {...busy(signup.isPending, t('ui.creatingAccount'))}
        >
          {t('register.submit')}
        </Button>
      </Stack>
    </AuthPage>
  );
}
