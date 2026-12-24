import { Check, CheckCheck, Minus, Plus, Shield, type LucideIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export type StatusControlStatus =
  'goal-met' | 'in-progress' | 'min-met' | 'missed' | 'pending' | 'protected';

export interface StatusControlProps {
  /**
   * Plays the `check-pop` scale once each time it turns on (or on mount when set), when a log has
   * just reached the minimum or the goal. Under reduced motion it is a fade.
   */
  celebrate?: boolean;
  /**
   * The accessible name, passed by the product in its language. As a button it names the action,
   * such as "Reading done"; as a display it names the habit and its status, such as
   * "Reading: minimum met".
   */
  label: string;
  /**
   * Makes it a button that runs on the pointer, Enter and Space. Left out, the control is a static
   * display of the status, with the `img` role and no focus stop.
   */
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Makes the button a toggle: sets `aria-pressed`, `true` once done. Pass it for a check habit,
   * whose control toggles done; leave it out when a press logs a step. Ignored without `onClick`.
   */
  pressed?: boolean;
  /** The status of the habit today; it picks the fill, the ring and the icon. */
  status: StatusControlStatus;
}

const statusClasses: Record<StatusControlStatus, string> = {
  'goal-met': 'bg-achievement text-on-achievement',
  'in-progress':
    'border-(length:--mk-border-width-strong) border-action bg-transparent text-action-text',
  'min-met': 'bg-success text-on-success',
  missed: 'bg-surface-sunken text-fg-muted',
  pending:
    'border-(length:--mk-border-width-strong) border-border-control bg-transparent text-fg-subtle',
  protected: 'bg-reward-subtle text-reward-text',
};

// Only the two open states change under the pointer; a filled status keeps its fill.
const hoverClasses: Partial<Record<StatusControlStatus, string>> = {
  'in-progress': 'hover:bg-action-subtle',
  pending: 'hover:border-fg-subtle',
};

const statusIcons: Record<StatusControlStatus, LucideIcon | null> = {
  'goal-met': CheckCheck,
  'in-progress': Plus,
  'min-met': Check,
  missed: Minus,
  pending: null,
  protected: Shield,
};

/**
 * The round status control of a HabitCard: a 44 px circle whose fill, ring and icon show the
 * status of the habit today. With `onClick` it is a button, a toggle when `pressed` is set; without
 * it, a static display of the status.
 */
export function StatusControl({
  celebrate = false,
  label,
  onClick,
  pressed,
  status,
}: StatusControlProps) {
  const Glyph = statusIcons[status];
  const classes = cn(
    'inline-flex size-tap shrink-0 items-center justify-center rounded-full',
    statusClasses[status],
    celebrate && 'animate-check-pop',
  );
  // The 22 px glyph sits between the Icon sizes, so it is drawn here with the Icon stroke.
  const glyph = Glyph ? (
    <Glyph
      aria-hidden
      focusable="false"
      strokeWidth={1.75}
      className="size-(--mk-size-icon-status-control) shrink-0"
    />
  ) : null;

  if (!onClick)
    return (
      <span role="img" aria-label={label} data-status={status} className={classes}>
        {glyph}
      </span>
    );

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      data-status={status}
      className={cn(
        classes,
        'cursor-pointer transition-control active:scale-[0.94]',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        hoverClasses[status],
      )}
      onClick={onClick}
    >
      {glyph}
    </button>
  );
}
