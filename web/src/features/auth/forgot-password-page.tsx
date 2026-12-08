import { AppLink } from '@/shared/ui/molecules/app-link';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { TextField } from '@/shared/ui/molecules/text-field';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { recoverSchema, type RecoverValues } from '@/features/auth/schemas';
import { usePasswordRequest } from '@/features/auth/use-auth';

/** Recover (3f): the success message never reveals whether the account exists. */
export function ForgotPasswordPage() {
  const { t } = useTranslation('auth');
  const request = usePasswordRequest();
  const form = useForm<RecoverValues>({
    resolver: zodResolver(recoverSchema),
    mode: 'onTouched',
    defaultValues: { email: '' },
  });
  const error = form.formState.errors.email?.message;
  return (
    <AuthTemplate
      title={t('recover.title')}
      subtitle={t('recover.subtitle')}
      footer={
        <AppLink to="/login" variant="inline">
          {t('recover.backToLogin')}
        </AppLink>
      }
    >
      {request.isSuccess ? <Banner variant="info">{t('recover.sent')}</Banner> : null}
      {request.isError ? <Banner variant="error">{t('errors.generic')}</Banner> : null}
      <StackedForm
        onSubmit={(event) =>
          void form.handleSubmit((values) => request.mutate(values.email))(event)
        }
      >
        <TextField
          label={t('login.email')}
          type="email"
          autoComplete="email"
          error={error ? t(`errors.${error}`) : undefined}
          {...form.register('email')}
        />
        <Button type="submit" size={48} fullWidth loading={request.isPending}>
          {t('recover.submit')}
        </Button>
      </StackedForm>
    </AuthTemplate>
  );
}
