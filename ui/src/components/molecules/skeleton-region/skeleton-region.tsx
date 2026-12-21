import type { ReactNode } from 'react';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export interface SkeletonRegionProps {
  /** The skeletons in the shape of the content that loads, such as three HabitCardSkeletons. */
  children: ReactNode;
  /** Extra classes for layout, such as a gap or a border; never to restyle the bar. */
  className?: string;
  /** What is loading, said once to screen readers, such as "Loading today". */
  label: string;
}

/**
 * The one loading state of a layout: still skeleton blocks in the shape of the content, under a
 * thin bar that crosses the top while the content loads. The region waits `timing-loading-delay`
 * (400 ms) before it appears, so a fast load shows nothing, then fades in. Its skeletons sit in an
 * `aria-busy` part and `label` is said once in a status message beside it; under reduced motion the bar stays still.
 */
export function SkeletonRegion({ children, className, label }: SkeletonRegionProps) {
  return (
    <div
      data-slot="skeleton-region"
      className={cn('relative flex animate-loading-in flex-col overflow-hidden pt-3', className)}
    >
      {/* Outside the busy part, so screen readers that hold back busy content still say it. */}
      <VisuallyHidden role="status">{label}</VisuallyHidden>
      <span
        aria-hidden="true"
        data-part="bar"
        className="pointer-events-none absolute inset-x-0 top-0 h-0.75 overflow-hidden rounded-full"
      >
        <span className="block h-full w-2/5 animate-loading-bar rounded-full bg-action motion-reduce:w-full motion-reduce:bg-action-subtle" />
      </span>
      <div aria-busy="true" className="flex flex-col gap-3">
        {children}
      </div>
    </div>
  );
}
