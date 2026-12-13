import { dayStatusStyle, type DayStatus } from '@/shared/ui/atoms/day-status-style';
import { cn } from '@/shared/lib/cn';

export function DayStatusMark({ status, size = 'md' }: { status: DayStatus; size?: 'sm' | 'md' }) {
  const style = dayStatusStyle[status];
  const Icon = style.icon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex items-center justify-center rounded-full',
        size === 'sm' ? 'size-7.5' : 'size-11',
        style.className,
      )}
    >
      {Icon ? <Icon size={size === 'sm' ? 14 : 18} strokeWidth={2} /> : null}
    </span>
  );
}
