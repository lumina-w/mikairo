import {
  Ban,
  Check,
  CheckCheck,
  Circle,
  Clock,
  CloudOff,
  type LucideIcon,
  Shield,
  TriangleAlert,
  X,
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
import {
  type HabitCardFacts,
  type HabitCardFeeds,
  type HabitCardNotice,
  HabitFeedsLine,
  HabitNotices,
  HabitRulesLine,
} from '@/lib/habit-facts';
import {
  type HabitCardKind,
  type HabitCardObjective,
  HabitKindInfo,
  HabitKindLine,
  HabitObjectiveLine,
  titleInfoRoom,
} from '@/lib/habit-kind';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

/** Where the habit stands today; it sets the control, the pill and the bar. */
export type HabitCardStatus = StatusControlStatus;

/** The progress of the open period against the minimum and the target (`period`). */
export interface HabitCardProgress {
  /** The target of the period (`target`), which fills the bar. */
  max: number;
  /** The minimum of the period (`minimum`), marked on the bar when below the target. */
  minimum?: number;
  /** The pieces of `summary`, such as "1.2 L", "min 1.5 L" and "target 2 L", which a list lines up. */
  parts?: readonly string[];
  /** The line under the bar, such as "1.2 L · min 1.5 L · target 2 L". */
  summary: string;
  /** The fill of the bar when it does not follow the status of the day, such as one day of a week. */
  tone?: ProgressBarTone;
  /** The total so far (`total_value`). */
  value: number;
  /** The progress in words, read as the bar's value, such as "1.2 L of 2 L, minimum 1.5 L". */
  valueText: string;
}

/** One day of the week of the habit. */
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

/** The title leads to the habit's detail: an address, a router link, a dialog, or nothing. */
export type HabitCardTitleProps =
  | (Extract<TitleActionProps, { titleHint: string }> & { href?: never; link?: never })
  | {
      /** The address of the habit's detail, such as "/habits/3f2c…". */
      href?: string;
      link?: never;
      onTitleClick?: never;
      titleHint?: never;
    }
  | {
      href?: never;
      /** A router link the title renders as, with its `to` and no content. */
      link: ReactElement;
      onTitleClick?: never;
      titleHint?: never;
    };

export type { HabitCardFacts, HabitCardFeeds, HabitCardKind, HabitCardNotice };

/** Where the habit stands on a day: all of it, or nothing on a page that is not about a day. */
export type HabitCardStatusProps =
  | {
      /** The name of the status circle: the habit and its status, such as "Drink water: in progress". */
      controlLabel: string;
      /** Where the habit stands today; left out with its words where the page is not about a day. */
      status: HabitCardStatus;
      /** The status in words, such as "Not logged yet", "Minimum met" or "Starts at 3:00 PM". */
      statusLabel: string;
    }
  | {
      controlLabel?: never;
      status?: never;
      statusLabel?: never;
    };

export type HabitCardProps = HabitCardTitleProps &
  HabitCardStatusProps &
  HabitCardFacts & {
    /**
     * The ways to log the day, always Buttons with a visible text and never two of one variant: the
     * main one last, at the right, such as "Log" and "+250 ml", or "Start session" for a calendar habit.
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
    /** The heading level of the title, from its place in the page; 3 by default. */
    headingLevel?: 2 | 3 | 4;
    /**
     * What sort of habit it is, under the title: a chip that says how it is measured, such as "Yes or
     * no" or "Time", and how often it is due, such as "3 times a week". Its `info` goes right after
     * the title.
     */
    kind?: HabitCardKind;
    /**
     * The meta line after the category dot, such as "Health · Today 8:00 to 12:00": the category,
     * the calendar block and the description, joined by the product.
     */
    meta?: string;
    /** A last line, such as why the day cannot be logged yet or "A freeze kept your streak". */
    note?: string;
    /** What a goal is for, on its own line under the meta line; a habit has none. */
    objective?: HabitCardObjective;
    /** Says the last logs wait to sync, such as "Not synced"; an info pill. */
    pendingSyncLabel?: string;
    /** The progress of the open period; Today passes it for every habit, also once complete. */
    progress?: HabitCardProgress;
    /** The current streak; Today passes it for every habit, unlit at 0. */
    streak?: HabitCardStreak;
    /** The name of the habit, such as "Drink water". */
    title: string;
    /** The seven days of the week, with the count, such as "2 of 3 this week". */
    week?: { days: HabitCardDay[]; summary: string };
  };

const statusStyles: Record<
  HabitCardStatus,
  { bar: ProgressBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  'goal-met': { bar: 'achievement', icon: CheckCheck, tone: 'gold' },
  'in-progress': { bar: 'action', icon: Clock, tone: 'info' },
  'min-met': { bar: 'success', icon: Check, tone: 'success' },
  missed: { bar: 'action', icon: X, tone: 'danger' },
  'over-limit': { bar: 'action', icon: Ban, tone: 'danger' },
  pending: { bar: 'action', icon: Circle, tone: 'neutral' },
  protected: { bar: 'action', icon: Shield, tone: 'gold' },
};

const titleLinkClasses = 'rounded-sm text-fg no-underline hover:underline hover:text-fg';

/**
 * One habit, with the same parts in the same order whatever it measures: the title that
 * leads to its detail with its category line and streak, the status in words, the progress against
 * the minimum and the target, the days of the week and the ways to log the day. A page
 * that is not about a day leaves the status out and shows the rule of the habit, what it feeds, its
 * horizon and its notices.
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
    feeds,
    headingLevel = 3,
    horizon,
    kind,
    meta,
    note,
    notices = [],
    objective,
    pendingSyncLabel,
    progress,
    rules = [],
    status,
    statusLabel,
    streak,
    title,
    week,
  } = props;
  const titleId = useId();
  const statusStyle = status && statusStyles[status];

  let titleContent: ReactNode = title;
  if (props.link) {
    const child = Children.only(props.link);
    titleContent = isValidElement<{ className?: string }>(child)
      ? cloneElement(child, { className: titleLinkClasses }, title)
      : child;
  } else if (props.onTitleClick) {
    titleContent = (
      <TitleButton
        title={title}
        hint={props.titleHint}
        onClick={props.onTitleClick}
        inline={!!kind?.info}
      />
    );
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
          {status && <StatusControl celebrate={celebrate} label={controlLabel} status={status} />}
          <div className="flex min-w-0 flex-1 flex-col gap-1 pt-0.5">
            {/* The heading is inline, so its info button follows the last word when it wraps, and
                stays out of the name of the card. */}
            <div data-part="title" className="relative w-fit max-w-full break-words">
              <Text
                as={`h${headingLevel}` as const}
                id={titleId}
                variant="title"
                className={cn(kind?.info && titleInfoRoom)}
              >
                {titleContent}
              </Text>
              {kind?.info && <HabitKindInfo {...kind.info} />}
            </div>
            {meta && (
              <span className="flex min-w-0 items-center gap-2">
                <CategoryDot color={color} />
                <Text as="span" variant="caption" tone="muted">
                  {meta}
                </Text>
              </span>
            )}
            {objective && <HabitObjectiveLine objective={objective} />}
          </div>
          {streak && (
            <span className="flex-none">
              <StreakFlame count={streak.count} label={streak.label} unit={streak.unit} />
            </span>
          )}
        </div>
        {kind && <HabitKindLine kind={kind} />}
        {(statusStyle || atRiskLabel || pendingSyncLabel) && (
          <div data-part="status" className="flex flex-wrap gap-1">
            {statusStyle && (
              <StatusPill icon={statusStyle.icon} tone={statusStyle.tone}>
                {statusLabel}
              </StatusPill>
            )}
            {atRiskLabel && (
              <StatusPill icon={TriangleAlert} tone="warning">
                {atRiskLabel}
              </StatusPill>
            )}
            {pendingSyncLabel && (
              <StatusPill icon={CloudOff} tone="info">
                {pendingSyncLabel}
              </StatusPill>
            )}
          </div>
        )}
        {rules.length > 0 && <HabitRulesLine rules={rules} />}
        {feeds && <HabitFeedsLine feeds={feeds} />}
        {horizon && (
          <Text as="span" variant="caption" tone="muted">
            {horizon}
          </Text>
        )}
        {notices.length > 0 && <HabitNotices notices={notices} />}
        {progress && (
          <div className="flex flex-col gap-1">
            <ProgressBar
              disabled={(status === 'missed' || status === 'over-limit') && progress.value === 0}
              label={title}
              max={progress.max}
              minimum={progress.minimum}
              tone={progress.tone ?? statusStyle?.bar}
              value={progress.value}
              valueText={progress.valueText}
            />
            <Text as="span" variant="caption" tone="muted" className="tabular-nums">
              {progress.summary}
            </Text>
          </div>
        )}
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
        {actions && (
          <div data-part="actions" className="flex flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        )}
        {note && (
          <Text variant="bodySm" tone="muted">
            {note}
          </Text>
        )}
      </div>
    </Card>
  );
}
