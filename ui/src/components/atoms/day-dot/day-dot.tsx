import { cn } from '@/lib/cn';

export type DayDotSize = 'md' | 'sm';
export type DayDotState = 'done' | 'not-scheduled' | 'scheduled';

export interface DayDotProps {
  /**
   * The accessible name, passed by the product in its language: the full day name and its state,
   * such as "Monday, done". The letter alone is hidden from assistive technology.
   */
  label: string;
  /** The visible day letter, passed by the product in its language, such as "M". */
  letter: string;
  /**
   * The dot size: `sm` (28 px) in the period row of a HabitCard, `md` (36 px) in a standalone
   * PeriodCounter; `sm` by default.
   */
  size?: DayDotSize;
  /**
   * The state of the day: `done` is filled with `action`, the fill of a primary Button, `scheduled` has a ring and
   * `not-scheduled` shows only a muted letter.
   */
  state: DayDotState;
}

const stateClasses: Record<DayDotState, string> = {
  done: 'border-transparent bg-action text-on-action',
  'not-scheduled': 'border-transparent text-fg-subtle',
  scheduled: 'border-fg-subtle text-fg',
};

const sizeClasses: Record<DayDotSize, string> = {
  md: 'size-(--mk-size-day-dot-lg) text-xs',
  sm: 'size-(--mk-size-day-dot) text-2xs',
};

/**
 * One day of the period row of a HabitCard: a round dot with the day letter, filled once done,
 * ringed when scheduled and plain when not. It is a display, never a control: its `label` says
 * the day and its state, so the state never rests on colour alone.
 */
export function DayDot({ label, letter, size = 'sm', state }: DayDotProps) {
  return (
    <span
      role="img"
      aria-label={label}
      data-state={state}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full border-(length:--mk-border-width-emphasis) leading-none font-(weight:--mk-font-weight-semibold)',
        sizeClasses[size],
        stateClasses[state],
      )}
    >
      <span aria-hidden="true">{letter}</span>
    </span>
  );
}
