import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { formatNumber, fromCents, toCents } from '@/shared/lib/format';

/** −, value, + in a bordered group (Inputs: Stepper). Values move in cents to avoid float drift. */
export function Stepper({
  value,
  step,
  min = 0,
  max,
  unitLabel,
  decreaseLabel,
  increaseLabel,
  onChange,
  size = 48,
  className,
}: {
  value: number;
  step: number;
  min?: number;
  max?: number;
  unitLabel?: string;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (value: number) => void;
  size?: 44 | 48;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const set = (next: number) => {
    const bounded = Math.max(min, max === undefined ? next : Math.min(max, next));
    if (bounded !== value) onChange(bounded);
  };
  const button =
    'inline-flex w-tap flex-none items-center justify-center text-ink-2 hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-45';
  return (
    <div
      className={cn(
        'inline-flex items-stretch overflow-hidden rounded-control border border-border bg-surface',
        size === 48 ? 'h-12' : 'h-11',
        className,
      )}
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={value <= min}
        onClick={() => set(fromCents(toCents(value) - toCents(step)))}
        className={button}
      >
        <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <output
        aria-live="polite"
        className="flex min-w-15 items-center justify-center px-2 text-base font-semibold text-ink tabular-nums"
      >
        {formatNumber(value, i18n.language)}
        {unitLabel ? (
          <span className="ml-1 text-sm font-medium text-ink-2">{unitLabel}</span>
        ) : null}
      </output>
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={max !== undefined && value >= max}
        onClick={() => set(fromCents(toCents(value) + toCents(step)))}
        className={cn(button, 'text-primary-text')}
      >
        <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
