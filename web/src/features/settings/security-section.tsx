import {
  Banner,
  Button,
  type ButtonDisabledProps,
  FormField,
  ListRow,
  ListSection,
  PasswordRequirements,
  Stack,
  toast,
} from '@mikairo/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { type User, useMe } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { PASSWORD_MAX_LENGTH, useFieldCopy } from '@/features/auth/field-copy';
import { passwordRules } from '@/features/auth/schemas';
import { DELETE_PARAM, DeleteAccountSheet } from '@/features/privacy/delete-account-sheet';
import { SettingsSection } from '@/features/settings/settings-section';
import { SettingsSessions } from '@/features/settings/settings-sessions';
import { SettingsTab } from '@/features/settings/settings-tab';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';

/**
 * Settings › Security (flow 04): the password, the devices signed in and, last and apart, the
 * account deletion (flow 05), which also opens from `?delete=1`.
 */
export function SecurityTab() {
  const { t } = useTranslation(['settings', 'common']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const [changingPassword, setChangingPassword] = useState(false);
  if (!me.data) return <PageLoader />;
  const user = me.data;
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  return (
    <SettingsTab title={t('page.securityTitle')} description={t('page.security')}>
      <ListSection headingLevel="h3" title={t('edit.access')}>
        <ListRow
          as="li"
          title={t('profile.password')}
          description={user.has_password ? undefined : t('edit.passwordGoogleOnly')}
          control="button"
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={KeyRound}
              {...offline}
              onClick={() => setChangingPassword(true)}
            >
              {user.has_password ? t('edit.passwordChange') : t('edit.passwordCreate')}
            </Button>
          }
        />
      </ListSection>
      <SettingsSessions />
      <ListSection headingLevel="h3" title={t('privacy.accountSection')}>
        <ListRow
          as="li"
          icon={Trash2}
          title={t('privacy.deleteTitle')}
          description={t('privacy.deleteHelp')}
          control="button"
          action={
            <Button
              type="button"
              variant="dangerGhost"
              size="sm"
              onClick={() => setParams({ [DELETE_PARAM]: '1' }, { replace: true })}
            >
              {t('privacy.deleteAccount')}
            </Button>
          }
        />
      </ListSection>
      {changingPassword ? (
        <PasswordForm user={user} onDone={() => setChangingPassword(false)} />
      ) : null}
      {params.has(DELETE_PARAM)
        ? createPortal(
            <DeleteAccountSheet
              open
              onClose={() => setParams({}, { replace: true })}
              user={user}
              onExportFirst={() => void navigate('/settings/privacy')}
            />,
            document.body,
          )
        : null}
    </SettingsTab>
  );
}

/**
 * allauth's password change: the current password with the new one, or the new one alone for a
 * Google-only account. `has_password` turns true, so `/me` is read again.
 */
function useChangePassword() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ password, current }: { password: string; current?: string }) =>
      allauth('POST', '/auth/browser/v1/account/password/change', {
        new_password: password,
        ...(current ? { current_password: current } : {}),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.me.detail() }),
  });
}

/**
 * The password: the current one and a new one (SR-3); a Google-only account sets its first one
 * without it. allauth keeps this session and ends every other one (SR-8, decision 7).
 */
function PasswordForm({ user, onDone }: { user: User; onDone: () => void }) {
  const { t } = useTranslation(['settings', 'auth']);
  const copy = useFieldCopy();
  const setPassword = useChangePassword();
  const [current, setCurrent] = useState('');
  const [password, setPasswordValue] = useState('');
  const [repeat, setRepeat] = useState('');
  const [wrongCurrent, setWrongCurrent] = useState(false);
  const [failure, setFailure] = useState<string>();
  const strong = passwordRules.length(password) && passwordRules.notEmail(password, user.email);
  const matches = repeat.length > 0 && repeat === password;
  const status = (met: boolean) => (met ? 'met' : 'pending');
  const title = user.has_password ? t('edit.passwordChange') : t('edit.passwordCreate');
  const save = (done: () => void) => {
    setWrongCurrent(false);
    setFailure(undefined);
    if ((user.has_password && !current) || !strong || !matches) {
      setFailure(t('edit.passwordIncomplete'));
      return;
    }
    setPassword.mutate(
      { password, current: user.has_password ? current : undefined },
      {
        onSuccess: () => {
          toast(t('edit.passwordChanged'));
          done();
        },
        onError: (error) => {
          if (isApiError(error) && error.status === 400 && user.has_password) setWrongCurrent(true);
          else setFailure(describeError(error));
        },
      },
    );
  };
  return (
    <SettingsSection
      formOnly
      title={title}
      description={t('edit.passwordHelp')}
      onClose={onDone}
      banner={
        failure ? (
          <Banner
            tone="error"
            title={t('edit.failedTitle')}
            action={null}
            dismissLabel={t('edit.dismiss')}
            onDismiss={() => setFailure(undefined)}
          >
            {failure}
          </Banner>
        ) : null
      }
      form={{
        title,
        dirty: [current, password, repeat].some(Boolean),
        saving: setPassword.isPending,
        onReset: () => undefined,
        onSave: save,
        children: (
          <>
            {user.has_password && (
              <FormField
                type="password"
                label={t('edit.currentPassword')}
                revealLabel={t('auth:login.showPassword')}
                helper={t('auth:login.passwordHelper')}
                placeholder={t('auth:login.passwordPlaceholder')}
                autoComplete="current-password"
                required
                maxLength={PASSWORD_MAX_LENGTH}
                errorMessages={copy.passwordMessages}
                error={wrongCurrent ? t('edit.wrongPassword') : undefined}
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
              />
            )}
            <Stack gap={3}>
              <FormField
                type="password"
                label={t('edit.newPassword')}
                revealLabel={t('auth:login.showPassword')}
                helper={t('auth:register.passwordHelper')}
                placeholder={t('auth:register.passwordPlaceholder')}
                autoComplete="new-password"
                required
                maxLength={PASSWORD_MAX_LENGTH}
                errorMessages={copy.passwordMessages}
                value={password}
                onChange={(event) => setPasswordValue(event.target.value)}
              />
              <PasswordRequirements
                statusLabels={{
                  met: t('auth:ui.ruleMet'),
                  pending: t('auth:ui.rulePending'),
                  failed: t('auth:ui.ruleFailed'),
                }}
                requirements={[
                  {
                    id: 'length',
                    label: t('auth:register.rules.length'),
                    status: status(passwordRules.length(password)),
                  },
                  {
                    id: 'notEmail',
                    label: t('auth:register.rules.notEmail'),
                    status: status(
                      password.length > 0 && passwordRules.notEmail(password, user.email),
                    ),
                  },
                ]}
              />
            </Stack>
            <FormField
              type="password"
              label={t('auth:reset.repeat')}
              revealLabel={t('auth:login.showPassword')}
              helper={t('auth:register.repeatHelper')}
              placeholder={t('auth:register.repeatPlaceholder')}
              autoComplete="new-password"
              required
              maxLength={PASSWORD_MAX_LENGTH}
              errorMessages={copy.passwordMessages}
              error={repeat.length > 0 && !matches ? t('auth:errors.passwordMismatch') : undefined}
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
            />
          </>
        ),
      }}
    />
  );
}
