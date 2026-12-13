import { Coffee, Pause, Play, SkipForward, Square, Timer } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { formatClock } from '@/shared/ui/organisms/format-clock';

export type FocusPhase = 'focus' | 'break';

export interface FocusTimerProps {
  phase: FocusPhase;
  paused: boolean;
  remainingSec: number;
  phaseLengthSec: number;
  cycle: number;
  cycles: number;
  size?: 150 | 280 | 400;
  onPause: () => void;
  onResume: () => void;
  onSkipBreak: () => void;
  onEnd: () => void;
}

const ringSizes = {
  150: { r: 66, stroke: 8 },
  280: { r: 124, stroke: 14 },
  400: { r: 180, stroke: 18 },
} as const;

function isTextInput(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Focus session timer (Focus timer: FocusTimer). The remaining time comes from
 * the caller (computed from timestamps); the ring updates stepwise without a
 * CSS transition. Space toggles pause outside text fields. The accessible
 * description updates once per minute; phase changes go through a live region.
 */
export function FocusTimer({
  phase,
  paused,
  remainingSec,
  phaseLengthSec,
  cycle,
  cycles,
  size = 280,
  onPause,
  onResume,
  onSkipBreak,
  onEnd,
}: FocusTimerProps) {
  const { t } = useTranslation('sessions');
  const reduced = useReducedMotion();
  const { r, stroke } = ringSizes[size];
  const box = r * 2 + stroke;
  const circumference = 2 * Math.PI * r;
  const ratio = phaseLengthSec > 0 ? Math.min(Math.max(remainingSec / phaseLengthSec, 0), 1) : 0;
  const color = paused
    ? 'var(--k-text-3)'
    : phase === 'focus'
      ? 'var(--k-ember)'
      : 'var(--k-primary)';
  const phaseLabel = paused ? t('run.paused') : phase === 'focus' ? t('run.focus') : t('run.break');
  // The accessible description changes once per minute, not every second.
  const minuteBucket = Math.ceil(Math.max(remainingSec, 0) / 60);
  const timerLabel = useMemo(() => {
    const seconds = Math.max(0, Math.ceil(remainingSec));
    return t('run.timerAria', {
      phase: phaseLabel,
      minutes: Math.floor(seconds / 60),
      seconds: seconds % 60,
      cycle,
      total: cycles,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recomputed per minute bucket on purpose
  }, [minuteBucket, phaseLabel, cycle, cycles, t]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.code !== 'Space' || isTextInput(event.target) || event.repeat) return;
      if (event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      if (paused) onResume();
      else onPause();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, onPause, onResume]);

  const PhaseIcon = phase === 'focus' ? Timer : Coffee;
  const mainButton = paused
    ? 'bg-ink-3 text-white'
    : phase === 'focus'
      ? 'bg-ember text-ember-on'
      : 'bg-primary text-primary-on';

  return (
    <div className="flex flex-col items-center gap-8">
      <div
        role="timer"
        aria-label={timerLabel}
        className="relative"
        style={{ width: box, height: box, maxWidth: '100%' }}
      >
        <svg viewBox={`0 0 ${box} ${box}`} className="size-full -rotate-90" aria-hidden="true">
          <circle
            cx={box / 2}
            cy={box / 2}
            r={r}
            fill="none"
            stroke="var(--k-track)"
            strokeWidth={stroke}
          />
          <circle
            cx={box / 2}
            cy={box / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={reduced ? 0 : circumference * (1 - ratio)}
            className="transition-[stroke] duration-sheet ease-kairo"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 text-sm font-semibold tracking-[0.08em] uppercase',
              paused ? 'text-ink-3' : phase === 'focus' ? 'text-ember-text' : 'text-primary-text',
            )}
          >
            <PhaseIcon size={16} strokeWidth={1.75} aria-hidden="true" />
            {phaseLabel}
          </span>
          <span
            className={cn(
              'font-mono font-semibold text-ink tabular-nums',
              size === 400 ? 'text-timer-lg' : size === 280 ? 'text-timer' : 'text-3xl',
            )}
          >
            {formatClock(remainingSec)}
          </span>
          <span className="text-sm font-medium text-ink-2">
            {t('run.cycle', { cycle, total: cycles })}
          </span>
        </div>
      </div>
      <div aria-live="polite" className="sr-only">
        {phaseLabel}
      </div>
      <div className="flex items-start justify-center gap-6">
        <TimerButton
          label={t('run.end')}
          ariaLabel={t('run.endAria')}
          onClick={onEnd}
          className="size-15 border border-border bg-surface text-ink"
        >
          <Square size={20} strokeWidth={1.75} aria-hidden="true" />
        </TimerButton>
        <TimerButton
          label={paused ? t('run.resume') : t('run.pause')}
          onClick={paused ? onResume : onPause}
          className={cn('size-20 lg:size-22', mainButton)}
        >
          {paused ? (
            <Play size={28} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Pause size={28} strokeWidth={1.75} aria-hidden="true" />
          )}
        </TimerButton>
        {phase === 'break' ? (
          <TimerButton
            label={t('run.skipBreak')}
            onClick={onSkipBreak}
            className="size-15 border border-border bg-surface text-ink"
          >
            <SkipForward size={20} strokeWidth={1.75} aria-hidden="true" />
          </TimerButton>
        ) : null}
      </div>
    </div>
  );
}

function TimerButton({
  label,
  ariaLabel,
  onClick,
  className,
  children,
}: {
  label: string;
  ariaLabel?: string;
  onClick: () => void;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-label={ariaLabel ?? label}
        onClick={onClick}
        className={cn(
          'inline-flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          className,
        )}
      >
        {children}
      </button>
      <span aria-hidden="true" className="text-xs text-ink-2">
        {label}
      </span>
    </div>
  );
}
