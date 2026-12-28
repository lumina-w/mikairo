import { Flame } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * The step of the flame, named by the first streak length in days it covers: 0, 1, 7, 30 or 90. A
 * streak in weeks or months reaches the same steps at its own thresholds.
 */
export type StreakFlameTier = '0' | '1' | '7' | '30' | '90';

/** The frequency unit the streak counts: days for daily habits, weeks or months for the rest. */
export type StreakFlameUnit = 'days' | 'months' | 'weeks';

export interface StreakFlameProps {
  /** The current streak length in `unit`; 0 or less shows the unlit flame. */
  count: number;
  /**
   * Plays the `flame-grow` entrance once, when the streak has just grown, such as right after the
   * minimum is met. Reduced motion turns it into a short fade.
   */
  grow?: boolean;
  /**
   * The accessible name of the streak, passed by the product in its language with the number in
   * words, such as "14 day streak". The visible number is not read on its own.
   */
  label: string;
  /** The BCP 47 locale that formats the number, such as "es-CO"; the browser locale by default. */
  locale?: string;
  /**
   * What `count` counts, from the habit's frequency: `days` (the default) for daily habits, `weeks`
   * for weekly and biweekly ones, `months` for monthly and quarterly ones. It sets where the flame
   * grows, at the milestone thresholds of that unit.
   */
  unit?: StreakFlameUnit;
  /**
   * The unit in words after the number, such as "months", where nothing near the flame says what
   * it counts; short, since the full sentence is `label`.
   */
  unitLabel?: string;
}

/** Where the flame reaches the 7, 30 and 90 day steps in each unit: the milestone ladder of R9. */
const thresholds: Record<StreakFlameUnit, readonly [number, number, number]> = {
  days: [7, 30, 90],
  weeks: [4, 12, 26],
  months: [3, 6, 12],
};

const tierOf = (count: number, unit: StreakFlameUnit): StreakFlameTier => {
  const [pill, large, largest] = thresholds[unit];
  if (count >= largest) return '90';
  if (count >= large) return '30';
  if (count >= pill) return '7';
  if (count >= 1) return '1';
  return '0';
};

const tierClasses: Record<StreakFlameTier, { box: string; icon: string; number: string }> = {
  '0': {
    box: 'pr-2 pl-1.5 text-fg-subtle',
    icon: 'size-(--mk-size-icon-streak-sm)',
    number: 'text-caption',
  },
  '1': {
    box: 'pr-2 pl-1.5 text-streak-text',
    icon: 'size-(--mk-size-icon-streak-sm) text-streak',
    number: 'text-caption',
  },
  '7': {
    box: 'bg-streak-subtle py-1 pr-2.5 pl-2 text-streak-text',
    icon: 'size-(--mk-size-icon-sm) text-streak',
    number: 'text-caption',
  },
  '30': {
    box: 'bg-streak-subtle py-1.5 pr-3 pl-2.5 text-streak-text',
    icon: 'size-(--mk-size-icon-md) text-streak',
    number: 'text-base',
  },
  '90': {
    box: 'bg-streak-subtle py-2 pr-3.5 pl-3 text-streak-text',
    icon: 'size-(--mk-size-icon-streak-lg) text-streak',
    number: 'text-xl',
  },
};

/**
 * The streak of a habit: a flame and the number of periods, grown in steps at 7, 30 and 90 days
 * (4, 12 and 26 weeks; 3, 6 and 12 months) and unlit at 0. It is an image named by `label`; the
 * product passes the words, the count and its unit.
 */
export function StreakFlame({
  count,
  grow = false,
  label,
  locale,
  unit = 'days',
  unitLabel,
}: StreakFlameProps) {
  const tier = tierOf(count, unit);
  const classes = tierClasses[tier];
  return (
    <span
      role="img"
      aria-label={label}
      data-tier={tier}
      data-unit={unit}
      className={cn(
        'inline-flex flex-none items-center gap-1 rounded-full font-(weight:--mk-font-weight-semibold) whitespace-nowrap tabular-nums',
        classes.box,
        grow && 'animate-flame-grow',
      )}
    >
      <Flame
        aria-hidden
        focusable="false"
        strokeWidth={1.75}
        className={cn('shrink-0', classes.icon)}
      />
      <span className={classes.number}>
        {new Intl.NumberFormat(locale).format(Math.max(count, 0))}
        {unitLabel && ` ${unitLabel}`}
      </span>
    </span>
  );
}
