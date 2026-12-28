import { Banner, Button, FormField, ProviderButton, Stack, toast } from '@mikairo/ui';
import { RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@/features/account/use-me';
import { EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { startGoogleSignIn } from '@/features/auth/use-auth';
import { ReauthenticationFailed, useRequestEmailChange } from '@/features/profile/use-profile';
import { SettingSheet } from '@/features/settings/settings-sheet';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';

/** The query parameter that opens the sheet again after signing in with Google. */
export const EMAIL_PARAM = 'email';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * A new email (flow 04): the person signs in again (the password, or Google for an account
 * without one) and the new address gets a link. The email changes only when that link is opened.
 */
export function EmailSheet({
  onClose,
  open,
  user,
}: {
  onClose: () => void;
  open: boolean;
  user: User;
}) {
  const { t } = useTranslation(['settings', 'auth', 'common']);
  const copy = useFieldCopy();
  const request = useRequestEmailChange();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const wanted = email.trim();
  const same = wanted.toLowerCase() === user.email.toLowerCase();

  const clearErrors = () => {
    setEmailError(undefined);
    setPasswordError(undefined);
    setFailure(undefined);
  };
  const close = () => {
    setEmail('');
    setPassword('');
    clearErrors();
    request.reset();
    onClose();
  };
  const save = () => {
    clearErrors();
    request.mutate(
      { email: wanted, password: user.has_password ? password : undefined },
      {
        onSuccess: () => {
          toast(t('email.sent', { email: wanted }));
          close();
        },
        onError: (error) => {
          if (error instanceof ReauthenticationFailed) {
            if (isApiError(error.cause) && error.cause.status === 400)
              setPasswordError(t('edit.wrongPassword'));
            else setFailure(describeError(error.cause));
          } else if (isApiError(error) && error.code === 'reauthentication_required')
            setFailure(user.has_password ? t('email.passwordAgain') : t('email.googleAgain'));
          else if (isApiError(error) && error.fieldErrors.email?.[0])
            setEmailError(error.fieldErrors.email[0].message);
          else setFailure(describeError(error));
        },
      },
    );
  };

  return (
    <SettingSheet
      open={open}
      title={t('email.change')}
      description={t('email.help')}
      saving={request.isPending}
      invalidReason={
        !EMAIL.test(wanted) || (user.has_password && password === '')
          ? t(user.has_password ? 'email.fillFirst' : 'email.fillEmail')
          : same
            ? t('edit.unchanged')
            : undefined
      }
      banner={
        failure ? (
          <Banner
            tone="error"
            title={t('email.failedTitle')}
            dismissLabel={t('edit.dismiss')}
            onDismiss={() => setFailure(undefined)}
            action={
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={save}>
                {t('privacy.tryAgain')}
              </Button>
            }
          >
            {failure}
          </Banner>
        ) : undefined
      }
      onClose={close}
      onSave={save}
    >
      <Stack gap={5}>
        {user.has_password ? null : (
          <ProviderButton
            provider="google"
            type="button"
            onClick={() => void startGoogleSignIn(`/profile?${EMAIL_PARAM}=1`)}
          >
            {t('privacy.delete.google')}
          </ProviderButton>
        )}
        <FormField
          type="email"
          label={t('email.new')}
          helper={t('email.newHelper')}
          placeholder={t('email.placeholder')}
          autoComplete="email"
          required
          maxLength={EMAIL_MAX_LENGTH}
          errorMessages={copy.emailMessages}
          error={emailError}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setEmailError(undefined);
          }}
        />
        {user.has_password ? (
          <FormField
            type="password"
            label={t('edit.currentPassword')}
            revealLabel={t('auth:login.showPassword')}
            helper={t('privacy.delete.passwordHelper')}
            placeholder={t('auth:login.passwordPlaceholder')}
            autoComplete="current-password"
            required
            maxLength={PASSWORD_MAX_LENGTH}
            errorMessages={copy.passwordMessages}
            error={passwordError}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError(undefined);
            }}
          />
        ) : null}
      </Stack>
    </SettingSheet>
  );
}
