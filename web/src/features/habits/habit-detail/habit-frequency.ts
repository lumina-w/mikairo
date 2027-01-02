import type { TFunction } from 'i18next';
import type { Habit } from '@/features/habits/use-habits';

/** How often a habit with a chosen frequency is due, with its times per period when it has them. */
export function frequencyText(
  config: { frequency: Habit['frequency']; times_per_period: number | null },
  t: TFunction,
): string {
  return [
    t(`habitForm:create.frequency.${config.frequency}`),
    config.times_per_period
      ? t('habitForm:create.frequency.timesValue', { count: config.times_per_period })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** When a habit is due: by its frequency, or by the events of its series (R14). */
export function habitFrequencyText(
  config: Parameters<typeof frequencyText>[0] & { follows_calendar: boolean },
  t: TFunction,
): string {
  return config.follows_calendar
    ? t('habitForm:create.frequency.byEvent')
    : frequencyText(config, t);
}
