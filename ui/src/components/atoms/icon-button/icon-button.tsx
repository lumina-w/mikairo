import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { cn } from '@/lib/cn';

export type IconButtonShape = 'square' | 'circle';
export type IconButtonVariant = 'ghost' | 'secondary';

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label' | 'children'> {
  /** The accessible name: an icon button has no visible text. */
  'aria-label': string;
  /** Unavailable but still focusable: sets `aria-disabled` and ignores clicks. */
  disabled?: boolean;
  icon: LucideIcon;
  /** Makes it a toggle: sets `aria-pressed`. Leave it out for a plain action. */
  pressed?: boolean;
  shape?: IconButtonShape;
  variant?: IconButtonVariant;
}

const variantClasses: Record<IconButtonVariant, string> = {
  ghost:
    'bg-transparent text-fg-muted not-data-inactive:hover:bg-surface-sunken not-data-inactive:hover:text-fg not-data-inactive:active:bg-surface-sunken',
  secondary:
    'border border-border-control bg-surface text-fg not-data-inactive:hover:bg-surface-sunken not-data-inactive:active:bg-surface-sunken',
};

export function IconButton({
  className,
  disabled = false,
  icon,
  onClick,
  pressed,
  shape = 'square',
  type = 'button',
  variant = 'ghost',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-disabled={disabled || undefined}
      aria-pressed={pressed}
      data-inactive={disabled || undefined}
      className={cn(
        'inline-flex size-tap shrink-0 items-center justify-center transition-colors duration-micro',
        shape === 'circle' ? 'rounded-full' : 'rounded-control',
        variantClasses[variant],
        pressed && 'bg-action-subtle text-action-text',
        disabled && 'cursor-not-allowed opacity-(--mk-opacity-disabled)',
        className,
      )}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...props}
    >
      <Icon icon={icon} />
    </button>
  );
}
