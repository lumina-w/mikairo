import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

const gaps = {
  '1': 'gap-1',
  '1.5': 'gap-1.5',
  '2': 'gap-2',
  '3': 'gap-3',
  '4': 'gap-4',
  '5': 'gap-5',
  '6': 'gap-6',
} as const;

export function Stack({
  gap,
  minWidth = false,
  width,
  children,
}: {
  gap: keyof typeof gaps;
  minWidth?: boolean;
  width?: 'medium';
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex flex-col',
        minWidth && 'min-w-0',
        width === 'medium' && 'max-w-2xl',
        gaps[gap],
      )}
    >
      {children}
    </div>
  );
}
