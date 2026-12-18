import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Spinner } from '@/components/atoms/spinner/spinner';
import { cn } from '@/lib/cn';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';

export interface ButtonProps extends ComponentProps<'button'> {
  /** Unavailable but still focusable: sets `aria-disabled` and ignores clicks. */
  disabled?: boolean;
  fullWidth?: boolean;
  leadingIcon?: LucideIcon;
  /** Shows a spinner before the label, keeps the label visible and ignores clicks. */
  loading?: boolean;
  size?: ButtonSize;
  trailingIcon?: LucideIcon;
  variant?: ButtonVariant;
}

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
  fullWidth = false,
  leadingIcon,
  loading = false,
  onClick,
  size = 'md',
  trailingIcon,
  type = 'button',
  variant = 'primary',
  ...props
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={disabled || undefined}
      data-inactive={inactive || undefined}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center gap-inline rounded-control text-style-control font-(weight:--mk-font-weight-semibold) whitespace-nowrap transition-colors duration-micro',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && 'w-full',
        disabled && 'cursor-not-allowed opacity-(--mk-opacity-disabled)',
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
      {loading ? <Spinner size="sm" /> : leadingIcon && <Icon icon={leadingIcon} size="sm" />}
      {children}
      {trailingIcon && <Icon icon={trailingIcon} size="sm" />}
    </button>
  );
}
