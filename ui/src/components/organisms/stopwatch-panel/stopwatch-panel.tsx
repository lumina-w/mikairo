import { Pause, Play, Square } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { Card } from '@/components/atoms/card/card';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { ProgressBar } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { TimeDisplay } from '@/components/atoms/time-display/time-display';

/** `idle`: no run yet. `running`: counting. `paused`: stopped for now, resumable. */
export type StopwatchStatus = 'idle' | 'paused' | 'running';

/** The progress of the habit today, as the habit's card in Today shows it. */
export interface StopwatchProgress {
  /** What the bar measures, such as "Reading today". */
  label: string;
  /** The goal of the day in the habit's unit. */
  max: number;
  /** What is logged today, in the habit's unit. */
  value: number;
  /** The value in words, shown under the bar and read as its value, such as "20 of 30 minutes". */
  valueText: string;
}

/** Start is blocked while another run is open or a non-repeatable habit is logged today. */
export type StopwatchStartProps =
  | { startDisabled?: false; startDisabledReason?: never }
  | {
      /** Blocks Start; it then needs `startDisabledReason`. */
      startDisabled: true;
      /** Why the run cannot start, shown in a tooltip, such as "Another stopwatch is running". */
      startDisabledReason: string;
    };

export type StopwatchPanelProps = StopwatchStartProps & {
  /** Where the habit belongs, under its name: the colour of its area and its path, such as "Mind · Learning · Books". */
  category?: { color: CategoryColor; path: string };
  /** Names the action that throws the run away without a log, such as "Discard". */
  discardLabel: string;
  /** The elapsed time without the pauses, in seconds, computed by the product from timestamps. */
  elapsed: number;
  /** The elapsed time in words, such as "12 minutes 5 seconds". */
  elapsedLabel: string;
  /** The name of the habit being timed. */
  habit: string;
  /** The BCP 47 locale of the digits. */
  locale?: string;
  /** Runs on Discard; the product asks before it throws the run away. */
  onDiscard: () => void;
  /** Runs on Pause. */
  onPause: () => void;
  /** Runs on Resume. */
  onResume: () => void;
  /** Runs on Start. */
  onStart: () => void;
  /** Runs on Stop; the product then opens the StopwatchStopSheet. */
  onStop: () => void;
  /** Names the pause action, such as "Pause". */
  pauseLabel: string;
  /** Says the run is paused, next to the time, such as "Paused". */
  pausedLabel: string;
  /** The habit's progress today, under the time. */
  progress?: StopwatchProgress;
  /** Names the resume action, such as "Resume". */
  resumeLabel: string;
  /** Names the start action, such as "Start". */
  startLabel: string;
  /** Where the run is. */
  status: StopwatchStatus;
  /** Names the stop action, such as "Stop". */
  stopLabel: string;
};

/**
 * The stopwatch of a free habit that uses Time: the habit, the elapsed time without the pauses,
 * the habit's progress today and the actions of the run. The product computes `elapsed` from the
 * run's timestamps and redraws it each second; the panel never counts. Start, Pause and Resume
 * share one place, so the focus stays on it when the run changes.
 */
export function StopwatchPanel({
  category,
  discardLabel,
  elapsed,
  elapsedLabel,
  habit,
  locale,
  onDiscard,
  onPause,
  onResume,
  onStart,
  onStop,
  pauseLabel,
  pausedLabel,
  progress,
  resumeLabel,
  startDisabled,
  startDisabledReason,
  startLabel,
  status,
  stopLabel,
}: StopwatchPanelProps) {
  const idle = status === 'idle';
  const running = status === 'running';
  const blocked = startDisabled
    ? { disabled: true as const, disabledReason: startDisabledReason }
    : {};

  return (
    <Card as="section" padding="lg" className="flex flex-col items-center gap-5 text-center">
      <div className="flex max-w-full flex-col items-center gap-1">
        <Text as="h2" variant="heading3" className="max-w-full break-words">
          {habit}
        </Text>
        {category && (
          <span className="flex max-w-full items-center gap-2">
            <CategoryDot color={category.color} />
            <Text as="span" variant="bodySm" tone="muted" className="min-w-0 break-words">
              {category.path}
            </Text>
          </span>
        )}
      </div>
      <div className="flex flex-col items-center gap-2" data-status={status}>
        <TimeDisplay timer value={elapsed} label={elapsedLabel} locale={locale} size="lg" />
        {status === 'paused' && (
          <StatusPill icon={Pause} tone="neutral">
            {pausedLabel}
          </StatusPill>
        )}
      </div>
      {progress && (
        <div className="flex w-full flex-col gap-1">
          <ProgressBar
            label={progress.label}
            max={progress.max}
            value={progress.value}
            valueText={progress.valueText}
          />
          {/* The bar reads the same words as its value, so the visible copy is not read twice. */}
          <Text
            as="span"
            variant="caption"
            tone="muted"
            aria-hidden="true"
            className="tabular-nums"
          >
            {progress.valueText}
          </Text>
        </div>
      )}
      <div className="flex w-full flex-col gap-3">
        <div className="flex w-full gap-3 *:flex-1">
          {idle ? (
            <Button key="main" icon={Play} fullWidth onClick={onStart} {...blocked}>
              {startLabel}
            </Button>
          ) : (
            <Button
              key="main"
              variant="secondary"
              icon={running ? Pause : Play}
              fullWidth
              onClick={running ? onPause : onResume}
            >
              {running ? pauseLabel : resumeLabel}
            </Button>
          )}
          {!idle && (
            <Button key="stop" icon={Square} fullWidth onClick={onStop}>
              {stopLabel}
            </Button>
          )}
        </div>
        {!idle && (
          <Button variant="dangerGhost" fullWidth onClick={onDiscard}>
            {discardLabel}
          </Button>
        )}
      </div>
    </Card>
  );
}
