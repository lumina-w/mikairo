import { ShieldCheck } from 'lucide-react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export type StreakShieldSlotState = 'empty' | 'filled' | 'used';

export interface StreakShieldSlotsProps {
  /**
   * The accessible name of the row, passed by the product in its language with the counts in
   * words, such as "1 of 3 shields" or "1 of 3 shields, 1 used this week". The slots are not
   * read one by one.
   */
  label: string;
  /** The most shields the person can hold: the number of slots drawn, from 1. */
  max: number;
  /** The shields the person holds now, drawn first as gold slots; clamped to `max`. */
  owned: number;
  /**
   * Freezes the person already applied to a failed day of the period, drawn after the owned ones
   * with a shield check mark; clamped to the slots left. 0 by default.
   */
  used?: number;
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(Math.floor(value), low), high);

const slotClasses: Record<StreakShieldSlotState, string> = {
  empty: 'border-(length:--mk-border-width-emphasis) border-dashed border-fg-subtle',
  filled: 'bg-reward',
  used: 'border-(length:--mk-border-width-emphasis) border-reward-border bg-reward-subtle text-reward-text',
};

/**
 * The streak shields of the person as a row of slots, one per shield they can hold: gold for a
 * shield owned, a check mark for one used, a dashed outline for an empty slot. It is an image
 * named by `label`; the product passes the counts in words.
 */
export function StreakShieldSlots({ label, max, owned, used = 0 }: StreakShieldSlotsProps) {
  const total = Math.max(Math.floor(max), 1);
  const filled = clamp(owned, 0, total);
  const spent = clamp(used, 0, total - filled);
  const slots = Array.from({ length: total }, (_, index): StreakShieldSlotState =>
    index < filled ? 'filled' : index < filled + spent ? 'used' : 'empty',
  );
  return (
    <span role="img" aria-label={label} className="inline-flex flex-none items-center gap-1">
      {slots.map((state, index) => (
        <span
          // The slots never reorder: the position is the identity of a slot.
          key={index}
          data-state={state}
          className={cn(
            'inline-flex size-(--mk-size-shield-slot) shrink-0 items-center justify-center rounded-sm',
            slotClasses[state],
          )}
        >
          {state === 'used' ? <Icon icon={ShieldCheck} size="xs" /> : null}
        </span>
      ))}
    </span>
  );
}
