import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type HiddenFileInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export const HiddenFileInput = forwardRef<HTMLInputElement, HiddenFileInputProps>(
  function HiddenFileInput({ className, ...props }, ref) {
    return (
      <input className={cn('mk-visually-hidden', className)} ref={ref} type="file" {...props} />
    );
  },
);
