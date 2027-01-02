import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNoticesHeld } from '@/app/layout/timer-lock-store';
import { useMe } from '@/features/account/use-me';
import {
  dueReminders,
  nextReminderCheck,
  REMINDERS_SHOWN_KEY,
  permissionState,
  showLocalNotification,
  type ReminderHabit,
  type ReminderRule,
  type ShownReminders,
} from '@/features/notifications/local-notifications';
import { useEventDays } from '@/features/notifications/use-event-days';
import { todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** setTimeout keeps at most about 24.8 days. */
const MAX_DELAY_MS = 2 ** 31 - 1;

/**
 * Habit reminders (MVP item 3): local notifications at the reminder times in
 * the account timezone, from the reminders, the habits and the days with an
 * event of each series that are on the device. They fire while the app or its
 * service worker is alive; an occurrence older than the grace window is missed
 * rather than shown late (no server push in the MVP). They wait while a timer
 * locks the app.
 */
export function useHabitReminders(): void {
  const me = useMe();
  const { t } = useTranslation('common');
  const held = useNoticesHeld();
  const timeZone = me.data?.timezone;
  const reminders = useLiveQuery(() => db.reminders.toArray(), []);
  const habits = useLiveQuery(() => db.habits.toArray(), []);
  const eventDays = useEventDays(
    timeZone,
    (habits ?? []).some(
      (habit) =>
        habit.status === 'active' &&
        habit.follows_calendar &&
        !habit.calendar_link_broken &&
        reminders?.some((reminder) => reminder.enabled && reminder.habit === habit.id),
    ),
  );

  useEffect(() => {
    if (held || !timeZone || !reminders || !habits || eventDays === undefined) return;
    const rules: ReminderRule[] = reminders;
    const owners: ReminderHabit[] = habits;
    let timer: number | undefined;
    let cancelled = false;

    const check = async () => {
      if (permissionState() !== 'granted') return;
      const now = new Date();
      const today = todayIn(timeZone, now);
      const stored = (await db.ui_state.get(REMINDERS_SHOWN_KEY))?.value as
        ShownReminders | undefined;
      const shown = new Set(stored?.date === today ? stored.keys : []);
      const due = dueReminders(now, timeZone, rules, owners, shown, eventDays);
      if (due.length === 0 || cancelled) return;
      for (const slot of due) shown.add(slot.key);
      await db.ui_state.put({ key: REMINDERS_SHOWN_KEY, value: { date: today, keys: [...shown] } });
      for (const slot of due)
        await showLocalNotification(
          slot.title,
          t('alerts.reminderBody'),
          `kairo-reminder-${slot.key}`,
        );
    };
    const schedule = () => {
      if (cancelled) return;
      window.clearTimeout(timer);
      const next = nextReminderCheck(new Date(), timeZone, rules, owners, eventDays);
      const delay = next.getTime() - Date.now();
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
  }, [held, timeZone, reminders, habits, eventDays, t]);
}
