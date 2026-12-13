import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** 22 px radio ring with a 10 px dot (Inputs: Radio). */
export const Radio = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>
>(function Radio({ className, ...props }, ref) {
  return (
    <span className={cn('relative inline-flex size-5.5 flex-none', className)}>
      <input
        ref={ref}
        type="radio"
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-full border-2 border-ink-3 checked:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45"
        {...props}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto size-2.5 rounded-full bg-primary opacity-0 peer-checked:opacity-100"
      />
    </span>
  );
});
