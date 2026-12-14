import { Timer } from 'lucide-react';
import { Inline } from '@/shared/ui/atoms/inline';
import { Button } from '@/shared/ui/atoms/button';
import { ProgressBar } from '@/shared/ui/atoms/progress-bar';
import { KpiCard } from '@/shared/ui/molecules/kpi-card';

export function SessionSummary({
  message,
  focusLabel,
  focusValue,
  cycleLabel,
  cycleValue,
  progress,
  todayLabel,
  anotherLabel,
  onToday,
  onAnother,
}: {
  message: string;
  focusLabel: string;
  focusValue: string;
  cycleLabel: string;
  cycleValue: string;
  progress?: { value: number; min: number; goal: number; label: string; valueText: string };
  todayLabel: string;
  anotherLabel: string;
  onToday: () => void;
  onAnother: () => void;
}) {
  return (
    <div className="flex max-w-xl flex-col gap-5">
      <p className="text-md text-ink">{message}</p>
      <Inline variant="grid">
        <KpiCard label={focusLabel} icon={Timer} value={focusValue} />
        <KpiCard label={cycleLabel} value={cycleValue} />
      </Inline>
      {progress ? <ProgressBar {...progress} /> : null}
      <Inline variant="equal">
        <Button variant="secondary" onClick={onToday}>
          {todayLabel}
        </Button>
        <Button onClick={onAnother}>{anotherLabel}</Button>
      </Inline>
    </div>
  );
}
