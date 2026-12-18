import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';

/** Filled and outlined buttons always lead with an icon; the ghost variants never carry one. */
export type ButtonIconProps =
  | { icon: LucideIcon; variant?: 'primary' | 'secondary' | 'danger' }
  | { icon?: never; variant: 'ghost' | 'dangerGhost' };

/** A disabled button always says why, in a tooltip shown on hover and focus. */
export type ButtonDisabledProps =
  { disabled?: false; disabledReason?: never } | { disabled: true; disabledReason: string };

/**
 * A loading button shows a spinner in place of the icon, keeps its label, is disabled until the
 * action ends and says what is running in a tooltip.
 */
export type ButtonLoadingProps =
  { loading?: false; loadingReason?: never } | { loading: true; loadingReason: string };

export type ButtonProps = Omit<ComponentProps<'button'>, 'disabled'> &
  ButtonIconProps &
  ButtonDisabledProps &
  ButtonLoadingProps & {
    fullWidth?: boolean;
    size?: ButtonSize;
  };

const variantClasses: Record<ButtonVariant, string> = {
  danger:
    'bg-danger-strong text-on-danger not-data-inactive:hover:bg-danger-hover not-data-inactive:active:bg-danger-hover',
  dangerGhost:
    'bg-transparent text-danger-text not-data-inactive:hover:bg-danger-subtle not-data-inactive:active:bg-danger-subtle',
  ghost:
    'bg-transparent text-action-text not-data-inactive:hover:bg-action-subtle not-data-inactive:active:bg-action-subtle',
  primary:
    'bg-action text-on-action not-data-inactive:hover:bg-action-hover not-data-inactive:active:bg-action-hover',
  secondary:
    'border border-border-control bg-surface text-fg not-data-inactive:hover:bg-surface-sunken not-data-inactive:active:bg-surface-sunken',
};

const sizeClasses: Record<ButtonSize, string> = {
  // The small size keeps a 44 px hit area around its 36 px box.
  sm: "h-control-sm px-3 before:absolute before:inset-x-0 before:top-1/2 before:h-tap before:-translate-y-1/2 before:content-['']",
  md: 'h-control-md px-4',
  lg: 'h-control-lg px-5',
};

export function Button({
  children,
  className,
  disabled = false,
  disabledReason,
  fullWidth = false,
  icon,
  loading = false,
  loadingReason,
  onClick,
  size = 'md',
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  const inactive = disabled || loading;
  const ghost = variant === 'ghost' || variant === 'dangerGhost';
  const button = (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={inactive || undefined}
      data-inactive={inactive || undefined}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-inline rounded-control text-style-control font-(weight:--mk-font-weight-semibold) whitespace-nowrap transition-control not-data-inactive:active:scale-[0.97]',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        inactive && 'opacity-(--mk-opacity-disabled)',
        disabled && 'cursor-not-allowed',
        loading && 'cursor-progress',
        className,
      )}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (inactive) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...props}
    >
      {loading ? <Spinner size="sm" /> : !ghost && icon && <Icon icon={icon} size="sm" />}
      {children}
    </button>
  );
  const reason = disabled ? disabledReason : loading ? loadingReason : undefined;
  if (!reason) return button;
  return (
    <Tooltip content={reason} className={fullWidth ? 'w-full' : undefined}>
      {button}
    </Tooltip>
  );
}
