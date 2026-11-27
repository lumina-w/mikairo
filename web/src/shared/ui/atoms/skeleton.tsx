import { cn } from '@/shared/lib/cn';

/** Loading block (Feedback spec): `bg-skeleton`, pulse disabled with reduced motion. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('animate-skeleton rounded-md bg-skeleton', className)} />
  );
}
