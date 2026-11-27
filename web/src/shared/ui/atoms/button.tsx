import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerGhost' | 'ember';
export type ButtonSize = 40 | 44 | 48 | 52;

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-on hover:bg-primary-hover',
  secondary: 'border border-border bg-surface text-ink hover:bg-sunken',
  /** Outline with primary text: upcoming block, secondary call to action. */
  outline: 'border border-border bg-surface text-primary-text hover:bg-primary-soft',
  ghost: 'text-primary-text hover:bg-primary-soft hover:text-primary-soft-text',
  danger: 'bg-danger-strong text-white hover:bg-danger',
  dangerGhost: 'border border-danger-text text-danger-text hover:bg-danger-soft',
  /** Running focus session (Ember is focus). */
  ember: 'bg-ember-soft text-ember-text hover:brightness-95',
};

const sizes: Record<ButtonSize, string> = {
  40: 'min-h-10 px-3.5 text-caption',
  44: 'min-h-11 px-4 text-sm',
  48: 'min-h-12 px-5 text-md',
  52: 'min-h-13 px-6 text-base',
};

/** Shared focus ring for controls on colored backgrounds (accessibility spec: double ring). */
export const focusRing =
  'focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--k-bg),0_0_0_4px_var(--k-primary)]';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconEnd?: ReactNode;
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
  alignEnd?: boolean;
}

/**
 * Button of the design (Buttons table). Disabled buttons use `aria-disabled`
 * so they stay focusable and the caller can explain why; `onClick` is not
 * fired while disabled or loading.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 44,
    icon,
    iconEnd,
    loading = false,
    loadingLabel,
    fullWidth = false,
    alignEnd = false,
    disabled,
    className,
    children,
    onClick,
    type = 'button',
    ...props
  },
  ref,
) {
  const inactive = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      aria-disabled={inactive || undefined}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (inactive) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-control font-semibold transition-colors duration-micro ease-kairo select-none',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        alignEnd && 'self-end',
        inactive && 'cursor-not-allowed opacity-45',
        loading && 'opacity-80',
        focusRing,
        className,
      )}
      {...props}
    >
      {icon}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
      {iconEnd}
    </button>
  );
});

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required accessible name: icon buttons have no visible text. */
  label: string;
  children: ReactNode;
  shape?: 'square' | 'circle';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, children, shape = 'square', className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex size-tap flex-none items-center justify-center text-ink-2 transition-colors duration-micro ease-kairo hover:bg-sunken',
        shape === 'circle' ? 'rounded-full' : 'rounded-control',
        focusRing,
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});
