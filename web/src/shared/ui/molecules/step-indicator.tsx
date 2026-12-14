import { cn } from '@/shared/lib/cn';

export function StepIndicator({
  labels,
  step,
  label,
}: {
  labels: string[];
  step: number;
  label: string;
}) {
  return (
    <ol className="flex flex-wrap gap-2 text-xs font-medium" aria-label={label}>
      {labels.map((label, i) => (
        <li
          key={label}
          aria-current={i + 1 === step ? 'step' : undefined}
          className={cn(
            'rounded-full px-3 py-1',
            i + 1 <= step ? 'bg-primary-soft text-primary-soft-text' : 'bg-sunken text-ink-2',
          )}
        >
          {i + 1}. {label}
        </li>
      ))}
    </ol>
  );
}
