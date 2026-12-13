import { Flame } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

function sizeFor(days: number) {
  if (days >= 90) return { icon: 26, text: 'text-xl', pill: true };
  if (days >= 30) return { icon: 20, text: 'text-base', pill: true };
  if (days >= 7) return { icon: 16, text: 'text-sm', pill: true };
  return { icon: 14, text: 'text-sm', pill: false };
}

/** Streak flame sized by streak length (Habit: StreakFlame); grey with no streak. */
export function StreakFlame({
  days,
  animate = false,
  className,
}: {
  days: number;
  animate?: boolean;
  className?: string;
}) {
  const { t } = useTranslation('common');
  const size = sizeFor(days);
  return (
    <span
      role="img"
      aria-label={t('streak.aria', { count: days })}
      className={cn(
        'inline-flex flex-none items-center gap-1 rounded-full font-semibold tabular-nums',
        size.pill && 'bg-ember-soft px-2 py-0.5',
        days === 0 ? 'text-ink-3' : 'text-ember-text',
        animate && 'animate-flame-grow',
        className,
      )}
    >
      <Flame
        size={size.icon}
        strokeWidth={1.75}
        aria-hidden="true"
        className={days === 0 ? 'text-ink-3' : 'text-ember'}
      />
      <span className={size.text}>{days}</span>
    </span>
  );
}
