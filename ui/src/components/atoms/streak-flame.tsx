import { Flame } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface StreakFlameProps {
  days: number;
  label: string;
  className?: string;
}

function sizeForStreak(days: number): 'xs' | 'sm' | 'md' | 'lg' {
  if (days >= 90) return 'lg';
  if (days >= 30) return 'md';
  if (days >= 7) return 'sm';
  return 'xs';
}

export function StreakFlame({ days, label, className }: StreakFlameProps) {
  const streak = Math.max(0, Math.floor(days));
  const size = sizeForStreak(streak);

  return (
    <span
      aria-label={label}
      className={cn(
        'mk-streak-flame',
        `mk-streak-flame--${size}`,
        streak > 0 && 'mk-streak-flame--active',
        className,
      )}
    >
      <Flame aria-hidden="true" strokeWidth={1.75} />
      {streak >= 30 && <span className="mk-streak-flame__count">{streak}</span>}
    </span>
  );
}
