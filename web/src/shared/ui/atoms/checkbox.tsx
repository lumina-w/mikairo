import { Check } from 'lucide-react';
import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** 22 px checkbox (Inputs: Checkbox): native input for semantics, drawn box for the design. */
export const Checkbox = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>
>(function Checkbox({ className, ...props }, ref) {
  return (
    <span className={cn('relative inline-flex size-5.5 flex-none', className)}>
      <input
        ref={ref}
        type="checkbox"
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-md border-2 border-ink-3 checked:border-0 checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
        {...props}
      />
      <Check
        size={14}
        strokeWidth={2.5}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto text-primary-on opacity-0 peer-checked:opacity-100"
      />
    </span>
  );
});
