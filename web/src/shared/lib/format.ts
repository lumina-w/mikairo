import type { components } from '@/shared/api/schema.gen';

export type Unit = components['schemas']['MeasureUnit'];

/**
 * Contract unit to the short symbol key of `common:units`. Yes or no habits
 * have no symbol, and money shows the habit's currency instead.
 */
export const unitSymbolKey: Record<Unit, string | null> = {
  yes_no: null,
  times: 'times',
  minutes: 'min',
  milliliters: 'ml',
  grams: 'g',
  steps: 'steps',
  meters: 'm',
  pages: 'pages',
  words: 'words',
  kilocalories: 'kcal',
  money: null,
};

/** Numbers with the locale's separators (es "1,5" and "1.020", en "1.5" and "1,020"). */
export function formatNumber(value: number, locale: string, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(value);
}

/** A 0 to 1 ratio as a percentage (es "43 %", en "43%"). */
export function formatPercent(ratio: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    ratio,
  );
}

export function toCents(value: number): number {
  return Math.round(value * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/** Sums quantities with two decimals without accumulating float error. */
export function sumDecimal(values: readonly number[]): number {
  return fromCents(values.reduce((total, value) => total + toCents(value), 0));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Minutes as "2 h 10 min" style parts for visual text; screen readers get the long form. */
export function splitMinutes(totalMinutes: number): { hours: number; minutes: number } {
  const rounded = Math.max(0, Math.round(totalMinutes));
  return { hours: Math.floor(rounded / 60), minutes: rounded % 60 };
}

/** Uppercases only the first character (month and weekday names in Spanish are lowercase). */
export function capitalizeFirst(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** A file size in the person's language, such as "2,4 MB" or "830 kB" (decimal units). */
export function formatBytes(bytes: number, locale: string): string {
  const [unit, size] =
    bytes >= 1_000_000
      ? (['megabyte', bytes / 1_000_000] as const)
      : bytes >= 1_000
        ? (['kilobyte', bytes / 1_000] as const)
        : (['byte', bytes] as const);
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(size);
}
