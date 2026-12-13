import { ProgressRing } from '@/shared/ui/atoms/progress-ring';

export function TodaySummary({
  ratio,
  title,
  description,
}: {
  ratio: number;
  title: string;
  description: string;
}) {
  return (
    <section
      aria-labelledby="summary-title"
      className="flex items-center gap-4 rounded-card border border-border bg-surface p-4"
    >
      <ProgressRing ratio={ratio} />
      <div className="min-w-0">
        <h2 id="summary-title" className="text-md font-semibold text-ink">
          {title}
        </h2>
        <p className="text-sm text-ink-2">{description}</p>
      </div>
    </section>
  );
}
