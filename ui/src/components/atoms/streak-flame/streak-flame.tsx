import { Flame } from 'lucide-react';
import { cn } from '@/lib/cn';

/** The step of the flame, named by the first streak length it covers: 0, 1, 7, 30 or 90. */
export type StreakFlameTier = '0' | '1' | '7' | '30' | '90';

export interface StreakFlameProps {
  /** The current streak length in days; 0 or less shows the unlit flame. */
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
}

const tierOf = (count: number): StreakFlameTier => {
  if (count >= 90) return '90';
  if (count >= 30) return '30';
  if (count >= 7) return '7';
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
 * The streak of a habit: a flame and the number of days, grown in steps at 7, 30 and 90 days and
 * unlit at 0. It is an image named by `label`; the product passes the words and the count.
 */
export function StreakFlame({ count, grow = false, label, locale }: StreakFlameProps) {
  const tier = tierOf(count);
  const classes = tierClasses[tier];
  return (
    <span
      role="img"
      aria-label={label}
      data-tier={tier}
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
      </span>
    </span>
  );
}
