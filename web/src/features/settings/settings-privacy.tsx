import { Note } from '@/shared/ui/atoms/note';
import { IdentifiedText } from '@/shared/ui/atoms/identified-text';
import { Inline } from '@/shared/ui/atoms/inline';
import { Stack } from '@/shared/ui/atoms/stack';
import { StackedForm } from '@/shared/ui/molecules/stacked-form';
import { useMutation } from '@tanstack/react-query';
import { Banner as LibraryBanner, Button as LibraryButton, toast } from '@mikairo/ui';
import { Download, RotateCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { api, unwrap } from '@/shared/api/client';
import { newIdempotencyKey } from '@/shared/api/idempotency';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { wipeLocalData } from '@/shared/offline/db';
import { Button } from '@/shared/ui/atoms/button';
import { ActionLink } from '@/shared/ui/atoms/action-link';
import { Switch } from '@/shared/ui/atoms/switch';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { PasswordField, TextField } from '@/shared/ui/molecules/text-field';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { describeError } from '@/shared/api/describe-error';

const POLL_MS = 3000;

/** Data export: request, poll until the archive is ready (202 then 200 zip), then download. */
function useExport() {
  const [exportId, setExportId] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'ready' | 'failed'>('idle');
  const [file, setFile] = useState<string | null>(null);
  const request = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/me/export', { params: { header: { 'Idempotency-Key': newIdempotencyKey() } } }),
      ),
    onSuccess: (job) => {
      setExportId(job.id);
      setState('pending');
    },
    onError: () => setState('failed'),
  });
  useEffect(() => {
    if (!exportId || state !== 'pending') return;
    const poll = async () => {
      const { data, response } = await api.GET('/me/exports/{id}', {
        params: { path: { id: exportId } },
        parseAs: 'blob',
      });
      if (response.status === 200 && data) {
        setFile(URL.createObjectURL(data));
        setState('ready');
      } else if (response.status !== 202) setState('failed');
      else setState('pending');
    };
    const timer = window.setTimeout(() => void poll(), POLL_MS);
    return () => window.clearTimeout(timer);
  }, [exportId, state]);
  return { request, state, file };
}

/**
 * The sensitive data consent (Law 1581, privacy-requirements consent flow 5):
 * withdrawing asks first and deletes no data; giving it again saves at once.
 * Composed from ListRow, Switch and ConfirmDialog (design decision 13).
 */
function SensitiveConsent({ granted }: { granted: boolean }) {
  const { t } = useTranslation('settings');
  const update = useUpdateMe();
  const [confirming, setConfirming] = useState(false);
  const [failedValue, setFailedValue] = useState<boolean | null>(null);
  const save = (value: boolean) =>
    update.mutate(
      { sensitive_data_consent: value },
      {
        onSuccess: () => {
          setFailedValue(null);
          toast(t(value ? 'privacy.granted' : 'privacy.withdrawn'));
        },
        onError: () => setFailedValue(value),
      },
    );
  return (
    <>
      {failedValue === null ? null : (
        <LibraryBanner
          tone="error"
          title={t('privacy.consentFailedTitle')}
          action={
            <LibraryButton
              variant="secondary"
              size="sm"
              icon={RotateCw}
              onClick={() => save(failedValue)}
            >
              {t('privacy.tryAgain')}
            </LibraryButton>
          }
          dismissLabel={t('privacy.dismissAlert')}
          onDismiss={() => setFailedValue(null)}
        >
          {t('privacy.consentFailed')}
        </LibraryBanner>
      )}
      <ListSection title={t('privacy.consentSection')}>
        <ListRow
          icon={<ShieldCheck size={18} strokeWidth={1.75} aria-hidden="true" />}
          iconTone="primary"
          title={
            <IdentifiedText id="sensitive-consent-label">
              {t('privacy.sensitiveTitle')}
            </IdentifiedText>
          }
          subtitle={
            <IdentifiedText id="sensitive-consent-help">
              {t('privacy.sensitiveHelp')}
            </IdentifiedText>
          }
          trailing={
            <Switch
              checked={granted}
              disabled={update.isPending}
              aria-labelledby="sensitive-consent-label"
              aria-describedby="sensitive-consent-help"
              onCheckedChange={(value) => (value ? save(true) : setConfirming(true))}
            />
          }
        />
      </ListSection>
      <ConfirmDialog
        open={confirming}
        title={t('privacy.withdrawTitle')}
        body={t('privacy.withdrawBody')}
        confirmLabel={t('privacy.withdrawConfirm')}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          save(false);
        }}
      />
    </>
  );
}

/**
 * Privacy (15g): export, the sensitive data consent, policy and the two-step
 * account deletion (reauthentication plus confirm_email).
 */
export function SettingsPrivacy() {
  const { t, i18n } = useTranslation(['settings', 'auth']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const exporter = useExport();
  const [step, setStep] = useState<0 | 1 | 2>(() => (window.location.hash === '#delete' ? 1 : 0));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const remove = useMutation({
    mutationFn: async () => {
      await allauth('POST', '/auth/browser/v1/auth/reauthenticate', { password });
      return unwrap(api.DELETE('/me', { body: { confirm_email: email.trim() } }));
    },
  });

  if (!online) return <Banner variant="offline">{t('common:onlineOnly')}</Banner>;
  const user = me.data;

  return (
    <Stack gap="6">
      <ListSection title={t('privacy.export')}>
        <ListRow
          icon={<Download size={18} strokeWidth={1.75} aria-hidden="true" />}
          title={t('privacy.export')}
          subtitle={
            exporter.state === 'pending'
              ? t('privacy.exportPending')
              : exporter.state === 'ready'
                ? t('privacy.exportReady')
                : t('privacy.exportHelp')
          }
          trailing={
            exporter.state === 'ready' && exporter.file ? (
              <ActionLink href={exporter.file} download="kairo-export.zip">
                {t('privacy.download')}
              </ActionLink>
            ) : (
              <Button
                size={40}
                variant="outline"
                loading={exporter.state === 'pending'}
                onClick={() => exporter.request.mutate()}
              >
                {t('privacy.exportBtn')}
              </Button>
            )
          }
        />
      </ListSection>
      {exporter.state === 'failed' ? (
        <Banner variant="error">{t('privacy.exportFailed')}</Banner>
      ) : null}
      {user ? <SensitiveConsent granted={user.sensitive_data_consent} /> : null}
      <Button
        id="delete"
        variant="dangerGhost"
        icon={<Trash2 size={18} strokeWidth={1.75} aria-hidden="true" />}
        onClick={() => setStep(1)}
      >
        {t('privacy.deleteAccount')}
      </Button>
      <ConfirmDialog
        open={step === 1}
        destructive
        title={t('privacy.delete1Title')}
        body={t('privacy.delete1Body')}
        confirmLabel={t('privacy.delete1Confirm')}
        onCancel={() => setStep(0)}
        onConfirm={() => setStep(2)}
      />
      <Dialog
        kind="alert"
        open={step === 2}
        onClose={() => setStep(0)}
        title={t('privacy.delete2Title')}
        description={
          user?.has_password === false
            ? t('privacy.googleOnly')
            : t('privacy.delete2BodyEmail', { email: user?.email ?? '' })
        }
      >
        {user?.has_password === false ? null : (
          <StackedForm
            onSubmit={(event) => {
              event.preventDefault();
              if (email.trim().toLowerCase() !== user?.email.toLowerCase()) {
                setError(t('privacy.emailMismatch'));
                return;
              }
              void remove
                .mutateAsync()
                .then(async (result) => {
                  await wipeLocalData();
                  toast(
                    t('privacy.scheduled', {
                      date: formatInstant(result.purge_after, user.timezone, i18n.language, {
                        dateStyle: 'long',
                      }),
                    }),
                    { tone: 'info' },
                  );
                  await navigate('/login', { replace: true });
                })
                .catch((failure: unknown) => setError(describeError(failure)));
            }}
          >
            <Note variant="step">{t('privacy.step', { current: 2, total: 2 })}</Note>
            <TextField
              label={t('privacy.emailLabel')}
              type="email"
              autoComplete="email"
              value={email}
              error={error}
              onChange={(event) => setEmail(event.target.value)}
            />
            <PasswordField
              label={t('privacy.passwordLabel')}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <Inline variant="equal">
              <Button variant="secondary" onClick={() => setStep(0)}>
                {t('common:actions.cancel')}
              </Button>
              <Button type="submit" variant="danger" loading={remove.isPending}>
                {t('privacy.delete2Confirm')}
              </Button>
            </Inline>
          </StackedForm>
        )}
      </Dialog>
    </Stack>
  );
}
