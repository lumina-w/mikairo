import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/shared/ui/atoms/skeleton';
import { HabitCardSkeleton } from '@/shared/ui/molecules/habit-card-skeleton';

/** Route loading state: an aria-busy region with habit card skeletons. */
export function PageSkeleton({ label }: { label?: string }) {
  const { t } = useTranslation('common');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label ?? t('a11y.loading')}
      className="flex flex-col gap-3"
    >
      <Skeleton className="h-8 w-48" />
      <HabitCardSkeleton />
      <HabitCardSkeleton />
      <HabitCardSkeleton />
    </div>
  );
}
