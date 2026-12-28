import {
  Banner,
  Button,
  ConfirmDialog,
  ExportStatusCard,
  ListRow,
  ListSection,
  Stack,
  toast,
  type ExportStatusCardProps,
} from '@mikairo/ui';
import { FileText, RotateCw, ShieldCheck, ShieldOff } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe, useUpdateMe, type User } from '@/features/account/use-me';
import { useDataExport } from '@/features/privacy/use-data-export';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { formatBytes } from '@/shared/lib/format';

/** The export card (decision 3): offer, preparing, the ZIP with its size, or try again. */
function ExportSection({
  exporter,
  timeZone,
}: {
  exporter: ReturnType<typeof useDataExport>;
  timeZone: string;
}) {
  const { t, i18n } = useTranslation('settings');
  const online = useOnline();
  const offline = online
    ? {}
    : { exportDisabled: true as const, exportDisabledReason: t('privacy.exportOffline') };
  const { view } = exporter;
  const common = { title: t('privacy.export'), headingLevel: 3 as const };
  let state: ExportStatusCardProps;
  if (view.status === 'pending')
    state = {
      ...common,
      status: 'pending',
      statusLabel: t('privacy.exportStatus.pending'),
      detail: t('privacy.exportPending'),
    };
  else if (view.status === 'ready') {
    const date = view.expiresAt
      ? formatInstant(view.expiresAt, timeZone, i18n.language, {
          dateStyle: 'long',
          timeStyle: 'short',
        })
      : '';
    state = {
      ...common,
      status: 'ready',
      statusLabel: t('privacy.exportStatus.ready'),
      downloadLabel: t('privacy.download'),
      href: view.href,
      detail:
        view.sizeBytes === null
          ? t('privacy.exportReadyNoSize', { date })
          : t('privacy.exportReady', { size: formatBytes(view.sizeBytes, i18n.language), date }),
    };
  } else if (view.status === 'failed')
    state = {
      ...common,
      ...offline,
      status: 'failed',
      statusLabel: t('privacy.exportStatus.failed'),
      exportLabel: t('privacy.tryAgain'),
      onExport: exporter.start,
      detail: t('privacy.exportFailed'),
    };
  else
    state = {
      ...common,
      ...offline,
      status: 'idle',
      exportLabel: t('privacy.exportBtn'),
      onExport: exporter.start,
      detail: t(view.status === 'expired' ? 'privacy.exportExpired' : 'privacy.exportHelp'),
    };
  return <ExportStatusCard {...state} />;
}

/**
 * The sensitive data consent (decision 4): withdrawing asks first and deletes nothing; giving it
 * again saves at once. Both need the network.
 */
function ConsentSection({ user }: { user: User }) {
  const { t } = useTranslation(['settings', 'common']);
  const update = useUpdateMe();
  const [confirming, setConfirming] = useState(false);
  const [failedValue, setFailedValue] = useState<boolean | null>(null);
  const save = (value: boolean) =>
    update.mutate(
      { sensitive_data_consent: value },
      {
        onSuccess: () => {
          setFailedValue(null);
          setConfirming(false);
          toast(t(value ? 'privacy.granted' : 'privacy.withdrawn'));
        },
        onError: () => {
          setConfirming(false);
          setFailedValue(value);
        },
      },
    );
  return (
    <>
      {failedValue === null ? null : (
        <Banner
          tone="error"
          title={t('privacy.consentFailedTitle')}
          action={
            <Button variant="primary" size="sm" icon={RotateCw} onClick={() => save(failedValue)}>
              {t('privacy.tryAgain')}
            </Button>
          }
          dismissLabel={t('privacy.dismissAlert')}
          onDismiss={() => setFailedValue(null)}
        >
          {t('privacy.consentFailed')}
        </Banner>
      )}
      <ListSection headingLevel="h3" title={t('privacy.consentSection')}>
        <ListRow
          as="li"
          icon={ShieldCheck}
          title={t('privacy.sensitiveTitle')}
          description={t('privacy.sensitiveHelp')}
          control="switch"
          checked={user.sensitive_data_consent}
          onCheckedChange={(value) => (value ? save(true) : setConfirming(true))}
        />
      </ListSection>
      {createPortal(
        <ConfirmDialog
          open={confirming}
          icon={ShieldOff}
          title={t('privacy.withdrawTitle')}
          cancelLabel={t('common:actions.cancel')}
          closeLabel={t('common:actions.close')}
          confirmIcon={ShieldOff}
          confirmLabel={t('privacy.withdrawConfirm')}
          loading={update.isPending}
          loadingReason={t('privacy.saving')}
          onCancel={() => setConfirming(false)}
          onConfirm={() => save(false)}
        >
          {t('privacy.withdrawBody')}
        </ConfirmDialog>,
        document.body,
      )}
    </>
  );
}

/**
 * Settings › Privacy (flow 05, decision 1): the sensitive data consent, the export and the
 * accepted policy with its link, in that order. Everything here needs the network.
 */
export function SettingsPrivacy() {
  const { t } = useTranslation(['settings', 'common']);
  const me = useMe();
  const exporter = useDataExport();

  if (!me.data) return <PageLoader />;
  const user = me.data;

  return (
    <Stack gap={6}>
      <ConsentSection user={user} />
      <ExportSection exporter={exporter} timeZone={user.timezone} />
      <ListSection headingLevel="h3" title={t('privacy.policySection')}>
        <ListRow
          as="li"
          divider
          icon={FileText}
          title={t('privacy.policyAccepted')}
          value={t('privacy.policyVersion', { version: user.privacy_policy_version })}
        />
        {env.privacyPolicyUrl ? (
          <ListRow
            as="li"
            divider
            icon={ShieldCheck}
            title={t('privacy.policy')}
            control="external"
            href={env.privacyPolicyUrl}
            externalLabel={t('common:a11y.newWindow')}
          />
        ) : null}
      </ListSection>
    </Stack>
  );
}
