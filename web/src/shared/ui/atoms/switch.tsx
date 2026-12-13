import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** 44 x 26 switch (Inputs: Switch), `role="switch"`. Label it with a visible <label htmlFor> or aria-labelledby. */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, onCheckedChange, disabled, className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex min-h-tap min-w-tap flex-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-45',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative block h-6.5 w-11 rounded-full transition-colors duration-micro ease-kairo',
          checked ? 'bg-primary' : 'bg-ink-3',
        )}
      >
        <span
          className={cn(
            'absolute top-0.75 size-5 rounded-full bg-white shadow-sm transition-transform duration-micro ease-kairo',
            checked ? 'translate-x-5.25' : 'translate-x-0.75',
          )}
        />
      </span>
    </button>
  );
});
