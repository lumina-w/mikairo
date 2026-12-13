import { CalendarDays, Check, CheckCheck, Minus, Play, Plus, Shield, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { formatNumber } from '@/shared/lib/format';
import { Button } from '@/shared/ui/atoms/button';
import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { ProgressBar } from '@/shared/ui/atoms/progress-bar';
import { progressTone } from '@/shared/ui/atoms/progress-tone';
import { StatusPill, type HabitStatus } from '@/shared/ui/atoms/status-pill';
import { StreakFlame } from '@/shared/ui/atoms/streak-flame';
import { CategoryTag } from '@/shared/ui/molecules/category-tag';
import { PeriodCounter, type DayDot } from '@/shared/ui/molecules/period-counter';

export type HabitCardKind = 'check' | 'quantity' | 'multi' | 'negative' | 'calendar';

export interface HabitCardData {
  id: string;
  title: string;
  kind: HabitCardKind;
  category?: { name: string; color: CategoryColor } | null;
  description?: string | null;
  /** Unit symbol already translated ("L", "min", "veces"). */
  unitLabel?: string;
  min: number;
  goal: number;
  value: number;
  streak: number;
  period?: {
    type: 'week' | 'month';
    target: number;
    done: number;
    days?: { label: string; name: string; state: DayDot }[];
  };
  segments?: { label: string; done: boolean }[];
  quickAdds?: number[];
  calendarBlock?: { label: string; live: boolean };
  nextMilestone?: number | null;
  /** Negative habits: what is avoided, e.g. "fumar". */
  negativeWhat?: string;
}

export interface HabitCardProps {
  habit: HabitCardData;
  status: HabitStatus;
  pendingSync?: boolean;
  atRisk?: boolean;
  inSession?: boolean;
  /** Optional note (missed, protected, goal messages). */
  note?: ReactNode;
  /** Plays the check animation (a new status was reached by a log). */
  justReached?: boolean;
  detailsHref: string;
  step?: number;
  onLog: (delta: number) => void;
  onToggleSegment?: (index: number) => void;
  onCleanDay?: () => void;
  onRelapse?: () => void;
  onStartSession?: () => void;
  onOpenSession?: () => void;
  headingLevel?: 2 | 3;
}

const control: Record<HabitStatus, string> = {
  pending: 'border-2 border-border bg-surface text-ink-3',
  'in-progress': 'border-2 border-primary bg-surface text-primary-text',
  'min-met': 'bg-success text-success-on',
  'goal-met': 'bg-achieve text-achieve-on',
  missed: 'bg-sunken text-ink-2',
  protected: 'bg-gold-soft text-gold-text',
};

function ControlIcon({ status }: { status: HabitStatus }) {
  const props = { size: 20, strokeWidth: 2, 'aria-hidden': true } as const;
  if (status === 'min-met') return <Check {...props} />;
  if (status === 'goal-met') return <CheckCheck {...props} />;
  if (status === 'missed') return <Minus {...props} />;
  if (status === 'protected') return <Shield {...props} />;
  if (status === 'in-progress') return <Plus {...props} />;
  return null;
}

/**
 * Habit card of Today in its five variants (Habit: HabitCard). Logging is
 * optimistic: the caller writes locally and the card updates at once.
 */
export function HabitCard({
  habit,
  status,
  pendingSync = false,
  atRisk = false,
  inSession = false,
  note,
  justReached = false,
  detailsHref,
  step = 1,
  onLog,
  onToggleSegment,
  onCleanDay,
  onRelapse,
  onStartSession,
  onOpenSession,
  headingLevel = 3,
}: HabitCardProps) {
  const { t, i18n } = useTranslation('today');
  const fmt = (n: number) => formatNumber(n, i18n.language);
  const unit = habit.unitLabel ? ` ${habit.unitLabel}` : '';
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const done = status === 'min-met' || status === 'goal-met';
  const valueText = `${fmt(habit.value)}${unit} / ${fmt(habit.goal)}${unit}, ${t('common:target.min', { value: `${fmt(habit.min)}${unit}` })}`;

  const statusControl =
    habit.kind === 'negative' ? null : (
      <button
        type="button"
        aria-label={
          habit.kind === 'check'
            ? t('card.markDone', { habit: habit.title })
            : t('card.log', { habit: habit.title })
        }
        aria-pressed={habit.kind === 'check' ? done : undefined}
        onClick={() => onLog(habit.kind === 'check' ? (done ? -1 : 1) : step)}
        className={cn(
          'inline-flex size-tap flex-none items-center justify-center rounded-full transition-colors duration-micro ease-kairo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          control[status],
          justReached && 'animate-check-pop',
        )}
      >
        <ControlIcon status={status} />
      </button>
    );

  return (
    <article
      aria-labelledby={`habit-${habit.id}-title`}
      className={cn(
        'flex flex-col gap-3 rounded-card border bg-surface p-4 transition-colors duration-micro ease-kairo',
        inSession ? 'border-ember' : 'border-border',
      )}
    >
      <div className="flex items-start gap-3">
        {statusControl}
        <div className="min-w-0 flex-1">
          <Heading
            id={`habit-${habit.id}-title`}
            className="text-base leading-[1.375rem] font-semibold text-ink"
          >
            <Link
              to={detailsHref}
              className="rounded-sm text-ink hover:underline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {habit.title}
            </Link>
          </Heading>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-ink-2">
            {habit.category ? (
              <CategoryTag name={habit.category.name} color={habit.category.color} />
            ) : null}
            {habit.calendarBlock ? (
              <span className="inline-flex items-center gap-1 text-info-text">
                <CalendarDays size={13} strokeWidth={1.75} aria-hidden="true" />
                {habit.calendarBlock.label}
              </span>
            ) : null}
            {habit.description ? <span className="min-w-0">{habit.description}</span> : null}
          </div>
        </div>
        <StreakFlame days={habit.streak} animate={justReached} />
      </div>

      {habit.kind === 'quantity' ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-tap items-stretch overflow-hidden rounded-control border border-border">
            <button
              type="button"
              aria-label={t('card.subtract', { amount: `${fmt(step)}${unit}` })}
              disabled={habit.value <= 0}
              onClick={() => onLog(-step)}
              className="inline-flex w-tap items-center justify-center text-ink-2 hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:opacity-45"
            >
              <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <output
              aria-live="polite"
              className="flex min-w-15 items-center justify-center text-base font-semibold text-ink tabular-nums"
            >
              {fmt(habit.value)}
            </output>
            <button
              type="button"
              aria-label={t('card.add', { amount: `${fmt(step)}${unit}` })}
              onClick={() => onLog(step)}
              className="inline-flex w-tap items-center justify-center text-primary-text hover:bg-sunken focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            >
              <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          {/* A quick add equal to the step is the stepper's + button already (one control per action). */}
          {habit.quickAdds
            ?.filter((amount) => amount !== step)
            .map((amount) => (
              <button
                key={amount}
                type="button"
                aria-label={t('card.add', { amount: `${fmt(amount)}${unit}` })}
                onClick={() => onLog(amount)}
                className="inline-flex h-tap items-center rounded-full border border-border bg-sunken px-3.5 text-sm font-medium text-ink hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary"
              >
                +{fmt(amount)}
                {unit}
              </button>
            ))}
        </div>
      ) : null}

      {habit.kind === 'multi' && habit.segments ? (
        <div className="grid grid-cols-3 gap-2">
          {habit.segments.map((segment, index) => (
            <button
              key={index}
              type="button"
              aria-pressed={segment.done}
              onClick={() => onToggleSegment?.(index)}
              className={cn(
                'inline-flex h-tap items-center justify-center gap-1.5 rounded-control text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                segment.done
                  ? 'bg-success-soft text-success-text'
                  : 'border border-dashed border-border text-ink-2 hover:bg-sunken',
              )}
            >
              {segment.done ? (
                <Check size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              {segment.label}
            </button>
          ))}
        </div>
      ) : null}

      {habit.kind === 'negative' ? (
        <div className="flex flex-col gap-3">
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-success-text tabular-nums">
              {habit.streak}
            </span>
            <span className="text-sm text-ink-2">
              {t('card.daysWithout', { what: habit.negativeWhat ?? habit.title })}
            </span>
            {habit.nextMilestone ? (
              <span className="text-xs text-ink-2">
                · {t('card.nextMilestone', { days: habit.nextMilestone })}
              </span>
            ) : null}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              className="min-w-35 flex-1"
              icon={<Check size={18} strokeWidth={2} aria-hidden="true" />}
              onClick={onCleanDay}
              disabled={done}
            >
              {t('card.cleanDay')}
            </Button>
            <Button variant="secondary" onClick={onRelapse}>
              {t('card.relapse')}
            </Button>
          </div>
        </div>
      ) : null}

      {habit.period ? (
        <PeriodCounter
          period={habit.period.type}
          done={habit.period.done}
          target={habit.period.target}
          days={habit.period.days}
        />
      ) : null}

      {habit.kind !== 'negative' ? (
        <div className="flex flex-col gap-2">
          <ProgressBar
            value={habit.value}
            min={habit.min}
            goal={habit.goal}
            tone={
              status === 'missed'
                ? 'muted'
                : status === 'protected'
                  ? 'gold'
                  : progressTone(habit.value, habit.min, habit.goal)
            }
            label={habit.title}
            valueText={valueText}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink-2 tabular-nums">
              <span className="font-bold text-ink">
                {fmt(habit.value)}
                {unit}
              </span>{' '}
              · {t('common:target.minGoal', { min: fmt(habit.min), goal: fmt(habit.goal) })}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {pendingSync ? <StatusPill kind="pending-sync" /> : null}
              {atRisk && !done ? <StatusPill kind="at-risk" /> : null}
              <StatusPill kind={status} />
            </div>
          </div>
        </div>
      ) : pendingSync || status === 'min-met' ? (
        <div className="flex flex-wrap justify-end gap-1.5">
          {pendingSync ? <StatusPill kind="pending-sync" /> : null}
          {status === 'min-met' ? (
            <StatusPill kind="min-met" label={t('common:status.cleanDay')} />
          ) : null}
        </div>
      ) : null}

      {habit.kind === 'calendar' ? (
        inSession ? (
          <Button
            fullWidth
            variant="ember"
            icon={<Timer size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onOpenSession}
          >
            {t('card.viewSession')}
          </Button>
        ) : (
          <Button
            fullWidth
            variant={habit.calendarBlock?.live ? 'primary' : 'outline'}
            icon={<Play size={18} strokeWidth={1.75} aria-hidden="true" />}
            onClick={onStartSession}
          >
            {t('card.startSession')}
          </Button>
        )
      ) : null}

      {note ? <p className="text-caption text-ink-2">{note}</p> : null}
    </article>
  );
}
