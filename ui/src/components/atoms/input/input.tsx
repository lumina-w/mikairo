import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type InputSize = 'md' | 'lg';
export type InputType = 'email' | 'password' | 'text';

export interface InputProps extends Omit<ComponentProps<'input'>, 'size' | 'type'> {
  /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
  invalid?: boolean;
  size?: InputSize;
  /** Content after the text, such as an IconButton that shows the password. */
  trailing?: ReactNode;
  type?: InputType;
}

const sizeClasses: Record<InputSize, string> = {
  md: 'h-control-md',
  lg: 'h-control-lg',
};

export function Input({
  className,
  disabled,
  invalid = false,
  readOnly,
  size = 'md',
  trailing,
  type = 'text',
  ...props
}: InputProps) {
  return (
    <div
      data-invalid={invalid || undefined}
      className={cn(
        'flex w-full items-center rounded-control border border-border-control bg-surface transition-colors duration-micro',
        'has-[input:focus-visible]:outline-(length:--mk-border-width-focus) has-[input:focus-visible]:outline-offset-(--mk-offset-focus) has-[input:focus-visible]:outline-action has-[input:focus-visible]:outline-solid',
        !disabled && !readOnly && !invalid && 'hover:border-fg-subtle',
        invalid && 'border-danger',
        readOnly && 'bg-surface-sunken',
        disabled && 'cursor-not-allowed bg-surface-sunken opacity-(--mk-opacity-disabled)',
        sizeClasses[size],
        className,
      )}
    >
      <input
        type={type}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={invalid || undefined}
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-style-body text-fg placeholder:text-fg-subtle focus-visible:outline-none disabled:cursor-not-allowed"
        {...props}
      />
      {trailing && <div className="flex shrink-0 items-center">{trailing}</div>}
    </div>
  );
}
