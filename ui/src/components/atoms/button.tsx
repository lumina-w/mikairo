import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dangerGhost' | 'ember';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: ReactNode;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'lg',
  loading = false,
  loadingLabel,
  disabled,
  leadingIcon,
  trailingIcon,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      aria-busy={loading || undefined}
      className={cn(
        'mk-button',
        `mk-button--${variant}`,
        `mk-button--${size}`,
        loading && 'mk-button--loading',
        className,
      )}
      disabled={disabled || loading}
      type="button"
      {...props}
    >
      {loading ? <span aria-hidden="true" className="mk-button__spinner" /> : leadingIcon}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
      {!loading && trailingIcon}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  variant?: Extract<ButtonVariant, 'secondary' | 'outline' | 'ghost' | 'dangerGhost'>;
  size?: 'md' | 'lg';
  children: ReactNode;
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      aria-label={label}
      className={cn(
        'mk-icon-button',
        `mk-icon-button--${variant}`,
        `mk-icon-button--${size}`,
        className,
      )}
      type="button"
      {...props}
    />
  );
}
