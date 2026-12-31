import { Ban, Check, CheckCheck, Plus, Shield, X, type LucideIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export type StatusControlStatus =
  'goal-met' | 'in-progress' | 'min-met' | 'missed' | 'over-limit' | 'pending' | 'protected';

export type StatusControlSize = 'sm' | 'md';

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
  /**
   * The circle: `md` 44 px, the touch target, or `sm` 24 px for a static mark such as one of a
   * legend; never `sm` with `onClick`.
   */
  size?: StatusControlSize;
  /**
   * The status of the habit today; it picks the fill, the ring and the icon. `missed` is a habit to
   * build not done; `over-limit` is a habit to quit over its limit, or relapsed.
   */
  status: StatusControlStatus;
}

const statusClasses: Record<StatusControlStatus, string> = {
  'goal-met': 'bg-achievement text-on-achievement',
  'in-progress':
    'border-(length:--mk-border-width-strong) border-action bg-transparent text-action-text',
  'min-met': 'bg-success text-on-success',
  missed: 'bg-danger-subtle text-danger-text',
  'over-limit': 'bg-danger-subtle text-danger-text',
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
  missed: X,
  'over-limit': Ban,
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
  size = 'md',
  status,
}: StatusControlProps) {
  const Glyph = statusIcons[status];
  const classes = cn(
    'inline-flex shrink-0 items-center justify-center rounded-full',
    size === 'sm' ? 'size-6' : 'size-tap',
    statusClasses[status],
    celebrate && 'animate-check-pop',
  );
  // The 22 px glyph sits between the Icon sizes, so it is drawn here with the Icon stroke.
  const glyph = Glyph ? (
    <Glyph
      aria-hidden
      focusable="false"
      strokeWidth={1.75}
      className={cn(
        'shrink-0',
        size === 'sm' ? 'size-3.5' : 'size-(--mk-size-icon-status-control)',
      )}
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
