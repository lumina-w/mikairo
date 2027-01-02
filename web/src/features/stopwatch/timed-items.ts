import type { Branch } from '@/features/habits/habit-list/habit-groups';
import type { TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import type { LocalDate } from '@/shared/lib/dates';

type Habit = components['schemas']['Habit'];

/**
 * A habit as Today draws it, for one Today does not bring: it starts later, or Today has not
 * loaded and the device is offline. It has no progress yet.
 */
export function withoutProgress(
  habit: Habit,
  branch: Branch | undefined,
  day: LocalDate,
): TodayHabit {
  return {
    habit: {
      id: habit.id,
      title: habit.title,
      kind: habit.kind,
      subcategory: habit.subcategory,
      category: branch?.category.key ?? '',
      // Until the tree loads the area is unknown: the card is slate and goes under no heading.
      area: (branch?.area.key ?? '') as TodayHabit['habit']['area'],
      label: habit.label,
      unit: habit.unit,
      frequency: habit.frequency,
      link_type: habit.link_type,
      status: habit.status,
      calendar_link_broken: habit.calendar_link_broken,
      currency: habit.currency,
      extra_unit: habit.extra_unit,
      repeatable: habit.repeatable,
      serving: habit.serving,
      moments: habit.moments,
      times_per_period: habit.times_per_period,
      follows_calendar: habit.follows_calendar,
      start_date: habit.start_date,
    },
    is_due_today: false,
    priority: 0,
    period: {
      horizon: 'day',
      period_start: day,
      period_end: day,
      total_value: 0,
      minimum: habit.minimum,
      target: habit.target,
      due_occurrences: 0,
      met_occurrences: 0,
      met_minimum: false,
      met_target: false,
      at_risk: false,
    },
    today: { total_value: 0, logs_count: 0, day_state: null, focused_minutes: null },
    streak: { current: 0, best: 0 },
    routine: null,
    calendar_block: null,
  };
}
