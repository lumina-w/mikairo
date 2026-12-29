import {
  Check,
  CheckCheck,
  Circle,
  Clock,
  CloudOff,
  type LucideIcon,
  Minus,
  Shield,
  TriangleAlert,
} from 'lucide-react';
import {
  Children,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useId,
} from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { DayDot, type DayDotState } from '@/components/atoms/day-dot/day-dot';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import {
  StatusControl,
  type StatusControlStatus,
} from '@/components/atoms/status-control/status-control';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { StreakFlame, type StreakFlameUnit } from '@/components/atoms/streak-flame/streak-flame';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** Where the habit stands today; it sets the control, the pill and the bar. */
export type HabitCardStatus = StatusControlStatus;

/** The progress of the open period against the minimum and the target (`period`). */
export interface HabitCardProgress {
  /** The target of the period (`target`), which fills the bar. */
  max: number;
  /** The minimum of the period (`minimum`), marked on the bar when below the target. */
  minimum?: number;
  /** The line under the bar, such as "1.2 L · min 1.5 L · target 2 L". */
  summary: string;
  /** The total so far (`total_value`). */
  value: number;
  /** The progress in words, read as the bar's value, such as "1.2 L of 2 L, minimum 1.5 L". */
  valueText: string;
}

/** One day of a habit due on some days of the week. */
export interface HabitCardDay {
  /** The day and its state in words, such as "Monday: done". */
  label: string;
  /** The short weekday, such as "M". */
  letter: string;
  /** Done, scheduled or not scheduled. */
  state: DayDotState;
}

/** The current streak of the habit, drawn as a StreakFlame. */
export interface HabitCardStreak {
  /** The current streak (`streak.current`), in `unit`. */
  count: number;
  /** The accessible name of the streak, such as "14 day streak". */
  label: string;
  /** What the streak counts, from the habit's frequency; `days` by default. */
  unit?: StreakFlameUnit;
}

/** The title leads to the habit's detail: an address, a router link, or nothing. */
export type HabitCardTitleProps =
  | {
      /** The address of the habit's detail, such as "/habits/3f2c…". */
      href?: string;
      link?: never;
    }
  | {
      href?: never;
      /** A router link the title renders as, with its `to` and no content. */
      link: ReactElement;
    };

export type HabitCardProps = HabitCardTitleProps & {
  /**
   * The ways to log today, passed by the product: a serving Button such as "+250 ml", a Button
   * that opens the log sheet, or "Start session" for a calendar habit.
   */
  actions?: ReactNode;
  /** `li` inside a list (`ul`) of habits, `article` elsewhere. */
  as?: 'article' | 'li';
  /** Says the period is at risk (`at_risk`), such as "At risk this week"; a warning pill. */
  atRiskLabel?: string;
  /** Plays the control's pop when a log has just reached the minimum or the target. */
  celebrate?: boolean;
  /** Extra classes for layout, such as a grid cell; never to restyle the component. */
  className?: string;
  /** The colour of the habit's category, drawn as a dot in the meta line. */
  color: CategoryColor;
  /**
   * The name of the status control: the action when it is a button, such as "Mark Meditate done",
   * or the habit and its status when it is not, such as "Drink water: in progress".
   */
  controlLabel: string;
  /** The heading level of the title, from its place in the page; 3 by default. */
  headingLevel?: 2 | 3 | 4;
  /**
   * The meta line after the category dot, such as "Health · Today 8:00 to 12:00": the category,
   * the calendar block and the description, joined by the product.
   */
  meta?: string;
  /** A line under the footer for a missed, protected or complete day, such as "A freeze kept your streak". */
  note?: string;
  /**
   * Makes the control a button: it logs 1 for a yes or no habit, or opens the log sheet. Left out,
   * the control only shows the status.
   */
  onStatusClick?: () => void;
  /** Says the last logs wait to sync, such as "Not synced"; an info pill. */
  pendingSyncLabel?: string;
  /** Makes the control a toggle for a yes or no habit: `true` once done today. */
  pressed?: boolean;
  /** The progress of the open period; Today passes it for every habit, also once complete. */
  progress?: HabitCardProgress;
  /** Where the habit stands today. */
  status: HabitCardStatus;
  /** The status in words, such as "In progress" or "Minimum met". */
  statusLabel: string;
  /** The current streak; Today passes it for every habit, unlit at 0. */
  streak?: HabitCardStreak;
  /** The name of the habit, such as "Drink water". */
  title: string;
  /** The days of a habit due on some weekdays, with the count, such as "2 of 3 this week". */
  week?: { days: HabitCardDay[]; summary: string };
};

const statusStyles: Record<
  HabitCardStatus,
  { bar: ProgressBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  'goal-met': { bar: 'achievement', icon: CheckCheck, tone: 'gold' },
  'in-progress': { bar: 'action', icon: Clock, tone: 'info' },
  'min-met': { bar: 'success', icon: Check, tone: 'success' },
  missed: { bar: 'action', icon: Minus, tone: 'neutral' },
  pending: { bar: 'action', icon: Circle, tone: 'neutral' },
  protected: { bar: 'action', icon: Shield, tone: 'gold' },
};

const titleLinkClasses = 'rounded-sm text-fg no-underline hover:underline hover:text-fg';

/**
 * One habit on Today: the status control, the title that leads to its detail, the category and
 * block line, the streak, the days of the week for weekday habits, the ways to log today, the
 * progress against the minimum and the target, and the status, sync and risk pills.
 */
export function HabitCard(props: HabitCardProps) {
  const {
    actions,
    as = 'article',
    atRiskLabel,
    celebrate,
    className,
    color,
    controlLabel,
    headingLevel = 3,
    meta,
    note,
    onStatusClick,
    pendingSyncLabel,
    pressed,
    progress,
    status,
    statusLabel,
    streak,
    title,
    week,
  } = props;
  const titleId = useId();
  const { bar, icon, tone } = statusStyles[status];

  let titleContent: ReactNode = title;
  if (props.link) {
    const child = Children.only(props.link);
    titleContent = isValidElement<{ className?: string }>(child)
      ? cloneElement(child, { className: titleLinkClasses }, title)
      : child;
  } else if (props.href) {
    titleContent = (
      <a href={props.href} className={titleLinkClasses}>
        {title}
      </a>
    );
  }

  return (
    <Card as={as} aria-labelledby={titleId} padding="md" className={cn('list-none', className)}>
      <div data-slot="habit-card" data-status={status} className="flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <StatusControl
            celebrate={celebrate}
            label={controlLabel}
            onClick={onStatusClick ? () => onStatusClick() : undefined}
            pressed={onStatusClick ? pressed : undefined}
            status={status}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
            <Text
              as={`h${headingLevel}` as const}
              id={titleId}
              variant="title"
              className="break-words"
            >
              {titleContent}
            </Text>
            {meta && (
              <span className="flex min-w-0 items-center gap-2">
                <CategoryDot color={color} />
                <Text as="span" variant="caption" tone="muted">
                  {meta}
                </Text>
              </span>
            )}
          </div>
          {streak && (
            <span className="flex-none">
              <StreakFlame count={streak.count} label={streak.label} unit={streak.unit} />
            </span>
          )}
        </div>
        {week && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ol className="m-0 flex list-none gap-0.75 p-0">
              {week.days.map((day, index) => (
                <li key={`${day.letter}-${index}`}>
                  <DayDot label={day.label} letter={day.letter} state={day.state} />
                </li>
              ))}
            </ol>
            <Text
              as="span"
              variant="bodySm"
              className="flex-none whitespace-nowrap font-(weight:--mk-font-weight-semibold) tabular-nums"
            >
              {week.summary}
            </Text>
          </div>
        )}
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        {progress && (
          <ProgressBar
            disabled={status === 'missed'}
            label={title}
            max={progress.max}
            minimum={progress.minimum}
            tone={bar}
            value={progress.value}
            valueText={progress.valueText}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {progress ? (
            <Text as="span" variant="caption" tone="muted" className="tabular-nums">
              {progress.summary}
            </Text>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-1">
            {pendingSyncLabel && (
              <StatusPill icon={CloudOff} tone="info">
                {pendingSyncLabel}
              </StatusPill>
            )}
            {atRiskLabel && (
              <StatusPill icon={TriangleAlert} tone="warning">
                {atRiskLabel}
              </StatusPill>
            )}
            <StatusPill icon={icon} tone={tone}>
              {statusLabel}
            </StatusPill>
          </div>
        </div>
        {note && (
          <Text variant="bodySm" tone="muted">
            {note}
          </Text>
        )}
      </div>
    </Card>
  );
}
