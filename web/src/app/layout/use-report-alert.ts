import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNoticesHeld } from '@/app/layout/timer-lock-store';
import { useMe } from '@/features/account/use-me';
import {
  alertEnabled,
  nextReportAlert,
  permissionState,
  reportAlertDue,
  showLocalNotification,
} from '@/features/notifications/local-notifications';
import { addDaysLocal, weekInfo, type LocalDate, weekRuleOf } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** Device state: the day whose alert this device already showed (so it fires once per device). */
const SHOWN_KEY = 'alert:report_shown';
/** setTimeout keeps at most about 24.8 days; the next alert is at most 7 days away. */
const MAX_DELAY_MS = 2 ** 31 - 1;

/**
 * Local report alert (design decision 9, flow 17 decision 7): at 09:00 local
 * time on the first day of a new week, month, quarter or year, when
 * `notify_reports` is on and the browser allows notifications. It is checked when the app opens
 * or becomes visible and at the computed instant while it stays open (no
 * server push in the MVP, so a closed app shows nothing). It waits while a timer
 * locks the app.
 */
export function useReportAlert(): void {
  const me = useMe();
  const { t } = useTranslation('common');
  const held = useNoticesHeld();
  const user = me.data;
  const enabled = alertEnabled(user, 'notify_reports');
  const timeZone = user?.timezone;
  const weekRule = weekRuleOf(user);

  useEffect(() => {
    if (held || !enabled || !timeZone) return;
    let timer: number | undefined;
    let cancelled = false;

    const check = async () => {
      if (permissionState() !== 'granted') return;
      const shown = (await db.ui_state.get(SHOWN_KEY))?.value as LocalDate | undefined;
      const due = reportAlertDue(new Date(), timeZone, weekRule, shown);
      if (!due || cancelled) return;
      await db.ui_state.put({ key: SHOWN_KEY, value: due.day });
      const number = weekInfo(addDaysLocal(due.day, -7), weekRule).number;
      await showLocalNotification(
        t('alerts.reportTitle'),
        t(`alerts.reportBody.${due.horizon}`, { number }),
        'kairo-report',
      );
    };
    const schedule = () => {
      window.clearTimeout(timer);
      const delay = nextReportAlert(new Date(), timeZone, weekRule).getTime() - Date.now();
      timer = window.setTimeout(
        () => {
          void check().then(schedule);
        },
        Math.min(Math.max(delay, 0), MAX_DELAY_MS),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check().then(schedule);
    };

    void check().then(schedule);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [held, enabled, timeZone, weekRule, t]);
}
