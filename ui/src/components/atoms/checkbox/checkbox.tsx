import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  /** Shows the danger border and sets `aria-invalid`. Pair it with an error message. */
  invalid?: boolean;
}

// A native checkbox, invisible over a 44 px hit area, drives the 22 px box drawn beside it.
export function Checkbox({ className, invalid = false, ...props }: CheckboxProps) {
  return (
    <span
      className={cn(
        'relative inline-flex size-tap shrink-0 items-center justify-center',
        className,
      )}
    >
      <input
        type="checkbox"
        aria-invalid={invalid || undefined}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none opacity-0 focus-visible:outline-none disabled:cursor-not-allowed"
        {...props}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none flex size-5.5 items-center justify-center rounded-sm border-(length:--mk-border-width-emphasis) bg-surface text-on-action transition-colors duration-micro',
          invalid ? 'border-danger' : 'border-border-control',
          'peer-hover:peer-enabled:border-fg-subtle',
          'peer-checked:border-action peer-checked:bg-action peer-checked:[&>svg]:opacity-100',
          'peer-focus-visible:outline-(length:--mk-border-width-focus) peer-focus-visible:outline-offset-(--mk-offset-focus) peer-focus-visible:outline-action peer-focus-visible:outline-solid',
          'peer-disabled:opacity-(--mk-opacity-disabled)',
        )}
      >
        <Check strokeWidth={3} className="size-(--mk-size-icon-sm) opacity-0" />
      </span>
    </span>
  );
}
