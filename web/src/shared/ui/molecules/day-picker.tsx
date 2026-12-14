import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';

/**
 * Seven day toggles (Inputs: DayPicker). Values are ISO weekdays (1 = Monday
 * ... 7 = Sunday) as `schedule_days` of the contract; the order starts on the
 * account week start day.
 */
export function DayPicker({
  label,
  value,
  onChange,
  weekStartDay = 0,
}: {
  label: string;
  value: readonly number[];
  onChange: (days: number[]) => void;
  /** 0 = Monday ... 6 = Sunday (contract WeekStartDay). */
  weekStartDay?: number;
}) {
  const { t } = useTranslation('common');
  const short = t('weekdays.short', { returnObjects: true }) as string[];
  const long = t('weekdays.long', { returnObjects: true }) as string[];
  const order = Array.from({ length: 7 }, (_, i) => ((weekStartDay + i) % 7) + 1);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {order.map((iso) => {
        const selected = value.includes(iso);
        return (
          <button
            key={iso}
            type="button"
            aria-pressed={selected}
            aria-label={long[iso - 1]}
            onClick={() =>
              onChange(
                selected ? value.filter((d) => d !== iso) : [...value, iso].sort((a, b) => a - b),
              )
            }
            className={cn(
              'inline-flex size-tap items-center justify-center rounded-full text-sm font-semibold transition-colors duration-micro ease-kairo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              selected
                ? 'bg-primary text-primary-on'
                : 'border border-border text-ink hover:bg-sunken',
            )}
          >
            <span aria-hidden="true">{short[iso - 1]}</span>
          </button>
        );
      })}
    </div>
  );
}
