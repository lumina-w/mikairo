import { AlertTriangle } from 'lucide-react';
import { cn } from '@/shared/lib/cn';

export interface BarListItem {
  id: string;
  name: string;
  /** 0 to 1. */
  ratio: number;
  valueLabel: string;
  atRisk?: boolean;
  atRiskLabel?: string;
}

function fill(ratio: number) {
  if (ratio >= 1) return 'bg-achieve';
  if (ratio >= 0.7) return 'bg-success';
  return 'bg-warning';
}

/** Compliance per habit (Data viz: BarList): name, value with a risk icon, 10 px bar. */
export function BarList({ items }: { items: BarListItem[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 text-xs font-medium">
            <span className="min-w-0 truncate text-ink">{item.name}</span>
            <span className="inline-flex flex-none items-center gap-1 text-ink-2 tabular-nums">
              {item.atRisk ? (
                <AlertTriangle
                  size={13}
                  strokeWidth={1.75}
                  className="text-warning-text"
                  role="img"
                  aria-label={item.atRiskLabel}
                />
              ) : null}
              {item.valueLabel}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-track">
            <div
              className={cn('h-full rounded-full', fill(item.ratio))}
              style={{ width: `${Math.min(Math.max(item.ratio, 0), 1) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
