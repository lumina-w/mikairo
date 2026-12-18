import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type IconButtonShape = 'square' | 'circle';
export type IconButtonVariant = 'ghost' | 'secondary';

/** A disabled icon button always says why, in a tooltip shown on hover and focus. */
export type IconButtonDisabledProps =
  { disabled?: false; disabledReason?: never } | { disabled: true; disabledReason: string };

export type IconButtonProps = Omit<
  ComponentProps<'button'>,
  'aria-label' | 'children' | 'disabled'
> &
  IconButtonDisabledProps &
  IconButtonOwnProps;

interface IconButtonOwnProps {
  /** The accessible name: an icon button has no visible text. */
  'aria-label': string;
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
  disabledReason,
  icon,
  onClick,
  pressed,
  shape = 'square',
  type = 'button',
  variant = 'ghost',
  ...props
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      aria-disabled={disabled || undefined}
      aria-pressed={pressed}
      data-inactive={disabled || undefined}
      className={cn(
        'inline-flex size-tap shrink-0 cursor-pointer items-center justify-center transition-colors duration-micro',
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
  if (!disabled || !disabledReason) return button;
  return <Tooltip content={disabledReason}>{button}</Tooltip>;
}
