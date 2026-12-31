import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { FieldMark } from '@/lib/field-mark';

export interface LabelProps extends ComponentProps<'label'> {
  /** Softens the label with its unavailable field, to `fg-subtle`, which still reads at 4.5:1. */
  disabled?: boolean;
  /**
   * The word that marks an optional field, such as "(optional)", in the product's language: muted
   * after the text and read with it. Left out of a `required` field.
   */
  optionalLabel?: string;
  /**
   * Adds a red asterisk after the text. It is hidden from assistive technology: the control's own
   * `required` attribute is what a screen reader announces.
   */
  required?: boolean;
}

export function Label({
  children,
  className,
  disabled = false,
  optionalLabel,
  required = false,
  ...props
}: LabelProps) {
  return (
    <label
      className={cn(
        'inline-flex items-baseline gap-1 text-style-label text-fg',
        disabled && 'cursor-not-allowed text-fg-subtle',
        className,
      )}
      {...props}
    >
      {children}
      <FieldMark required={required} optionalLabel={optionalLabel} />
    </label>
  );
}
