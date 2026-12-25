import { cn } from '@/lib/cn';

export interface CycleDotsProps {
  /** The work cycles already finished, from 0 to `total`; a fraction is dropped. */
  completed: number;
  /**
   * The accessible name, passed by the product in its language, such as "Cycle 2 of 4". The dots
   * are only seen.
   */
  label: string;
  /** The work cycles of the session, at least 1, such as the 4 of a Pomodoro preset. */
  total: number;
}

export type CycleDotState = 'current' | 'done' | 'upcoming';

const stateClasses: Record<CycleDotState, string> = {
  current: 'border-(length:--mk-border-width-emphasis) border-action',
  done: 'border-(length:--mk-border-width-emphasis) border-action bg-action',
  upcoming: 'border border-border-control',
};

/**
 * The work cycles of a focus session, one dot each: filled once finished, ringed in `action` for
 * the cycle under way and thinly ringed for those still to come. It is an image named by `label`,
 * so the count never rests on the dots alone.
 */
export function CycleDots({ completed, label, total }: CycleDotsProps) {
  const cycles = Math.max(1, Math.trunc(total));
  const done = Math.min(cycles, Math.max(0, Math.trunc(completed)));
  return (
    <span role="img" aria-label={label} className="inline-flex flex-none items-center gap-2">
      {Array.from({ length: cycles }, (_, index) => {
        const state: CycleDotState =
          index < done ? 'done' : index === done ? 'current' : 'upcoming';
        return (
          <span
            key={index}
            data-state={state}
            className={cn('size-(--mk-size-indicator-dot) rounded-full', stateClasses[state])}
          />
        );
      })}
    </span>
  );
}
