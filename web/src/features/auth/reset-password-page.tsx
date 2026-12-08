import { AppLink } from '@/shared/ui/molecules/app-link';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { PasswordField } from '@/shared/ui/molecules/text-field';
import { toast } from '@/shared/ui/organisms/toast-store';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { resetSchema, type ResetValues } from '@/features/auth/schemas';
import { checkResetKey, usePasswordReset } from '@/features/auth/use-auth';

/** Reset (3g): validates the emailed key first; an expired key links back to recover. */
export function ResetPasswordPage() {
  const { t } = useTranslation('auth');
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
  const form = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    mode: 'onTouched',
    defaultValues: { password: '', repeat: '' },
  });
  const { errors } = form.formState;
  const expired = key === '' || info.isError || reset.isError;

  return (
    <AuthTemplate title={t('reset.title')} subtitle={t('reset.subtitle')}>
      {expired ? (
        <Banner variant="error">
          {t('errors.resetExpired')}{' '}
          <AppLink to="/forgot-password" variant="inline">
            {t('reset.requestNew')}
          </AppLink>
        </Banner>
      ) : null}
      <StackedForm
        onSubmit={(event) =>
          void form.handleSubmit(async (values) => {
            try {
              const result = await reset.mutateAsync({ key, password: values.password });
              toast.success(t('reset.done'));
              await navigate(result.authenticated ? '/today' : '/login', { replace: true });
            } catch {
              /* The expired-link banner is driven by reset.isError. */
            }
          })(event)
        }
      >
        <PasswordField
          label={t('reset.newPassword')}
          autoComplete="new-password"
          error={errors.password?.message ? t(`errors.${errors.password.message}`) : undefined}
          {...form.register('password')}
        />
        <PasswordField
          label={t('reset.repeat')}
          autoComplete="new-password"
          error={errors.repeat?.message ? t(`errors.${errors.repeat.message}`) : undefined}
          {...form.register('repeat')}
        />
        <Button
          type="submit"
          size={48}
          fullWidth
          loading={reset.isPending}
          disabled={key === '' || info.isError}
        >
          {t('reset.submit')}
        </Button>
      </StackedForm>
    </AuthTemplate>
  );
}
