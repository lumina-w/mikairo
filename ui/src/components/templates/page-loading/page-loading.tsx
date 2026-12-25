import { Skeleton } from '@/components/atoms/skeleton/skeleton';
import { HabitCardSkeleton } from '@/components/molecules/habit-card-skeleton/habit-card-skeleton';
import { SkeletonRegion } from '@/components/molecules/skeleton-region/skeleton-region';
import { cn } from '@/lib/cn';

export interface PageLoadingProps {
  /** How many habit cards stand for the content: 1 to 5, three by default. */
  cards?: 1 | 2 | 3 | 4 | 5;
  /** Extra classes for the page, such as a height for documentation previews. */
  className?: string;
  /** What is loading, said once to screen readers, such as "Loading today". */
  label: string;
  /**
   * The id of the `main` landmark when the loader is the whole page, such as before the app shell
   * renders; without it the loader sits inside the shell's `main`, which already has one.
   */
  mainId?: string;
}

/**
 * The loading state of a page of the app: a SkeletonRegion holding the page title and habit cards
 * as still blocks, with the loading bar on top. It appears only after `timing-loading-delay`, so a
 * fast page shows nothing. Inside the AppShell it fills the content; with `mainId` it is the whole
 * page, with the shell's content padding.
 */
export function PageLoading({ cards = 3, className, label, mainId }: PageLoadingProps) {
  const region = (
    <SkeletonRegion label={label} className={mainId ? undefined : className}>
      <Skeleton width="45%" height={28} />
      {Array.from({ length: cards }, (_, index) => (
        <HabitCardSkeleton key={index} />
      ))}
    </SkeletonRegion>
  );
  if (!mainId) return region;
  return (
    <main
      id={mainId}
      className={cn(
        'mx-auto min-h-dvh w-full max-w-(--mk-container-page) bg-bg px-4 pt-2 md:p-6 lg:px-10 lg:pt-8',
        className,
      )}
    >
      {region}
    </main>
  );
}
