import { fromZonedTime } from 'date-fns-tz';
import type { components } from '@/shared/api/schema.gen';
import {
  addDaysLocal,
  hourIn,
  todayIn,
  weekStartFor,
  type LocalDate,
  type WeekStartDay,
} from '@/shared/lib/dates';

type User = components['schemas']['User'];

/**
 * The two device alerts. Their on/off state is a synced account preference
 * (`User.notify_focus_phase_end`, `User.notify_weekly_report`, design
 * decision 9); the alerts themselves are fired locally (no server push in the MVP).
 */
export type AlertPreference = 'notify_focus_phase_end' | 'notify_weekly_report';

/** Local hour of the weekly report alert, on the first day of the new week (R11 builds the report at midnight). */
export const WEEKLY_REPORT_ALERT_HOUR = 9;

/** An alert is on unless the account turned it off (both default to `true`). */
export function alertEnabled(
  user: Pick<User, AlertPreference> | undefined,
  key: AlertPreference,
): boolean {
  return user?.[key] ?? true;
}

/**
 * Week start whose report alert is due now: today is the first day of the
 * user's week (R12), it is 09:00 or later in the account timezone and this
 * week's alert was not shown yet. Null otherwise.
 */
export function weeklyReportAlertDue(
  now: Date,
  timeZone: string,
  weekStartDay: WeekStartDay,
  lastShownWeek: LocalDate | undefined,
): LocalDate | null {
  const today = todayIn(timeZone, now);
  if (weekStartFor(today, weekStartDay) !== today) return null;
  if (hourIn(timeZone, now) < WEEKLY_REPORT_ALERT_HOUR) return null;
  return lastShownWeek === today ? null : today;
}

/** The next instant the weekly report alert is due: 09:00 local on the next first day of the week. */
export function nextWeeklyReportAlert(
  now: Date,
  timeZone: string,
  weekStartDay: WeekStartDay,
): Date {
  const today = todayIn(timeZone, now);
  const start = weekStartFor(today, weekStartDay);
  const at = (date: LocalDate) =>
    fromZonedTime(`${date}T${String(WEEKLY_REPORT_ALERT_HOUR).padStart(2, '0')}:00:00`, timeZone);
  const candidate = at(start);
  return candidate.getTime() > now.getTime() ? candidate : at(addDaysLocal(start, 7));
}

export function permissionState(): NotificationPermission | 'unsupported' {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/**
 * Shows a local notification through the service worker registration so it
 * also works from the installed app (no server push in the MVP).
 */
export async function showLocalNotification(
  title: string,
  body: string,
  tag: string,
): Promise<void> {
  if (permissionState() !== 'granted') return;
  const registration =
    'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    tag,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    vibrate: [120, 60, 120],
  };
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}
