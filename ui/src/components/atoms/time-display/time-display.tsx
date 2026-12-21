import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type TimeDisplayFont = 'sans' | 'mono';
export type TimeDisplayFormat = 'auto' | 'mm:ss' | 'h:mm:ss';
export type TimeDisplayRounding = 'floor' | 'ceil';
export type TimeDisplaySize = 'sm' | 'md' | 'lg' | 'xl';
export type TimeDisplayUnit = 'ms' | 's';

/**
 * A plain display is read once with the text around it; a `timer` region is a live clock whose
 * announcements stay off unless `live` is `polite`.
 */
export type TimeDisplayTimerProps =
  | {
      /**
       * Exposes the display as a `role="timer"` region, for the clock of a running session. Its
       * announcements are off by default; see `live`.
       */
      timer?: false;
      /**
       * How a `timer` announces a new `label`: `off` (the default) leaves it to be read on
       * demand, `polite` reads it when the person is idle. Only with `timer`.
       */
      live?: never;
    }
  | {
      /**
       * Exposes the display as a `role="timer"` region, for the clock of a running session. Its
       * announcements are off by default; see `live`.
       */
      timer: true;
      /**
       * How a `timer` announces a new `label`: `off` (the default) leaves it to be read on
       * demand, `polite` reads it when the person is idle. Only with `timer`.
       */
      live?: 'off' | 'polite';
    };

export type TimeDisplayProps = TimeDisplayTimerProps & {
  /** The digits' face: `sans` (Inter) by default, or `mono` (JetBrains Mono). */
  font?: TimeDisplayFont;
  /**
   * How the duration is laid out: `mm:ss`, `h:mm:ss`, or `auto` (the default), which adds the
   * hours from one hour on. `mm:ss` keeps counting minutes past 59.
   */
  format?: TimeDisplayFormat;
  /**
   * The duration in words for assistive technology, passed by the product in its language, such
   * as "31 minutes 18 seconds left"; the digits themselves are hidden from it.
   */
  label: string;
  /** The BCP 47 locale the digits are formatted in, such as "es-CO"; the runtime's by default. */
  locale?: string;
  /**
   * How a fraction of a second is shown: `floor` (the default) for a stopwatch, `ceil` for a
   * countdown, so the last second reads 00:01 until it is over.
   */
  rounding?: TimeDisplayRounding;
  /**
   * The digit size: `sm` (`xl`, 20 px) in the mini timer, `md` (`kpi`, 28 px) in a summary, `lg`
   * (`timer-mobile`, 60 px) and `xl` (`timer-desktop`, 88 px) in the focus timer; `lg` by default.
   */
  size?: TimeDisplaySize;
  /** The unit of `value`: `s` (seconds, the default) or `ms` (milliseconds). */
  unit?: TimeDisplayUnit;
  /** The duration to show, in `unit`; negative values show as zero. The display never counts. */
  value: number;
};

const sizeClasses: Record<TimeDisplaySize, string> = {
  sm: 'text-xl',
  md: 'text-kpi',
  lg: 'text-timer',
  xl: 'text-timer-lg',
};

const fontClasses: Record<TimeDisplayFont, string> = {
  mono: 'font-mono',
  sans: 'font-sans',
};

/** Whole seconds of a duration, never negative. */
function toSeconds(value: number, unit: TimeDisplayUnit, rounding: TimeDisplayRounding) {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const seconds = unit === 'ms' ? value / 1000 : value;
  return rounding === 'ceil' ? Math.ceil(seconds) : Math.floor(seconds);
}

/** The duration as `mm:ss` or `h:mm:ss`, its digits in the locale's numbering system. */
function formatDuration(totalSeconds: number, format: TimeDisplayFormat, locale?: string) {
  const pad = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false });
  const plain = new Intl.NumberFormat(locale, { useGrouping: false });
  const seconds = totalSeconds % 60;
  const withHours = format === 'h:mm:ss' || (format === 'auto' && totalSeconds >= 3600);
  if (!withHours) return `${pad.format(Math.floor(totalSeconds / 60))}:${pad.format(seconds)}`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  return `${plain.format(hours)}:${pad.format(minutes)}:${pad.format(seconds)}`;
}

/**
 * Large tabular digits of a duration, such as the time left in a focus phase or a stopwatch. The
 * product passes the duration and its words; the display formats the digits and never counts.
 */
export function TimeDisplay({
  font = 'sans',
  format = 'auto',
  label,
  live,
  locale,
  rounding = 'floor',
  size = 'lg',
  timer,
  unit = 's',
  value,
}: TimeDisplayProps) {
  const digits = formatDuration(toSeconds(value, unit, rounding), format, locale);
  return (
    <span
      role={timer ? 'timer' : undefined}
      aria-live={timer ? (live ?? 'off') : undefined}
      aria-atomic={timer ? true : undefined}
      data-size={size}
      className={cn(
        'inline-block font-(weight:--mk-font-weight-semibold) whitespace-nowrap text-fg tabular-nums',
        sizeClasses[size],
        fontClasses[font],
      )}
    >
      <span aria-hidden="true">{digits}</span>
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  );
}
