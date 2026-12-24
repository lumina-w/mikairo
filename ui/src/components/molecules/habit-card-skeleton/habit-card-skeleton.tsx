import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { cn } from '@/lib/cn';

export interface HabitCardSkeletonProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
}

/**
 * The place of a habit card while Today loads: a 44 px circle, two lines of 55% and 30%, a
 * 36 × 22 px pill and the 8 px progress bar, on the card surface. It is hidden from assistive
 * technology; the SkeletonRegion around it says what loads.
 */
export function HabitCardSkeleton({ className }: HabitCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      data-slot="habit-card-skeleton"
      className={cn(
        'flex flex-col gap-3 rounded-card border border-border bg-surface p-4',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <Skeleton shape="circle" className="shrink-0" />
        <div className="flex flex-1 flex-col gap-2 pt-1">
          <Skeleton width="55%" height={16} />
          <Skeleton width="30%" height={12} />
        </div>
        <Skeleton width={36} height={22} className="shrink-0 rounded-full" />
      </div>
      <Skeleton height={8} className="rounded-full" />
    </div>
  );
}
