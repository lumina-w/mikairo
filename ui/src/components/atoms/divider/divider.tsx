import { cn } from '@/lib/cn';

export type DividerOrientation = 'horizontal' | 'vertical';

export interface DividerProps {
  className?: string;
  /** A horizontal line between stacked content, or a vertical one between items in a row. */
  orientation?: DividerOrientation;
}

/** A decorative line: hidden from assistive technology, so it never stands for structure. */
export function Divider({ className, orientation = 'horizontal' }: DividerProps) {
  return (
    <div
      aria-hidden="true"
      data-orientation={orientation}
      className={cn(
        'shrink-0 bg-border',
        orientation === 'horizontal'
          ? 'h-(--mk-border-width-default) w-full'
          : 'w-(--mk-border-width-default) self-stretch',
        className,
      )}
    />
  );
}
