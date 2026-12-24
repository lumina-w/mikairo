import { useId } from 'react';
import { DayDot, type DayDotState } from '@/components/atoms/day-dot/day-dot';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type PeriodCounterPeriod = 'month' | 'week';

/** One day of the week row, in the order of the person's week. */
export interface PeriodCounterDay {
  /**
   * The accessible name of the day, passed by the product in its language: the full day name and
   * its state, such as "Monday, done".
   */
  label: string;
  /** The visible day letter, passed by the product in its language, such as "M". */
  letter: string;
  /** `done`, `scheduled` or `not-scheduled`, drawn by the DayDot. */
  state: DayDotState;
}

/** A week shows its seven days; a month shows a bar of segments and takes no days. */
export type PeriodCounterPeriodProps =
  | {
      /** The seven days of the week, in the order of the person's week. */
      days: PeriodCounterDay[];
      /** `week`: a row of seven day dots; `month`: a bar with one segment per time of the target. */
      period: 'week';
    }
  | {
      /** The seven days of the week, in the order of the person's week. */
      days?: never;
      /** `week`: a row of seven day dots; `month`: a bar with one segment per time of the target. */
      period: 'month';
    };

export type PeriodCounterProps = PeriodCounterPeriodProps & {
  /**
   * The schedule in a few words, shown muted before the count, passed by the product in its
   * language, such as "Weekly · M, W, F".
   */
  caption?: string;
  /** Extra classes for its place in a layout, such as a margin; never to restyle the counter. */
  className?: string;
  /** How many times the habit was done in the period so far. */
  done: number;
  /** The BCP 47 locale the two counts are formatted in with `Intl.NumberFormat`, such as "es-CO". */
  locale: string;
  /**
   * The words after the count, passed by the product in its language, such as "this week": the
   * counter reads "2/3 this week".
   */
  periodLabel: string;
  /** How many times the habit is due in the period; a month draws one segment per time. */
  target: number;
};

/**
 * The progress of a habit due a number of times in a week or a month, such as three times a
 * week: the count, such as "2/3 this week", over a row of seven day dots for a week or a bar of
 * segments for a month. It is a display, never a control: the count says the progress in words,
 * and the dots and segments repeat it.
 */
export function PeriodCounter({
  caption,
  className,
  days,
  done,
  locale,
  period,
  periodLabel,
  target,
}: PeriodCounterProps) {
  const countId = useId();
  const number = new Intl.NumberFormat(locale);
  const segments = Math.max(Math.trunc(target), 1);
  return (
    <div
      data-period={period}
      data-met={done >= target ? '' : undefined}
      className={cn('flex min-w-0 flex-col gap-3.5 text-fg', className)}
    >
      <div className="flex min-w-0 items-center justify-between gap-3">
        {caption ? (
          <Text
            variant="caption"
            tone="muted"
            className="min-w-0 truncate font-(weight:--mk-font-weight-medium)"
          >
            {caption}
          </Text>
        ) : null}
        <Text
          id={countId}
          variant="label"
          className="ms-auto shrink-0 font-(weight:--mk-font-weight-semibold) whitespace-nowrap tabular-nums"
        >
          {number.format(done)}/{number.format(target)} {periodLabel}
        </Text>
      </div>
      {period === 'week' ? (
        <ul aria-labelledby={countId} className="m-0 flex list-none gap-1.5 p-0">
          {days.map((day, index) => (
            <li key={index} className="flex">
              <DayDot label={day.label} letter={day.letter} size="md" state={day.state} />
            </li>
          ))}
        </ul>
      ) : (
        <div aria-hidden="true" className="flex h-(--mk-size-progress-track) gap-1">
          {Array.from({ length: segments }, (_, index) => (
            <span
              key={index}
              data-filled={index < done ? '' : undefined}
              className={cn('flex-1 rounded-full', index < done ? 'bg-success' : 'bg-track')}
            />
          ))}
        </div>
      )}
    </div>
  );
}
