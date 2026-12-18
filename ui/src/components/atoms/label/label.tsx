import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export interface LabelProps extends ComponentProps<'label'> {
  /** Dims the label with its unavailable field. */
  disabled?: boolean;
  /** Marks the field as optional with this text, such as "(optional)", in the product's language. */
  optionalText?: string;
}

export function Label({
  children,
  className,
  disabled = false,
  optionalText,
  ...props
}: LabelProps) {
  return (
    <label
      className={cn(
        'inline-flex items-baseline gap-1 text-style-label text-fg',
        disabled && 'cursor-not-allowed opacity-(--mk-opacity-disabled)',
        className,
      )}
      {...props}
    >
      {children}
      {optionalText && (
        <>
          {' '}
          <span className="font-(weight:--mk-font-weight-regular) text-fg-muted">
            {optionalText}
          </span>
        </>
      )}
    </label>
  );
}
