import { z } from 'zod';
import type { components } from '@/shared/api/schema.gen';

type HabitCreate = components['schemas']['HabitCreate'];

/** Title limit of the design (the contract accepts up to 60, so 40 is always valid). */
export const TITLE_MAX = 40;

/** Contract limits of the presentation fields (`Enums.limits`); the defaults are the contract values. */
export interface HabitFormLimits {
  checkinLabelMax: number;
  quickAddsMax: number;
}
export const DEFAULT_LIMITS: HabitFormLimits = { checkinLabelMax: 24, quickAddsMax: 4 };
/** Largest quick add the contract accepts (`maximum: 99999999.99`). */
export const QUICK_ADD_MAX_VALUE = 99999999.99;

/** True when a quick add value fits the contract: > 0, two decimals at most, within the maximum. */
export function isValidQuickAdd(value: number | null): value is number {
  return (
    value !== null &&
    value > 0 &&
    value <= QUICK_ADD_MAX_VALUE &&
    Math.abs(Math.round(value * 100) - value * 100) < 1e-6
  );
}

/** Check-in labels apply to `check` habits with several check-ins a day (the segments of Today). */
export function usesCheckinLabels(
  values: Pick<HabitFormValues, 'kind' | 'unit' | 'checkins_per_day'>,
) {
  return values.kind === 'positive' && values.unit === 'check' && values.checkins_per_day > 1;
}

/** Quick adds apply to positive habits measured in a quantity (the stepper of Today). */
export function usesQuickAdds(values: Pick<HabitFormValues, 'kind' | 'unit'>) {
  return values.kind === 'positive' && values.unit !== 'check';
}

/**
 * Labels as the contract takes them: trimmed, one per check-in, trailing
 * blanks dropped and a blank in between named by its number (the fallback
 * Today shows anyway); null when none is set.
 */
export function normalizeCheckinLabels(labels: string[], count: number): string[] | null {
  const trimmed = labels.slice(0, count).map((label) => label.trim());
  while (trimmed.length > 0 && trimmed[trimmed.length - 1] === '') trimmed.pop();
  if (trimmed.length === 0) return null;
  return trimmed.map((label, index) => label || String(index + 1));
}

export function makeHabitFormSchema(limits: HabitFormLimits = DEFAULT_LIMITS) {
  return z
    .object({
      kind: z.enum(['positive', 'negative']),
      title: z.string().trim().min(1, 'titleRequired').max(TITLE_MAX, 'titleTooLong'),
      description: z.string().max(500),
      category: z.string(),
      link_type: z.enum(['free', 'calendar']),
      calendar_series: z.string(),
      unit: z.enum(['check', 'times', 'minutes', 'hours', 'liters', 'milliliters', 'grams']),
      minimum: z.number().nullable(),
      target: z.number().nullable(),
      frequency: z.enum(['daily', 'weekly', 'monthly']),
      schedule_days: z.array(z.number().int().min(1).max(7)),
      times_per_period: z.number().int().min(1).max(31),
      checkins_per_day: z.number().int().min(1).max(10),
      checkin_labels: z.array(z.string().max(limits.checkinLabelMax, 'labelTooLong')).max(10),
      quick_adds: z.array(z.number()).max(limits.quickAddsMax, 'quickAddsTooMany'),
      reminders: z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)),
    })
    .superRefine((value, ctx) => {
      if (value.kind === 'positive') {
        if (value.minimum === null || value.minimum <= 0)
          ctx.addIssue({ code: 'custom', path: ['minimum'], message: 'minRequired' });
        if (value.target !== null && value.minimum !== null && value.target < value.minimum)
          ctx.addIssue({ code: 'custom', path: ['target'], message: 'goalBelowMin' });
      }
      if (value.frequency === 'daily' && value.schedule_days.length === 0)
        ctx.addIssue({ code: 'custom', path: ['schedule_days'], message: 'daysRequired' });
      if (value.link_type === 'calendar' && !value.calendar_series)
        ctx.addIssue({ code: 'custom', path: ['calendar_series'], message: 'blockRequired' });
      if (value.frequency !== 'daily' && value.frequency === 'weekly' && value.times_per_period > 7)
        ctx.addIssue({ code: 'custom', path: ['times_per_period'], message: 'invalidNumber' });
      if (usesQuickAdds(value)) {
        if (
          value.quick_adds.some((amount) => !isValidQuickAdd(amount)) ||
          new Set(value.quick_adds).size !== value.quick_adds.length
        )
          ctx.addIssue({ code: 'custom', path: ['quick_adds'], message: 'quickAddInvalid' });
      }
    });
}

export const habitFormSchema = makeHabitFormSchema();

export type HabitFormValues = z.infer<typeof habitFormSchema>;

export const habitFormDefaults: HabitFormValues = {
  kind: 'positive',
  title: '',
  description: '',
  category: '',
  link_type: 'free',
  calendar_series: '',
  unit: 'times',
  minimum: 1,
  target: null,
  frequency: 'daily',
  schedule_days: [1, 2, 3, 4, 5, 6, 7],
  times_per_period: 3,
  checkins_per_day: 1,
  checkin_labels: [],
  quick_adds: [],
  reminders: [],
};

/**
 * Form values to the contract body (R3, R4, R6 shapes). `keep_logging` is not
 * part of the form: it is set on the Archive (R8) and sent as `true` on create.
 */
export function toHabitBody(
  values: HabitFormValues,
): Omit<HabitCreate, 'reminders' | 'keep_logging'> {
  const negative = values.kind === 'negative';
  const everyDay = values.schedule_days.length === 7;
  return {
    kind: values.kind,
    title: values.title.trim(),
    description: values.description.trim() || null,
    category: values.category || null,
    link_type: values.link_type,
    calendar_series: values.link_type === 'calendar' ? values.calendar_series : null,
    unit: negative ? 'check' : values.unit,
    minimum: negative ? null : values.minimum,
    target: negative ? null : (values.target ?? values.minimum),
    frequency: values.frequency,
    schedule_days: values.frequency === 'daily' && !everyDay ? values.schedule_days : null,
    times_per_period: !negative && values.frequency !== 'daily' ? values.times_per_period : null,
    checkins_per_day: !negative && values.unit === 'check' ? values.checkins_per_day : 1,
    checkin_labels: usesCheckinLabels(values)
      ? normalizeCheckinLabels(values.checkin_labels, values.checkins_per_day)
      : null,
    quick_adds: usesQuickAdds(values) && values.quick_adds.length > 0 ? values.quick_adds : null,
  };
}

export function fromHabit(
  habit: components['schemas']['Habit'],
  reminders: string[],
): HabitFormValues {
  return {
    kind: habit.kind,
    title: habit.title,
    description: habit.description ?? '',
    category: habit.category ?? '',
    link_type: habit.link_type,
    calendar_series: habit.calendar_series ?? '',
    unit: habit.unit,
    minimum: habit.minimum ?? null,
    target: habit.target ?? null,
    frequency: habit.frequency,
    schedule_days: habit.schedule_days ?? [1, 2, 3, 4, 5, 6, 7],
    times_per_period: habit.times_per_period ?? 3,
    checkins_per_day: habit.checkins_per_day,
    checkin_labels: habit.checkin_labels ?? [],
    quick_adds: habit.quick_adds ?? [],
    reminders,
  };
}
