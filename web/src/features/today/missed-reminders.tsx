import { Banner, Button } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { PencilLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  EVENT_DAYS_KEY,
  type EventDays,
  missedReminders,
  permissionState,
  REMINDERS_SHOWN_KEY,
  type ShownReminders,
} from '@/features/notifications/local-notifications';
import type { components } from '@/shared/api/schema.gen';
import { todayIn, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

type TodayHabit = components['schemas']['TodayHabit'];

/** Device state: the day whose missed reminders summary the user dismissed. */
export const MISSED_DISMISSED_KEY = 'alert:missed_reminders_dismissed';

interface MissedRemindersProps {
  /** Today's habits; one already logged today drops out of the summary. */
  habits: readonly TodayHabit[];
  timeZone: string | undefined;
  /** Opens the log sheet of the first habit the summary names. */
  onLog: (habit: TodayHabit) => void;
}

/**
 * The summary of today's habit reminders that never fired because the app was closed or hidden
 * past their grace window (`docs/pwa.md`): only with notifications allowed, without the habits
 * already logged today, until the user logs them or dismisses it for the day.
 */
export function MissedReminders({ habits, timeZone, onLog }: MissedRemindersProps) {
  const { t, i18n } = useTranslation('today');
  const state = useLiveQuery(async () => {
    const [reminders, owners, shown, dismissed, eventDays] = await Promise.all([
      db.reminders.toArray(),
      db.habits.toArray(),
      db.ui_state.get(REMINDERS_SHOWN_KEY),
      db.ui_state.get(MISSED_DISMISSED_KEY),
      db.ui_state.get(EVENT_DAYS_KEY),
    ]);
    return {
      reminders,
      owners,
      shown: shown?.value as ShownReminders | undefined,
      dismissed: dismissed?.value as LocalDate | undefined,
      eventDays: (eventDays?.value as EventDays | undefined) ?? null,
    };
  }, []);

  if (!state || !timeZone || permissionState() !== 'granted') return null;
  const now = new Date();
  const today = todayIn(timeZone, now);
  if (state.dismissed === today) return null;
  const shown = new Set(state.shown?.date === today ? state.shown.keys : []);
  const byId = new Map(habits.map((item) => [item.habit.id, item]));
  const missed = [
    ...new Set(
      missedReminders(now, timeZone, state.reminders, state.owners, shown, state.eventDays).map(
        (slot) => slot.habitId,
      ),
    ),
  ].flatMap((id) => {
    const item = byId.get(id);
    return item && item.today.logs_count === 0 ? [item] : [];
  });
  const first = missed[0];
  if (!first) return null;

  const names = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(
    missed.map((item) => item.habit.title),
  );
  return (
    <Banner
      tone="info"
      title={t('missedReminders.title', { count: missed.length })}
      dismissLabel={t('missedReminders.dismiss')}
      onDismiss={() => void db.ui_state.put({ key: MISSED_DISMISSED_KEY, value: today })}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={PencilLine}
          onClick={() => onLog(first)}
        >
          {t('missedReminders.log')}
        </Button>
      }
    >
      {names}
    </Banner>
  );
}
