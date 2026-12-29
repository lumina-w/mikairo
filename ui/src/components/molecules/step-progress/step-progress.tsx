import { ChevronLeft } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export interface StepProgressPart {
  /** The current part of the step, from 1. */
  current: number;
  /** The part in words, shown after the step and read with it, such as "Part 2 of 5". */
  label: string;
  /** The number of parts of the step; greater than 1. */
  total: number;
}

export interface StepProgressBack {
  /** The accessible name of the back button, such as "Back". */
  label: string;
  /** Goes to the previous step and keeps what the person filled in. */
  onBack: () => void;
}

/** Where the person is in a task done in steps. */
export interface StepProgressPosition {
  /** The step in words, shown above the bar and read as its value, such as "Step 2 of 5: Goal". */
  label: string;
  /** The accessible name of the bar, such as "Goal steps". */
  name: string;
  /** The current step, from 1. */
  step: number;
  /**
   * The part of a step split in several screens: the bar advances inside the step and the part is
   * shown after the step's words.
   */
  subStep?: StepProgressPart;
  /** The number of steps; greater than 0. */
  total: number;
}

export interface StepProgressProps extends StepProgressPosition {
  /** The back button before the words; left out on the first step or with Back in a footer. */
  back?: StepProgressBack;
  /** Extra classes for layout. */
  className?: string;
}

/** How far the task is, in steps: a step split in parts advances by a fraction for each part. */
export function stepProgressValue({
  step,
  subStep,
}: Pick<StepProgressPosition, 'step' | 'subStep'>): number {
  if (!subStep || subStep.total <= 1) return step;
  const part = Math.min(subStep.total, Math.max(1, subStep.current));
  return step - 1 + part / subStep.total;
}

/**
 * The steps of a task done one after the other, such as signing up or creating a goal: the step in
 * words over a progress bar. It only tells where the person is; the product goes on with a button
 * that stays disabled until the step is complete, and goes back with `back`.
 */
export function StepProgress({
  back,
  className,
  label,
  name,
  step,
  subStep,
  total,
}: StepProgressProps) {
  const words = subStep ? `${label} · ${subStep.label}` : label;
  return (
    <div className={cn('flex min-h-tap min-w-0 items-center gap-2', className)}>
      {back && (
        <IconButton
          variant="ghost"
          icon={ChevronLeft}
          aria-label={back.label}
          onClick={back.onBack}
          className="-ml-3"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {/* The bar reads the same words as its value, so the visible copy is not read twice. */}
        <Text as="span" variant="caption" tone="muted" aria-hidden="true">
          {words}
        </Text>
        <ProgressBar
          size="sm"
          label={name}
          valueText={words}
          value={stepProgressValue({ step, subStep })}
          max={total}
        />
      </div>
    </div>
  );
}
