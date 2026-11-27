import { Skeleton } from '@/shared/ui/atoms/skeleton';

export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex h-24 flex-col gap-2.5 rounded-card border border-border bg-surface p-3.5"
          >
            <Skeleton className="h-2.5 w-3/5" />
            <Skeleton className="h-6 w-2/5" />
            <Skeleton className="h-2.5 w-1/2" />
          </div>
        ))}
      </div>
      <div className="flex h-50 flex-col gap-3.5 rounded-card border border-border bg-surface p-4">
        <Skeleton className="h-3 w-[45%]" />
        {['w-full', 'w-4/5', 'w-3/5', 'w-2/3'].map((width) => (
          <Skeleton key={width} className={`h-2.5 ${width}`} />
        ))}
      </div>
      <div className="h-40 rounded-card border border-border bg-surface" />
    </div>
  );
}
