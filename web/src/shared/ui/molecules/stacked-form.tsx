import type { FormHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** Form layout for validated fields and their actions. */
export function StackedForm({
  spacing = 4,
  className,
  ...props
}: FormHTMLAttributes<HTMLFormElement> & { spacing?: 4 | 5 }) {
  return (
    <form
      noValidate
      className={cn('flex flex-col', spacing === 5 ? 'gap-5' : 'gap-4', className)}
      {...props}
    />
  );
}
