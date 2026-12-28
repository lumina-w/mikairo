import { Button, type ButtonDisabledProps, ListRow, ListSection, Tabs } from '@mikairo/ui';
import { BookOpen, Mail, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { SectionPanel } from '@/features/settings/section-panel';
import { SettingsSync } from '@/features/settings/settings-sync';
import { useInstallPrompt } from '@/features/settings/use-install-prompt';
import { usePublicProduct } from '@/shared/api/catalog';

/** Settings › App (15a, flow 20): installing it, help and version, and what is left to sync. */
export function AppSection({ onClose, sync = false }: { onClose: () => void; sync?: boolean }) {
  const { t } = useTranslation(['settings', 'onboarding']);
  const [tab, setTab] = useState(sync ? 'sync' : 'app');
  return (
    <SectionPanel title={t('sections.app')} description={t('page.app')} onClose={onClose}>
      <Tabs
        aria-label={t('sections.app')}
        invalidLabel={t('onboarding:areas.tabInvalid')}
        value={tab}
        onValueChange={setTab}
        items={[
          { value: 'app', label: t('sections.app'), panel: <About /> },
          {
            value: 'sync',
            label: t('nav.sync'),
            // Showing the report marks it as read, so it is only there when its tab is open.
            panel: tab === 'sync' ? <SettingsSync /> : null,
          },
        ]}
      />
    </SectionPanel>
  );
}

function About() {
  const { t } = useTranslation(['settings', 'common']);
  const product = usePublicProduct();
  const install = useInstallPrompt();
  const supportEmail = product.data?.support_email || env.supportEmail;
  const newWindow = t('common:a11y.newWindow');
  const unavailable: ButtonDisabledProps = install.canPrompt
    ? {}
    : { disabled: true, disabledReason: t('edit.installUnavailable') };
  return (
    <ListSection
      headingLevel="h3"
      title={t('app.about')}
      footer={install.ios && !install.installed ? t('app.iosHelp') : undefined}
    >
      {install.installed ? (
        <ListRow
          as="li"
          divider
          icon={Smartphone}
          title={t('app.install', { appName: env.appName })}
          description={t('app.installed')}
        />
      ) : (
        <ListRow
          as="li"
          divider
          icon={Smartphone}
          title={t('app.install', { appName: env.appName })}
          description={t('app.installHelp')}
          control="button"
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={Smartphone}
              {...unavailable}
              onClick={() => void install.prompt()}
            >
              {t('app.installBtn')}
            </Button>
          }
        />
      )}
      {product.data?.docs_url ? (
        <ListRow
          as="li"
          divider
          icon={BookOpen}
          title={t('app.docs')}
          control="external"
          href={product.data.docs_url}
          externalLabel={newWindow}
        />
      ) : null}
      {supportEmail ? (
        <ListRow
          as="li"
          divider
          icon={Mail}
          title={t('app.support')}
          control="external"
          href={`mailto:${supportEmail}`}
          externalLabel={newWindow}
        />
      ) : null}
      <ListRow as="li" divider title={t('app.version')} value={`${__APP_VERSION__} · MVP`} />
    </ListSection>
  );
}
