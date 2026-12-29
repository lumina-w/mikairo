import { zodResolver } from '@hookform/resolvers/zod';
import {
  Banner,
  Button,
  FormField,
  LabeledDivider,
  Link,
  PasswordRequirements,
  Stack,
  StepProgress,
  Text,
} from '@mikairo/ui';
import { ArrowRight, UserPlus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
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
  REGISTER_STEPS,
  registerProgress,
  registerSchema,
  type RegisterStep,
  type RegisterValues,
} from '@/features/auth/schemas';
import { useSignup } from '@/features/auth/use-auth';

/** The step that holds each field, so an error of the server opens the first step to fix. */
const stepFields: Record<RegisterStep, (keyof RegisterValues)[]> = {
  account: ['display_name'],
  email: ['email'],
  password: ['password', 'repeat'],
  permissions: ['terms', 'sensitive_data_consent'],
};

function stepsWithErrors(errors: FieldErrors<RegisterValues>): RegisterStep[] {
  return REGISTER_STEPS.filter((step) => stepFields[step].some((field) => errors[field]));
}

/**
 * Sign up (flow 01, journey A): the form in four steps so the page does not scroll: Google or the
 * name, the email, the password with its live checklist and its repetition, and the two consents.
 * Continue stays disabled until the step is complete and the last one creates the account; the
 * back button returns to the previous step. An error of the server opens its step.
 */
export function RegisterPage() {
  const { t } = useTranslation('auth');
  const copy = useFieldCopy();
  const navigate = useNavigate();
  const location = useLocation();
  const signup = useSignup();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<RegisterStep>('account');
  const prefill = (location.state as { email?: string } | null)?.email ?? '';
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { display_name: '', email: prefill, password: '', repeat: '' },
  });
  const { errors, touchedFields } = form.formState;
  const values = useWatch({ control: form.control });
  const { password = '', email = '' } = values;
  const status = (met: boolean) => (met ? 'met' : touchedFields.password ? 'failed' : 'pending');
  const progress = registerProgress(values);
  const current = REGISTER_STEPS.indexOf(step);
  const next = REGISTER_STEPS[current + 1];
  const previous = REGISTER_STEPS[current - 1];
  // Rendered at once, so react-hook-form can focus the first field with an error in its step.
  const openFirstError = (found: FieldErrors<RegisterValues>) => {
    const first = stepsWithErrors(found)[0];
    if (first) flushSync(() => setStep(first));
  };

  const createAccount = form.handleSubmit(async (values) => {
    setFailed(false);
    try {
      await signup.mutateAsync(values);
      void navigate('/verify-email', { state: { email: values.email, fromSignup: true } });
    } catch (error) {
      const answered: (keyof RegisterValues)[] = [];
      if (isApiError(error)) {
        for (const [field, list] of Object.entries(error.fieldErrors)) {
          const target =
            field === 'email' || field === 'password' || field === 'display_name'
              ? field
              : consentParams[field];
          if (target) {
            form.setError(target, { message: list[0]?.message });
            answered.push(target);
          }
        }
      }
      const first = REGISTER_STEPS.find((name) =>
        stepFields[name].some((field) => answered.includes(field)),
      );
      if (first) setStep(first);
      else setFailed(true);
    }
  }, openFirstError);

  // Enter submits the form too, so it does what the button of the step does, or nothing.
  const onSubmit = () => {
    if (!progress[step] || signup.isPending) return;
    if (!next) {
      void createAccount();
      return;
    }
    flushSync(() => setStep(next));
    const [field] = stepFields[next];
    if (field) form.setFocus(field);
  };

  const fields: Record<RegisterStep, () => ReactNode> = {
    // Google is how to sign up, so it is offered only where the account starts.
    account: () => (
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
    email: () => (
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
    password: () => (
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
                status: status(password.length > 0 && passwordRules.notEmail(password, email)),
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
    permissions: () => (
      <ConsentFields
        terms={form.register('terms')}
        sensitive={form.register('sensitive_data_consent')}
        termsError={copy.message(errors.terms?.message)}
        sensitiveError={copy.message(errors.sensitive_data_consent?.message)}
      />
    ),
  };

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
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <StepProgress
          name={t('register.steps.name')}
          label={t('register.steps.progress', {
            step: current + 1,
            total: REGISTER_STEPS.length,
            name: t(`register.steps.${step}`),
          })}
          step={current + 1}
          total={REGISTER_STEPS.length}
          {...(previous
            ? { back: { label: t('register.steps.back'), onBack: () => setStep(previous) } }
            : {})}
        />
        {fields[step]()}
        <Button
          type="submit"
          icon={next ? ArrowRight : UserPlus}
          fullWidth
          {...(progress[step]
            ? busy(signup.isPending, t('ui.creatingAccount'))
            : { disabled: true, disabledReason: t(`register.incomplete.${step}`) })}
        >
          {next ? t('register.continue') : t('register.submit')}
        </Button>
      </Stack>
    </AuthPage>
  );
}
