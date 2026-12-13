import { Shield } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

/** Owned streak freezes as slots (StreakShield): filled gold, empty dashed. */
export function StreakShieldSlots({
  owned,
  max,
  label,
}: {
  owned: number;
  max: number;
  label: string;
}) {
  return (
    <span role="img" aria-label={label} className="inline-flex gap-1.5">
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cn(
            'inline-flex size-5.5 items-center justify-center rounded-md',
            i < owned ? 'bg-gold text-gold-text' : 'border border-dashed border-ink-3',
          )}
        >
          {i < owned ? (
            <Shield size={12} strokeWidth={2} aria-hidden="true" className="text-white" />
          ) : null}
        </span>
      ))}
    </span>
  );
}
