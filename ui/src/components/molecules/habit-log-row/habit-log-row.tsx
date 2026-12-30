import {
  Check,
  CheckCheck,
  Circle,
  CircleAlert,
  Clock,
  CloudOff,
  type LucideIcon,
  Minus,
  Shield,
  TriangleAlert,
} from 'lucide-react';
import { Children, cloneElement, isValidElement, type ReactNode } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { StreakFlame } from '@/components/atoms/streak-flame/streak-flame';
import { Text } from '@/components/atoms/text/text';
import type {
  HabitCardProgress,
  HabitCardStatus,
  HabitCardStreak,
  HabitCardTitleProps,
} from '@/components/organisms/habit-card/habit-card';
import { cn } from '@/lib/cn';
import { TitleButton } from '@/lib/title-button';

export type HabitLogRowElement = 'div' | 'li';

export type HabitLogRowProps = HabitCardTitleProps & {
  /**
   * The ways to answer today, passed by the product: one or two small text Buttons, the primary
   * first, such as "I did it" and "I didn't", or "Change" after an answer. A Button that cannot
   * log now carries its own `disabledReason`.
   */
  actions?: ReactNode;
  /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
  as?: HabitLogRowElement;
  /** Says the period is at risk (`at_risk`), such as "At risk this week"; a warning pill. */
  atRiskLabel?: string;
  /** Extra classes for layout, such as a margin; never to restyle the row. */
  className?: string;
  /** The colour of the habit's category, drawn as a dot before the title. */
  color: CategoryColor;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** Says a habit to quit went over its limit, such as "Over the limit"; a danger pill. */
  overLimitLabel?: string;
  /** Says the last logs wait to sync, such as "Not synced"; an info pill. */
  pendingSyncLabel?: string;
  /**
   * The progress of the open period in one short line, such as "12 of 20 pages". It takes the
   * progress of the card and shows only its `summary`.
   */
  progress?: Pick<HabitCardProgress, 'summary'>;
  /** Where the habit stands today; it sets the icon and the tone of the status. */
  status: HabitCardStatus;
  /** The status in words, always visible, such as "To log", "Minimum met" or "Starts at 3:00 pm". */
  statusLabel: string;
  /** The current streak, unlit at 0. */
  streak?: HabitCardStreak;
  /** The name of the habit, such as "Read". */
  title: string;
};

// The same icon and tone each status has on the HabitCard.
const statusStyles: Record<HabitCardStatus, { icon: LucideIcon; tone: StatusPillTone }> = {
  'goal-met': { icon: CheckCheck, tone: 'gold' },
  'in-progress': { icon: Clock, tone: 'info' },
  'min-met': { icon: Check, tone: 'success' },
  missed: { icon: Minus, tone: 'neutral' },
  pending: { icon: Circle, tone: 'neutral' },
  protected: { icon: Shield, tone: 'gold' },
};

const titleLinkClasses =
  'inline-flex min-h-6 items-center rounded-sm text-fg no-underline hover:underline hover:text-fg';

/**
 * One habit on Today as a line of a list, the compact version of the HabitCard: the category dot,
 * the title that leads to the detail, the status in words, the progress, the streak and the
 * buttons that answer it. In a narrow container the streak stays by the title, the status and the
 * progress go under it and the buttons last.
 */
export function HabitLogRow(props: HabitLogRowProps) {
  const {
    actions,
    as: Root = 'div',
    atRiskLabel,
    className,
    color,
    divider = false,
    overLimitLabel,
    pendingSyncLabel,
    progress,
    status,
    statusLabel,
    streak,
    title,
  } = props;
  const { icon, tone } = statusStyles[status];

  let titleContent: ReactNode = title;
  if (props.link) {
    const child = Children.only(props.link);
    titleContent = isValidElement<{ className?: string }>(child)
      ? cloneElement(child, { className: titleLinkClasses }, title)
      : child;
  } else if (props.onTitleClick) {
    titleContent = (
      <TitleButton title={title} hint={props.titleHint} onClick={props.onTitleClick} />
    );
  } else if (props.href) {
    titleContent = (
      <a href={props.href} className={titleLinkClasses}>
        {title}
      </a>
    );
  }

  return (
    <Root
      data-status={status}
      className={cn(
        '@container min-w-0 list-none',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      {/* The wide order is the order of the code; the grid only lifts the streak beside the title. */}
      <div
        data-part="layout"
        className="grid min-h-tap grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-3 gap-y-1 py-2 @wide:flex @wide:gap-x-4"
      >
        <span
          className={cn(
            'row-start-1 flex min-w-0 items-center gap-2 @wide:min-w-1/5 @wide:flex-1',
            !streak && 'col-span-2',
          )}
        >
          <CategoryDot color={color} />
          <Text as="span" variant="label" className="min-w-0 break-words">
            {titleContent}
          </Text>
        </span>
        <span className="col-span-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 @wide:justify-end">
          <StatusPill icon={icon} tone={tone}>
            {statusLabel}
          </StatusPill>
          {overLimitLabel && (
            <StatusPill icon={CircleAlert} tone="danger">
              {overLimitLabel}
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
          {progress && (
            <Text as="span" variant="caption" tone="muted" className="tabular-nums">
              {progress.summary}
            </Text>
          )}
        </span>
        {streak && (
          <span className="col-start-2 row-start-1 flex flex-none">
            <StreakFlame count={streak.count} label={streak.label} unit={streak.unit} />
          </span>
        )}
        {actions && (
          <div className="col-span-2 row-start-3 flex flex-wrap items-center gap-2 pt-1 @wide:flex-none @wide:flex-nowrap @wide:pt-0">
            {actions}
          </div>
        )}
      </div>
    </Root>
  );
}
