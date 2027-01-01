import {
  Ban,
  Check,
  CheckCheck,
  Circle,
  CircleAlert,
  Clock,
  CloudOff,
  type LucideIcon,
  Shield,
  TriangleAlert,
  X,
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
import {
  type HabitCardFacts,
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
import { TitleButton } from '@/lib/title-button';

export type HabitLogRowElement = 'div' | 'li';

/** A row of a day says its status; one outside a day says the facts of the habit in its place. */
export type HabitLogRowDayProps =
  | ({
      /** Where the habit stands today; it sets the icon and the tone of the status. */
      status: HabitCardStatus;
      /** The status in words, always visible, such as "To log", "Minimum met" or "Starts at 3:00 pm". */
      statusLabel: string;
    } & { [Fact in keyof HabitCardFacts]?: never })
  | ({
      status?: never;
      statusLabel?: never;
    } & HabitCardFacts);

export type HabitLogRowProps = HabitCardTitleProps &
  HabitLogRowDayProps & {
    /**
     * The ways to answer today, passed by the product: one to three small text Buttons, each in a
     * HabitLogRowAction, the primary last, such as "I didn't" and "I did it", or "Change" after an answer. A Button that cannot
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
    /**
     * The columns of the wide row: `habit` has the streak and up to three buttons; `goal` leaves the
     * streak out and takes one Button, with no HabitLogRowAction, so the progress gets the room.
     * Without a status the row has the columns of the facts.
     */
    columns?: 'goal' | 'habit';
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /**
     * How it is measured, in a Chip under the title, and how often it is due beside it. Its `info`
     * goes right after the title.
     */
    kind?: HabitCardKind;
    /** What a goal is for, on its own line under the kind; a habit has none. */
    objective?: HabitCardObjective;
    /**
     * Says a habit to quit went over its limit, such as "Over the limit"; a danger pill. Left out with
     * the `over-limit` status, whose own pill already says it.
     */
    overLimitLabel?: string;
    /** Says the last logs wait to sync, such as "Not synced"; an info pill. */
    pendingSyncLabel?: string;
    /**
     * The progress of the open period in one short line, such as "12 of 20 pages". It takes the
     * progress of the card and shows only its `summary`, or its `parts`, each in a column of its own
     * from the wide container on. An empty part keeps its column, so the ones after it line up.
     */
    progress?: Pick<HabitCardProgress, 'parts' | 'summary'>;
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
  missed: { icon: X, tone: 'danger' },
  'over-limit': { icon: Ban, tone: 'danger' },
  pending: { icon: Circle, tone: 'neutral' },
  protected: { icon: Shield, tone: 'gold' },
};

const rowColumns = {
  /** A row outside a day, with no status. */
  facts:
    '@wide:grid-cols-[minmax(0,12fr)_minmax(0,9fr)_minmax(0,12fr)_minmax(0,3fr)_minmax(0,15fr)]',
  goal: '@wide:grid-cols-[minmax(0,15fr)_minmax(0,8fr)_minmax(0,17fr)_minmax(0,6fr)]',
  habit:
    '@wide:grid-cols-[minmax(0,19fr)_minmax(0,16fr)_minmax(0,23fr)_minmax(0,6fr)_minmax(0,42fr)]',
} as const;

const progressColumns = {
  goal: '@wide:grid-cols-[minmax(0,4fr)_minmax(0,4fr)_minmax(0,9fr)]',
  /** The words of a part never split, such as "target", however narrow the container is. */
  habit: '@wide:grid-cols-[minmax(0,3fr)_minmax(min-content,4fr)_minmax(min-content,4fr)]',
} as const;

const actionsColumns = {
  goal: '@wide:col-start-4 @wide:grid-cols-1',
  habit: '@wide:col-start-5 @wide:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_minmax(0,7fr)]',
} as const;

const titleLinkClasses =
  'inline-flex min-h-6 items-center rounded-sm text-fg no-underline hover:underline hover:text-fg';

export interface HabitLogRowActionProps {
  /** One Button with `fullWidth`, of the variant of its column. */
  children: ReactNode;
  /** The column of the button, right to left by importance: `primary` is the last one. */
  column: 'ghost' | 'primary' | 'secondary';
}

const actionColumns: Record<HabitLogRowActionProps['column'], string> = {
  ghost: '@wide:col-start-1',
  secondary: '@wide:col-start-2',
  primary: '@wide:col-start-3',
};

/**
 * The place of one button of a HabitLogRow: from the wide container on, each variant keeps its
 * column in every row, and a row without it leaves the column empty.
 */
export function HabitLogRowAction({ children, column }: HabitLogRowActionProps) {
  return (
    <span
      data-column={column}
      className={cn('flex min-w-0 @wide:row-start-1', actionColumns[column])}
    >
      {children}
    </span>
  );
}

/**
 * One habit on Today as a line of a list, the compact version of the HabitCard: the category dot,
 * the title that leads to the detail, the status in words, the progress, the streak and the
 * buttons that answer it. In a narrow container the streak stays by the title, the status and the
 * progress go under it and the buttons last. Without a status it is a habit outside a day: its
 * rule, what it feeds, its horizon and its notices take those places.
 */
export function HabitLogRow(props: HabitLogRowProps) {
  const {
    actions,
    as: Root = 'div',
    atRiskLabel,
    className,
    color,
    columns = 'habit',
    divider = false,
    feeds,
    horizon,
    kind,
    notices = [],
    objective,
    overLimitLabel,
    pendingSyncLabel,
    progress,
    rules = [],
    status,
    statusLabel,
    streak: givenStreak,
    title,
  } = props;
  const statusStyle = status && statusStyles[status];
  const parts = progress?.parts ?? (progress ? [progress.summary] : []);
  const streak = columns === 'habit' ? givenStreak : undefined;

  const linkClasses = cn(titleLinkClasses, kind?.info && 'inline');
  let titleContent: ReactNode = title;
  if (props.link) {
    const child = Children.only(props.link);
    titleContent = isValidElement<{ className?: string }>(child)
      ? cloneElement(child, { className: linkClasses }, title)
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
      <a href={props.href} className={linkClasses}>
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
      {/* Wide, every row has the same columns, so the parts of a list line up from row to row, and an
          absent part leaves its column empty. Narrow, the grid only lifts the streak beside the title. */}
      <div
        data-part="layout"
        className={cn(
          'grid min-h-tap grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-3 gap-y-1 py-2 @wide:gap-x-3',
          rowColumns[statusStyle ? columns : 'facts'],
        )}
      >
        <span
          className={cn(
            'row-start-1 flex min-w-0 items-center gap-2 @wide:col-span-1',
            !streak && 'col-span-2',
          )}
        >
          <CategoryDot color={color} />
          <span className="flex min-w-0 flex-col gap-1">
            {/* The title is inline, so its info button follows the last word when it wraps. */}
            <span data-part="title" className="relative w-fit max-w-full min-w-0 break-words">
              <Text as="span" variant="label" className={cn(kind?.info && titleInfoRoom)}>
                {titleContent}
              </Text>
              {kind?.info && <HabitKindInfo {...kind.info} />}
            </span>
            {kind && <HabitKindLine as="span" className="gap-y-1" kind={kind} />}
            {objective && <HabitObjectiveLine objective={objective} />}
          </span>
        </span>
        <span
          data-part="status"
          className="col-span-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 empty:hidden @wide:col-span-1 @wide:col-start-2 @wide:row-start-1"
        >
          {statusStyle && (
            <StatusPill icon={statusStyle.icon} tone={statusStyle.tone}>
              {statusLabel}
            </StatusPill>
          )}
          {rules.length > 0 && <HabitRulesLine rules={rules} />}
          {overLimitLabel && status !== 'over-limit' && (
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
        </span>
        {progress && (
          <Text
            as="span"
            variant="caption"
            tone="muted"
            data-part="progress"
            className={cn(
              'col-span-2 row-start-3 tabular-nums @wide:col-span-1 @wide:col-start-3 @wide:row-start-1 @wide:grid @wide:gap-x-2',
              progressColumns[columns],
            )}
          >
            {parts.map((part, index) => (
              <span
                key={part || index}
                className={cn(columns === 'habit' && parts.length === 1 && '@wide:col-span-3')}
              >
                {part}
                {part !== '' && parts.slice(index + 1).some(Boolean) && (
                  <span className="@wide:hidden"> · </span>
                )}
              </span>
            ))}
          </Text>
        )}
        {(feeds || horizon) && (
          <span
            data-part="feeds"
            className="col-span-2 row-start-3 flex min-w-0 flex-col gap-1 @wide:col-span-1 @wide:col-start-3 @wide:row-start-1"
          >
            {feeds && <HabitFeedsLine feeds={feeds} />}
            {horizon && (
              <Text as="span" variant="caption" tone="muted">
                {horizon}
              </Text>
            )}
          </span>
        )}
        {streak && (
          <span className="col-start-2 row-start-1 flex flex-none @wide:col-start-4">
            <StreakFlame count={streak.count} label={streak.label} unit={streak.unit} />
          </span>
        )}
        {notices.length > 0 && (
          <HabitNotices
            notices={notices}
            className="col-span-2 row-start-4 @wide:col-span-1 @wide:col-start-5 @wide:row-start-1"
          />
        )}
        {actions && (
          <div
            className={cn(
              'col-span-2 row-start-4 flex flex-wrap items-center justify-end gap-2 pt-1',
              '@wide:col-span-1 @wide:row-start-1 @wide:grid @wide:pt-0',
              actionsColumns[columns],
            )}
          >
            {actions}
          </div>
        )}
      </div>
    </Root>
  );
}
