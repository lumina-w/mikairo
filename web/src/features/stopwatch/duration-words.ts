import type { TFunction } from 'i18next';

/** The elapsed time in words for assistive technology, such as "12 minutos 5 segundos". */
export function durationWords(seconds: number, t: TFunction<'stopwatch'>): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  return [
    hours ? t('elapsed.hours', { count: hours }) : null,
    hours || minutes ? t('elapsed.minutes', { count: minutes }) : null,
    t('elapsed.seconds', { count: rest }),
  ]
    .filter(Boolean)
    .join(' ');
}
