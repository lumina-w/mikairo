import type { TFunction } from 'i18next';
import { CalendarClock, CircleCheck, Gauge, type LucideIcon, Repeat, Timer } from 'lucide-react';
import type { TodayHabit } from '@/features/today/use-today';

type HabitSummary = TodayHabit['habit'];
export type HabitMeasure = 'yesNo' | 'amount' | 'severalTimes' | 'time' | 'calendar';

const icons: Record<HabitMeasure, LucideIcon> = {
  yesNo: CircleCheck,
  amount: Gauge,
  severalTimes: Repeat,
  time: Timer,
  calendar: CalendarClock,
};

/** How a habit is measured, in the five names the owner approved (flow 08, 30-12-2026). */
export function measureOf(
  habit: Pick<HabitSummary, 'link_type' | 'serving' | 'unit'>,
): HabitMeasure {
  if (habit.link_type === 'calendar') return 'calendar';
  if (habit.unit === 'yes_no') return 'yesNo';
  if (habit.unit === 'minutes') return 'time';
  return habit.serving ? 'severalTimes' : 'amount';
}

function frequencyOf(habit: HabitSummary, t: TFunction): string {
  if (habit.follows_calendar) return t('habitForm:create.frequency.byEvent');
  // A day cached before the contract had the times shows the frequency alone.
  const count = habit.times_per_period;
  if (count && habit.frequency === 'weekly') return t('today:kind.timesAWeek', { count });
  if (count && habit.frequency === 'monthly') return t('today:kind.timesAMonth', { count });
  return t(`habitForm:create.frequency.${habit.frequency}`);
}

/** The chip of the card with the kind of habit, and how often it is due. */
export function kindOf(habit: HabitSummary, t: TFunction) {
  const measure = measureOf(habit);
  return {
    label: t(`today:kind.${measure}`),
    icon: icons[measure],
    frequency: frequencyOf(habit, t),
  };
}
