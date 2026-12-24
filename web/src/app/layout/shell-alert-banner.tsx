import { Banner, Button, type ButtonDisabledProps } from '@mikairo/ui';
import { RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShellAlert } from '@/app/layout/shell-alert';

/** The shell's error Banner (see `shell-alert.ts`), above the page content. */
export function ShellAlertBanner() {
  const { t } = useTranslation('common');
  const alert = useShellAlert((state) => state.alert);
  const clear = useShellAlert((state) => state.clear);
  const [now, setNow] = useState(() => Date.now());

  // One timeout to the instant the action opens again, computed from the stored timestamp.
  useEffect(() => {
    const wait = (alert?.availableAt ?? 0) - Date.now();
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), wait);
    return () => window.clearTimeout(timer);
  }, [alert]);

  if (!alert) return null;
  const waiting = alert.availableAt !== undefined && alert.availableAt > now;
  const wait: ButtonDisabledProps = waiting
    ? { disabled: true, disabledReason: alert.waitReason ?? alert.body }
    : {};
  return (
    <Banner
      key={alert.key}
      tone="error"
      title={alert.title}
      action={
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={alert.onAction} {...wait}>
          {alert.actionLabel}
        </Button>
      }
      dismissLabel={t('shellAlert.dismiss')}
      onDismiss={() => clear(alert.key)}
    >
      {alert.body}
    </Banner>
  );
}
