import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';

export type SkeletonShape = 'block' | 'circle' | 'line';

export interface SkeletonProps {
  /** Extra classes for layout, such as a margin; never a colour or another animation. */
  className?: string;
  /**
   * Any CSS length; a number is read as pixels. Defaults: 1em for a line, the `tap` size for a
   * circle, the `control-lg` height for a block.
   */
  height?: number | string;
  /** The placeholder outline: a line of text, a block such as a card, or a circle such as an avatar. */
  shape?: SkeletonShape;
  /**
   * Any CSS length; a number is read as pixels. Defaults to the full width of the container; a
   * circle without it takes its `height`, so it stays round.
   */
  width?: number | string;
}

const shapeClasses: Record<SkeletonShape, string> = {
  block: 'h-control-lg w-full rounded-card',
  circle: 'size-tap rounded-full',
  line: 'h-[1em] w-full rounded-sm',
};

/** A placeholder for content that is loading. The container that loads sets `aria-busy`. */
export function Skeleton({ className, height, shape = 'line', width }: SkeletonProps) {
  const style: CSSProperties = {
    // A circle given one side takes it for both, so it stays round.
    height: height ?? (shape === 'circle' ? width : undefined),
    width: width ?? (shape === 'circle' ? height : undefined),
  };
  return (
    <span
      aria-hidden="true"
      data-shape={shape}
      style={style}
      className={cn('block bg-skeleton', shapeClasses[shape], className)}
    />
  );
}
