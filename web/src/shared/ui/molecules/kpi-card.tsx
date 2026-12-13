import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

/** Dashboard indicator (Data viz: KpiCard); the coins variant uses the gold surface. */
export function KpiCard({
  label,
  value,
  icon: Icon,
  delta,
  deltaTone = 'neutral',
  variant = 'default',
  wideOnMobile = false,
  className,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  delta?: ReactNode;
  deltaTone?: 'improve' | 'risk' | 'neutral';
  variant?: 'default' | 'coins';
  wideOnMobile?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1 rounded-card border px-4 py-3.5',
        variant === 'coins' ? 'border-gold-soft bg-gold-soft' : 'border-border bg-surface',
        wideOnMobile && 'col-span-2 lg:col-span-1',
        className,
      )}
    >
      <p
        className={cn(
          'flex items-center gap-1.5 truncate text-xs font-medium whitespace-nowrap',
          variant === 'coins' ? 'text-gold-text' : 'text-ink-2',
        )}
      >
        {Icon ? (
          <Icon size={14} strokeWidth={1.75} aria-hidden="true" className="flex-none" />
        ) : null}
        <span className="truncate">{label}</span>
      </p>
      <p className="text-kpi font-semibold text-ink tabular-nums">{value}</p>
      {delta ? (
        <p
          className={cn(
            'text-xs font-medium',
            deltaTone === 'improve'
              ? 'text-success-text'
              : deltaTone === 'risk'
                ? 'text-warning-text'
                : 'text-ink-2',
          )}
        >
          {delta}
        </p>
      ) : null}
    </div>
  );
}
