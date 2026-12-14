import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

const field =
  'w-full rounded-control border border-border bg-surface px-3.5 text-md text-ink placeholder:text-ink-3 transition-[border-color,box-shadow] duration-micro ease-kairo focus:border-1.5 focus:border-primary focus:shadow-focus focus:outline-none disabled:opacity-45 aria-invalid:border-1.5 aria-invalid:border-danger';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** 48 px by default, 44 px in dense forms. */
  dense?: boolean;
}

/** Text input of the design (Inputs: TextField). Pair it with a Label and `aria-describedby`. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { dense = false, className, ...props },
  ref,
) {
  return (
    <input ref={ref} className={cn(field, dense ? 'min-h-11' : 'min-h-12', className)} {...props} />
  );
});

/** Multi-line input (Inputs: Textarea), 22 px line height. */
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(field, 'min-h-20 py-3 leading-[1.375rem]', className)}
      {...props}
    />
  );
});

/** Compact native time picker. */
export function TimeInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <input
      type="time"
      className="min-h-tap rounded-control border border-border bg-surface px-3 text-md text-ink"
      {...props}
    />
  );
}
