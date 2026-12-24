import { Banner, Button, DeletionSheet, FormField, ProviderButton, toast } from '@mikairo/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarX2, Coins, ListChecks, RotateCw, Target } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import type { User } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { startGoogleSignIn } from '@/features/auth/use-auth';
import { api, unwrap } from '@/shared/api/client';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { formatInstant } from '@/shared/lib/dates';
import { wipeLocalData } from '@/shared/offline/db';

/** The query parameter that opens the sheet again after signing in with Google. */
export const DELETE_PARAM = 'delete';

export interface DeleteAccountSheetProps {
  open: boolean;
  onClose: () => void;
  user: User;
  /** Starts the export or goes to it; left out where the export is not at hand. */
  onExportFirst?: () => void;
}

/**
 * Account deletion (flow 05, decision 6): what is deleted, "Export first", signing in again (the
 * password, or Google for an account without one) and the email typed. `DELETE /me` closes the
 * account at once and schedules the purge; the device forgets everything and goes to sign in.
 */
export function DeleteAccountSheet({
  open,
  onClose,
  user,
  onExportFirst,
}: DeleteAccountSheetProps) {
  const { t, i18n } = useTranslation(['settings', 'auth', 'common']);
  const copy = useFieldCopy();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | undefined>();
  const googleOnly = !user.has_password;

  const remove = useMutation({
    mutationFn: async () => {
      if (!googleOnly) {
        try {
          await allauth('POST', '/auth/browser/v1/auth/reauthenticate', { password });
        } catch (error) {
          throw new WrongPassword(error);
        }
      }
      return unwrap(api.DELETE('/me', { body: { confirm_email: email.trim() } }));
    },
    onSuccess: async (result) => {
      await wipeLocalData();
      client.clear();
      toast(
        t('privacy.delete.scheduled', {
          date: formatInstant(result.purge_after, user.timezone, i18n.language, {
            dateStyle: 'long',
          }),
        }),
        { tone: 'info' },
      );
      await navigate('/login', { replace: true });
    },
    onError: (error) => {
      if (error instanceof WrongPassword) {
        if (isApiError(error.cause) && error.cause.status === 400)
          setPasswordError(t('privacy.delete.wrongPassword'));
        else setFailure(describeError(error.cause));
      } else if (isApiError(error) && error.code === 'confirmation_mismatch') {
        setEmailError(t('privacy.delete.emailMismatch'));
      } else if (isApiError(error) && error.code === 'reauthentication_required') {
        setFailure(
          googleOnly ? t('privacy.delete.googleAgain') : t('privacy.delete.passwordAgain'),
        );
      } else setFailure(describeError(error));
    },
  });

  const submit = () => {
    setPasswordError(undefined);
    setEmailError(undefined);
    setFailure(undefined);
    if (email.trim().toLowerCase() !== user.email.toLowerCase()) {
      setEmailError(t('privacy.delete.emailMismatch'));
      return;
    }
    remove.mutate();
  };

  const missing = email.trim() === '' || (!googleOnly && password === '');
  const close = () => {
    if (remove.isPending) return;
    setFailure(undefined);
    onClose();
  };
  const back = `${location.pathname}?${DELETE_PARAM}=1`;

  return (
    <DeletionSheet
      open={open}
      onClose={close}
      onDelete={() => submit()}
      title={t('privacy.delete.title')}
      description={t('privacy.delete.description')}
      closeLabel={t('common:actions.close')}
      cancelLabel={t('privacy.delete.keep')}
      deleteLabel={t('privacy.delete.confirm')}
      items={[
        {
          icon: ListChecks,
          title: t('privacy.delete.items.habits'),
          description: t('privacy.delete.items.habitsDetail'),
        },
        {
          icon: Target,
          title: t('privacy.delete.items.goals'),
          description: t('privacy.delete.items.goalsDetail'),
        },
        {
          icon: Coins,
          title: t('privacy.delete.items.coins'),
          description: t('privacy.delete.items.coinsDetail'),
        },
        {
          icon: CalendarX2,
          title: t('privacy.delete.items.calendar'),
          description: t('privacy.delete.items.calendarDetail'),
        },
      ]}
      exportFirst={
        onExportFirst
          ? { label: t('privacy.delete.exportFirst'), onClick: onExportFirst }
          : undefined
      }
      banner={
        failure ? (
          <Banner
            tone="error"
            title={t('privacy.delete.failedTitle')}
            dismissLabel={t('privacy.dismissAlert')}
            onDismiss={() => setFailure(undefined)}
            action={
              <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => submit()}>
                {t('privacy.tryAgain')}
              </Button>
            }
          >
            {failure}
          </Banner>
        ) : undefined
      }
      {...(remove.isPending
        ? { deleting: true as const, deletingReason: t('privacy.delete.deleting') }
        : missing
          ? { deleteDisabled: true as const, deleteDisabledReason: t('privacy.delete.fillFirst') }
          : {})}
    >
      {googleOnly ? (
        <ProviderButton
          provider="google"
          type="button"
          onClick={() => void startGoogleSignIn(back)}
        >
          {t('privacy.delete.google')}
        </ProviderButton>
      ) : (
        <FormField
          type="password"
          label={t('privacy.delete.password')}
          revealLabel={t('auth:login.showPassword')}
          helper={t('privacy.delete.passwordHelper')}
          placeholder={t('auth:login.passwordPlaceholder')}
          autoComplete="current-password"
          maxLength={PASSWORD_MAX_LENGTH}
          errorMessages={copy.passwordMessages}
          error={passwordError}
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setPasswordError(undefined);
          }}
        />
      )}
      <FormField
        type="email"
        label={t('privacy.delete.email')}
        helper={t('privacy.delete.emailHelper', { email: user.email })}
        placeholder={user.email}
        autoComplete="off"
        maxLength={EMAIL_MAX_LENGTH}
        errorMessages={copy.emailMessages}
        error={emailError}
        required
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setEmailError(undefined);
        }}
      />
    </DeletionSheet>
  );
}

/** A failed reauthentication, told apart from a failure of `DELETE /me`. */
class WrongPassword extends Error {
  constructor(cause: unknown) {
    super('reauthentication failed', { cause });
  }
}
