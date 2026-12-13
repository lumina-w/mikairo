import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';
import { FieldMessage, Label } from '@/shared/ui/atoms/label';

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Field-styled select with a chevron (Inputs: Select). Uses the native
 * control, so phones open their own sheet and long lists (timezones) stay
 * searchable by typing and fully accessible.
 */
export const SelectField = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & {
    label: string;
    options: readonly SelectOption[];
    error?: string | undefined;
    helper?: string;
    grow?: boolean;
  }
>(function SelectField({ label, options, error, helper, id, className, grow, ...props }, ref) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const messageId = `${selectId}-message`;
  return (
    <div className={cn('flex flex-col gap-1.5', grow && 'flex-1', className)}>
      <Label htmlFor={selectId}>{label}</Label>
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || helper ? messageId : undefined}
          className="focus:border-1.5 min-h-12 w-full appearance-none rounded-control border border-border bg-surface pr-11 pl-3.5 text-md text-ink focus:border-primary focus:shadow-focus focus:outline-none aria-invalid:border-danger"
          {...props}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-2"
        />
      </div>
      {error ? (
        <FieldMessage id={messageId} tone="error">
          {error}
        </FieldMessage>
      ) : helper ? (
        <FieldMessage id={messageId}>{helper}</FieldMessage>
      ) : null}
    </div>
  );
});
