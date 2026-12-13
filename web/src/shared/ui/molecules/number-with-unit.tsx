import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';
import { FieldMessage, Label } from '@/shared/ui/atoms/label';

/** Number input with a unit suffix segment (Inputs: NumberWithUnit). Uses inputmode decimal for the locale keypad. */
export const NumberWithUnit = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
    label: string;
    unit: string;
    error?: string | undefined;
    compactWidth?: boolean;
  }
>(function NumberWithUnit({ label, unit, error, id, className, compactWidth, ...props }, ref) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  return (
    <div className={cn('flex flex-col gap-1.5', compactWidth && 'w-40', className)}>
      <Label htmlFor={inputId}>{label}</Label>
      <div
        className={cn(
          'focus-within:border-1.5 flex min-h-12 overflow-hidden rounded-control border bg-surface focus-within:shadow-focus',
          error ? 'border-1.5 border-danger' : 'border-border focus-within:border-primary',
        )}
      >
        <input
          ref={ref}
          id={inputId}
          inputMode="decimal"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          className="min-w-0 flex-1 bg-transparent px-3.5 text-md text-ink tabular-nums focus:outline-none"
          {...props}
        />
        <span className="flex flex-none items-center border-l border-border bg-sunken px-3 text-sm font-medium text-ink-2">
          {unit}
        </span>
      </div>
      {error ? (
        <FieldMessage id={messageId} tone="error">
          {error}
        </FieldMessage>
      ) : null}
    </div>
  );
});
