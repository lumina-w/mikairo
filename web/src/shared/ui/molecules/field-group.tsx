import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export function FieldGroup({
  legend,
  variant = 'default',
  children,
}: {
  legend: ReactNode;
  variant?: 'hidden' | 'compact' | 'default' | 'spacious' | 'title-spacious';
  children: ReactNode;
}) {
  return (
    <fieldset
      className={cn(
        'flex flex-col',
        variant === 'hidden'
          ? 'gap-1'
          : variant === 'compact' || variant === 'default'
            ? 'gap-2'
            : 'gap-3',
      )}
    >
      <legend
        className={
          variant === 'hidden'
            ? 'sr-only'
            : variant === 'compact'
              ? 'mb-1 text-sm font-medium text-ink'
              : variant === 'spacious'
                ? 'mb-2 text-sm font-semibold text-ink'
                : 'mb-1 text-md font-semibold text-ink'
        }
      >
        {legend}
      </legend>
      {children}
    </fieldset>
  );
}
