import { cn } from '@/shared/lib/cn';

export function CycleIndicator({
  label,
  cycles,
  completed,
  current,
}: {
  label: string;
  cycles: number;
  completed: number;
  current: number;
}) {
  return (
    <ol aria-label={label} className="hidden gap-1.5 lg:flex">
      {Array.from({ length: cycles }, (_, i) => (
        <li
          key={i}
          className={cn(
            'h-2 flex-1 rounded-full',
            i < completed ? 'bg-ember' : i === current - 1 ? 'bg-ember-soft' : 'bg-track',
          )}
        />
      ))}
    </ol>
  );
}
