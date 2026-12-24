import { Banner, Button, Link } from '@mikairo/ui';
import { RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useSearchParams } from 'react-router';
import { busy } from '@/features/auth/field-copy';
import { type ConnectResult, readConnectResult } from '@/features/integrations/calendar-connect';
import { type ReturnTo, useConnectGoogleCalendar } from '@/features/integrations/use-calendar';

/** Reads the callback result once and strips it from the address, keeping other parameters. */
function useConnectResult(): [ConnectResult | null, () => void] {
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState(() => readConnectResult(params));
  useEffect(() => {
    if (!params.has('result') && !params.has('code')) return;
    const next = new URLSearchParams(params);
    next.delete('result');
    next.delete('code');
    setParams(next, { replace: true });
  }, [params, setParams]);
  return [result, () => setResult(null)];
}

/**
 * What the Google Calendar callback brought back, as a library Banner: success with a way to the
 * calendar choice, or the error with a retry of the same connection.
 */
export function CalendarConnectResult({
  returnTo,
  onChooseCalendars,
}: {
  returnTo: ReturnTo;
  /** On the calendar settings page, where the list is already on screen. */
  onChooseCalendars?: () => void;
}) {
  const { t } = useTranslation('common');
  const [result, dismiss] = useConnectResult();
  const connect = useConnectGoogleCalendar(returnTo);
  if (!result) return null;

  if (result.kind === 'connected') {
    const choose = onChooseCalendars ? (
      <Button variant="ghost" size="sm" onClick={onChooseCalendars}>
        {t('calendarConnect.chooseCalendars')}
      </Button>
    ) : (
      <Link asChild variant="standalone">
        <RouterLink to="/settings/calendar">{t('calendarConnect.chooseCalendars')}</RouterLink>
      </Link>
    );
    return (
      <Banner
        tone="success"
        title={t('calendarConnect.connectedTitle')}
        action={choose}
        dismissLabel={t('calendarConnect.dismiss')}
        onDismiss={dismiss}
      >
        {t('calendarConnect.connectedBody')}
      </Banner>
    );
  }

  return (
    <Banner
      tone="error"
      title={t('calendarConnect.errorTitle')}
      action={
        <Button
          variant="secondary"
          size="sm"
          icon={RotateCw}
          {...busy(connect.isPending, t('calendarConnect.connecting'))}
          onClick={() => connect.mutate()}
        >
          {t('calendarConnect.tryAgain')}
        </Button>
      }
      dismissLabel={t('calendarConnect.dismiss')}
      onDismiss={dismiss}
    >
      {t(`calendarConnect.errors.${result.code}`)}
    </Banner>
  );
}
