import { cn } from '@/lib/cn';

export type DividerOrientation = 'horizontal' | 'vertical';

export interface DividerProps {
  /**
   * Extra classes for layout, such as a margin or `flex-1` in a row; never a colour, a thickness
   * or a fixed height.
   */
  className?: string;
  /**
   * A `horizontal` line as wide as its container between stacked content, or a `vertical` one as
   * tall as its row between items in a row.
   */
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
