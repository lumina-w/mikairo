import { Skeleton } from '@/shared/ui/atoms/skeleton';

/** Habit card skeleton: 44 px circle, two lines (55 % and 30 %), a 36 x 22 pill and the 8 px bar. */
export function HabitCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex flex-1 flex-col gap-2 pt-1">
          <Skeleton className="h-4 w-[55%]" />
          <Skeleton className="h-3 w-[30%]" />
        </div>
        <Skeleton className="h-5.5 w-9 rounded-full" />
      </div>
      <Skeleton className="h-2 w-full rounded-full" />
    </div>
  );
}
