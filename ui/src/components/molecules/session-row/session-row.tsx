import { Slot } from '@radix-ui/react-slot';
import { ChevronRight, CircleCheck, type LucideIcon, Square, Timer } from 'lucide-react';
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type SessionRowElement = 'div' | 'li';

/** The `status` of a focus session, as the API sends it. */
export type SessionRowStatus = 'completed' | 'in_progress' | 'interrupted';

/** A static row, or a row that is itself the link to the session, such as its summary. */
export type SessionRowLinkProps =
  | {
      asChild?: false;
      children?: never;
      /** The address the row opens, such as `/sessions/:id/summary`; left out, the row is static. */
      href?: string;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the row. */
      asChild: true;
      /** The router link the row renders as, with its `to` and no content. */
      children: ReactElement;
      href?: never;
    };

export type SessionRowProps = SessionRowLinkProps & {
  /** `li` inside a list (`ul`) of sessions, `div` elsewhere. */
  as?: SessionRowElement;
  /** Extra classes for layout, such as a margin; never to restyle the row. */
  className?: string;
  /** The habit's category colour, drawn as a dot before the name. */
  color?: CategoryColor;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** When the session ended (`ended_at`), as an ISO 8601 date-time; left out while it runs. */
  endedAt?: string | null;
  /** The time focused without the pauses (`focused_seconds`), in seconds. */
  focusedSeconds: number;
  /** The name of the habit the session counted for. */
  habit: string;
  /** The BCP 47 locale of the times, the duration and the percentage, such as `es-CO`. */
  locale: string;
  /** The line of a session without a plan (`plan_progress_pct` is null), such as "No plan". */
  noPlanLabel: string;
  /**
   * The plan line from the formatted percentage, such as `(percent) => \`Plan ${percent}\``.
   */
  planLabel: (percent: string) => string;
  /** The share of the plan done (`plan_progress_pct`), from 0 to 100, or null with no plan. */
  planProgress: number | null;
  /** When the session started (`started_at`), as an ISO 8601 date-time. */
  startedAt: string;
  /** How the session stands: running, closed when its cycles or its block ended, or closed early. */
  status: SessionRowStatus;
  /** The status in words, such as "Completed", "Interrupted" or "In progress". */
  statusLabel: string;
  /** The person's IANA time zone, such as `America/Bogota`; the runtime's by default. */
  timeZone?: string;
};

const statusStyles: Record<SessionRowStatus, { icon: LucideIcon; tone: StatusPillTone }> = {
  completed: { icon: CircleCheck, tone: 'success' },
  in_progress: { icon: Timer, tone: 'info' },
  interrupted: { icon: Square, tone: 'neutral' },
};

const timeFormat: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/** The focused time as "50 min", "1 hr 20 min" or "45 sec", in the locale's short units. */
function formatFocused(seconds: number, locale: string) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const unit = (value: number, name: 'hour' | 'minute' | 'second') =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'short' }).format(
      value,
    );
  if (total < 60) return unit(total, 'second');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  if (hours === 0) return unit(minutes, 'minute');
  return minutes === 0 ? unit(hours, 'hour') : `${unit(hours, 'hour')} ${unit(minutes, 'minute')}`;
}

/** The ISO 8601 duration of the focused time, for the `datetime` of its `time` element. */
function isoDuration(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `PT${Math.floor(total / 3600)}H${Math.floor(total / 60) % 60}M${total % 60}S`;
}

const rowClasses = 'flex w-full min-h-tap items-center gap-stack py-2.5';
const interactiveClasses =
  'cursor-pointer text-start text-fg no-underline transition-control hover:bg-surface-sunken hover:text-fg focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]';

/**
 * One focus session in a history, such as today's on the Sessions page: the habit, when it ran,
 * how much of its plan got done, its status and the time focused. A row with `href` or `asChild`
 * is itself the link to the session, so its whole surface is the target.
 */
export function SessionRow(props: SessionRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    divider = false,
    endedAt,
    focusedSeconds,
    habit,
    locale,
    noPlanLabel,
    planLabel,
    planProgress,
    startedAt,
    status,
    statusLabel,
    timeZone,
  } = props;
  const time = new Intl.DateTimeFormat(locale, { ...timeFormat, timeZone });
  const when = endedAt
    ? time.formatRange(new Date(startedAt), new Date(endedAt))
    : time.format(new Date(startedAt));
  const plan =
    planProgress === null
      ? noPlanLabel
      : planLabel(
          new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
            Math.min(Math.max(planProgress, 0), 100) / 100,
          ),
        );
  const { icon, tone } = statusStyles[status];
  const linked = props.asChild === true || props.href !== undefined;

  // The spaces keep the parts apart in the accessible name of a linked row.
  const content: ReactNode = (
    <>
      {color && <CategoryDot color={color} />}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1">
          <Text as="span" variant="label" className="min-w-0 break-words">
            {habit}
          </Text>{' '}
          <StatusPill icon={icon} tone={tone}>
            {statusLabel}
          </StatusPill>
        </span>{' '}
        <Text as="span" variant="caption" tone="muted">
          <time dateTime={startedAt}>{when}</time>
          <span aria-hidden="true"> · </span> <span data-part="plan">{plan}</span>
        </Text>
      </span>{' '}
      <Text
        as="span"
        variant="bodySm"
        data-part="focused"
        className="shrink-0 whitespace-nowrap tabular-nums"
      >
        <time dateTime={isoDuration(focusedSeconds)}>{formatFocused(focusedSeconds, locale)}</time>
      </Text>
      {linked && <Icon icon={ChevronRight} tone="subtle" className="rtl:-scale-x-100" />}
    </>
  );

  let row: ReactNode;
  if (props.asChild) {
    const child = Children.only(props.children);
    row = (
      <Slot className={cn(rowClasses, interactiveClasses, 'px-inset-control')}>
        {isValidElement(child) ? cloneElement(child, undefined, content) : child}
      </Slot>
    );
  } else if (props.href !== undefined) {
    row = (
      <a href={props.href} className={cn(rowClasses, interactiveClasses, 'px-inset-control')}>
        {content}
      </a>
    );
  } else {
    row = <div className={rowClasses}>{content}</div>;
  }

  return (
    <Root
      data-status={status}
      className={cn('flex list-none', divider && 'border-border not-first:border-t', className)}
    >
      {row}
    </Root>
  );
}
