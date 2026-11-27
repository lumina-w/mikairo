import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import {
  alertEnabled,
  nextWeeklyReportAlert,
  permissionState,
  showLocalNotification,
  weeklyReportAlertDue,
} from '@/features/notifications/local-notifications';
import { addDaysLocal, weekInfo, type LocalDate, type WeekStartDay } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** Device state: the week whose alert this device already showed (so it fires once per device). */
const SHOWN_KEY = 'alert:weekly_report_shown';
/** setTimeout keeps at most about 24.8 days; the next alert is at most 7 days away. */
const MAX_DELAY_MS = 2 ** 31 - 1;

/**
 * Local weekly report alert (design decision 9): at 09:00 local time on the
 * first day of the user's new week, when `notify_weekly_report` is on and the
 * browser allows notifications. It is checked when the app opens or becomes
 * visible and at the computed instant while it stays open (no server push in
 * the MVP, so a closed app shows nothing).
 */
export function useWeeklyReportAlert(): void {
  const me = useMe();
  const { t } = useTranslation('common');
  const user = me.data;
  const enabled = alertEnabled(user, 'notify_weekly_report');
  const timeZone = user?.timezone;
  const weekStartDay = (user?.week_start_day ?? 0) as WeekStartDay;

  useEffect(() => {
    if (!enabled || !timeZone) return;
    let timer: number | undefined;
    let cancelled = false;

    const check = async () => {
      if (permissionState() !== 'granted') return;
      const shown = (await db.ui_state.get(SHOWN_KEY))?.value as LocalDate | undefined;
      const due = weeklyReportAlertDue(new Date(), timeZone, weekStartDay, shown);
      if (!due || cancelled) return;
      await db.ui_state.put({ key: SHOWN_KEY, value: due });
      const number = weekInfo(addDaysLocal(due, -7), weekStartDay).number;
      await showLocalNotification(
        t('alerts.weeklyReportTitle'),
        t('alerts.weeklyReportBody', { number }),
        'kairo-weekly-report',
      );
    };
    const schedule = () => {
      window.clearTimeout(timer);
      const delay =
        nextWeeklyReportAlert(new Date(), timeZone, weekStartDay).getTime() - Date.now();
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
  }, [enabled, timeZone, weekStartDay, t]);
}
