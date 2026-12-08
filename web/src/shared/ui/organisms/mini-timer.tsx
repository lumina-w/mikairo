import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/cn';
import type { FocusPhase } from '@/shared/ui/organisms/focus-timer';
import { formatClock } from '@/shared/ui/organisms/format-clock';

export interface MiniTimerProps {
  habitTitle: string;
  phase: FocusPhase;
  paused: boolean;
  remainingSec: number;
  cycle: number;
  cycles: number;
  placement: 'floating' | 'header';
  to?: string;
  onTogglePause: () => void;
}

/** Running session shortcut on every screen (Focus timer: MiniTimer): floating on mobile, a pill in the desktop header. */
export function MiniTimer({
  habitTitle,
  phase,
  paused,
  remainingSec,
  cycle,
  cycles,
  placement,
  to = '/sessions/active',
  onTogglePause,
}: MiniTimerProps) {
  const { t } = useTranslation('sessions');
  const phaseLabel = paused ? t('run.paused') : phase === 'focus' ? t('run.focus') : t('run.break');
  const dot = paused
    ? 'bg-ink-3'
    : phase === 'focus'
      ? 'bg-ember shadow-[0_0_0_4px_var(--k-ember-soft)]'
      : 'bg-primary shadow-[0_0_0_4px_var(--k-primary-soft)]';
  const toneText = paused
    ? 'text-ink-3'
    : phase === 'focus'
      ? 'text-ember-text'
      : 'text-primary-text';
  const pauseLabel = paused ? t('run.resume') : t('run.pause');
  const Icon = paused ? Play : Pause;

  if (placement === 'header') {
    return (
      <div className="flex h-10 items-center gap-2 rounded-full bg-ember-soft pr-1 pl-3 text-ember-text">
        <span aria-hidden="true" className={cn('size-2.5 flex-none rounded-full', dot)} />
        <Link
          to={to}
          className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="max-w-40 truncate">
            {habitTitle} · {phaseLabel}
          </span>
          <span className="text-md text-ink tabular-nums">{formatClock(remainingSec)}</span>
        </Link>
        <button
          type="button"
          aria-label={pauseLabel}
          onClick={onTogglePause}
          className="inline-flex size-8 items-center justify-center rounded-full bg-surface text-ink focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-x-3 bottom-[calc(var(--spacing-nav)+0.5rem)] z-30 flex min-h-15 animate-toast-in items-center gap-3 rounded-card border border-border bg-elevated px-3 shadow-float md:hidden">
      <span aria-hidden="true" className={cn('size-2.5 flex-none rounded-full', dot)} />
      <Link
        to={to}
        className="flex min-w-0 flex-1 items-center gap-3 py-2 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{habitTitle}</span>
          <span className={cn('block text-xs font-medium', toneText)}>
            {phaseLabel} · {t('run.cycle', { cycle, total: cycles })}
          </span>
        </span>
        <span className="flex-none text-xl font-semibold text-ink tabular-nums">
          {formatClock(remainingSec)}
        </span>
      </Link>
      <button
        type="button"
        aria-label={pauseLabel}
        onClick={onTogglePause}
        className="inline-flex size-tap flex-none items-center justify-center rounded-full bg-sunken text-ink focus-visible:outline-2 focus-visible:outline-primary"
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
