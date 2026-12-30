import type { TFunction } from 'i18next';
import type { Habit } from '@/features/habits/use-habits';

/** How often the habit is due, with its times per period when it has them. */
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
