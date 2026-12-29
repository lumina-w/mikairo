import { Slot } from '@radix-ui/react-slot';
import {
  CalendarCheck,
  CalendarX,
  ChartColumn,
  ChevronRight,
  Compass,
  Download,
  Flag,
  Flame,
  Gauge,
  HeartCrack,
  Hourglass,
  type LucideIcon,
  TrendingDown,
  Unlink,
} from 'lucide-react';
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

export type NoticeRowElement = 'div' | 'li';

/** The `type` of a notification, as the API sends it. */
export type NoticeRowType =
  | 'calendar_link_broken'
  | 'calendar_sync_error'
  | 'checkpoint_unplanned'
  | 'review_open'
  | 'checkpoint_window_open'
  | 'export_ready'
  | 'goal_closed'
  | 'goal_progress'
  | 'habit_horizon_closed'
  | 'limit_proposal'
  | 'milestone'
  | 'report_ready'
  | 'streak_lost';

/** A notice that opens what it is about, or a static one whose habit or goal was deleted. */
export type NoticeRowLinkProps =
  | {
      asChild?: false;
      children?: never;
      dialog?: never;
      /**
       * The address the notice opens, such as the habit or the report; left out, the row is static,
       * as for a notice whose habit or goal was deleted.
       */
      href?: string;
    }
  | {
      /** Renders its only child, such as a router's `Link` with its `to`, as the row. */
      asChild: true;
      /** The router link the row renders as, with its `to` and no content. */
      children: ReactElement;
      dialog?: never;
      href?: never;
    }
  | {
      asChild?: false;
      children?: never;
      /** Makes the row a button that opens the detail of the notice in a dialog, in `onOpen`. */
      dialog: true;
      href?: never;
    };

/** A read notice, or an unread one (`read_at` is null) with the words of its dot. */
export type NoticeRowReadProps =
  | {
      /** Whether the notice is unread (`read_at` is null): a bolder title and a dot at the end. */
      unread?: false;
      unreadLabel?: never;
    }
  | {
      /** Whether the notice is unread (`read_at` is null): a bolder title and a dot at the end. */
      unread: true;
      /** What the unread dot says to assistive technology, such as "Unread". */
      unreadLabel: string;
    };

export type NoticeRowProps = NoticeRowLinkProps &
  NoticeRowReadProps & {
    /** `li` inside a list (`ul`) of notices, `div` elsewhere. */
    as?: NoticeRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** When the notice was written (`created_at`), as an ISO 8601 date-time. */
    createdAt: string;
    /**
     * The second line before the time, such as the habit's name or the period of a report, in the
     * product's language; left out, the line holds the time alone.
     */
    detail?: string;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** The BCP 47 locale of the date and time, such as `es-CO`. */
    locale: string;
    /**
     * Runs when the person opens the notice, before a link is followed, so the product marks it read
     * (`read_at`) and, with `dialog`, shows its detail.
     */
    onOpen?: () => void;
    /**
     * Says why a static notice has no link, such as "The habit was deleted", shown after the time.
     */
    targetDeletedLabel?: string;
    /** The person's IANA time zone, such as `America/Bogota`; the runtime's by default. */
    timeZone?: string;
    /** What happened, in the product's language, rendered from the type and its payload. */
    title: string;
    /** The kind of notice: it picks the icon and its colour. */
    type: NoticeRowType;
  };

const typeStyles: Record<NoticeRowType, { icon: LucideIcon; tile: string }> = {
  calendar_link_broken: { icon: Unlink, tile: 'bg-warning-subtle text-warning-text' },
  calendar_sync_error: { icon: CalendarX, tile: 'bg-danger-subtle text-danger-text' },
  checkpoint_unplanned: { icon: Hourglass, tile: 'bg-warning-subtle text-warning-text' },
  review_open: { icon: Compass, tile: 'bg-action-subtle text-action-text' },
  checkpoint_window_open: { icon: Compass, tile: 'bg-action-subtle text-action-text' },
  export_ready: { icon: Download, tile: 'bg-info-subtle text-info-text' },
  goal_closed: { icon: Flag, tile: 'bg-success-subtle text-success-text' },
  goal_progress: { icon: TrendingDown, tile: 'bg-warning-subtle text-warning-text' },
  habit_horizon_closed: { icon: CalendarCheck, tile: 'bg-success-subtle text-success-text' },
  limit_proposal: { icon: Gauge, tile: 'bg-action-subtle text-action-text' },
  milestone: { icon: Flame, tile: 'bg-streak-subtle text-streak-text' },
  report_ready: { icon: ChartColumn, tile: 'bg-info-subtle text-info-text' },
  streak_lost: { icon: HeartCrack, tile: 'bg-danger-subtle text-danger-text' },
};

const timeFormat: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
};

const rowClasses = 'flex w-full min-h-tap items-center gap-stack py-2.5';
const interactiveClasses =
  'cursor-pointer text-start text-fg no-underline transition-control hover:bg-surface-sunken hover:text-fg focus-visible:outline-offset-[calc(var(--mk-border-width-focus)*-1)]';

/**
 * One notice of the Notifications list: an icon by type, what happened, an optional detail and
 * when, and a dot while it is unread. A row with `href` or `asChild` is itself the link to what
 * the notice is about, and opening it runs `onOpen` so the product marks it read; a notice whose
 * habit or goal was deleted is a static row.
 */
export function NoticeRow(props: NoticeRowProps) {
  const {
    as: Root = 'div',
    className,
    createdAt,
    detail,
    divider = false,
    locale,
    onOpen,
    targetDeletedLabel,
    timeZone,
    title,
    type,
    unread = false,
    unreadLabel,
  } = props;
  const { icon, tile } = typeStyles[type];
  const when = new Intl.DateTimeFormat(locale, { ...timeFormat, timeZone }).format(
    new Date(createdAt),
  );
  const linked = props.asChild === true || props.dialog === true || props.href !== undefined;

  // The spaces keep the parts apart in the accessible name of a linked row.
  const content: ReactNode = (
    <>
      <span
        aria-hidden="true"
        data-part="icon"
        className={cn(
          'flex size-(--mk-size-control-sm) shrink-0 items-center justify-center rounded-control',
          tile,
        )}
      >
        <Icon icon={icon} size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <Text
          as="span"
          variant={unread ? 'label' : 'bodySm'}
          data-part="title"
          className="max-w-full break-words"
        >
          {title}
        </Text>{' '}
        <Text as="span" variant="caption" tone="muted">
          {detail && (
            <>
              <span data-part="detail">{detail}</span>
              <span aria-hidden="true"> · </span>{' '}
            </>
          )}
          <time dateTime={createdAt}>{when}</time>
          {!linked && targetDeletedLabel && (
            <>
              <span aria-hidden="true"> · </span>{' '}
              <span data-part="deleted" className="text-fg-subtle">
                {targetDeletedLabel}
              </span>
            </>
          )}
        </Text>
      </span>
      {unread && unreadLabel && (
        <>
          {' '}
          <span className="inline-flex flex-none">
            <span
              aria-hidden="true"
              data-part="dot"
              className="size-(--mk-size-indicator-dot) rounded-full bg-action shadow-(--mk-shadow-marker)"
            />
            <VisuallyHidden>{unreadLabel}</VisuallyHidden>
          </span>
        </>
      )}
      {linked && <Icon icon={ChevronRight} tone="subtle" className="rtl:-scale-x-100" />}
    </>
  );

  let row: ReactNode;
  if (props.asChild) {
    const child = Children.only(props.children);
    row = (
      <Slot className={cn(rowClasses, interactiveClasses, 'px-inset-control')} onClick={onOpen}>
        {isValidElement(child) ? cloneElement(child, undefined, content) : child}
      </Slot>
    );
  } else if (props.dialog) {
    row = (
      <button
        type="button"
        aria-haspopup="dialog"
        className={cn(rowClasses, interactiveClasses, 'px-inset-control')}
        onClick={onOpen}
      >
        {content}
      </button>
    );
  } else if (props.href !== undefined) {
    row = (
      <a
        href={props.href}
        className={cn(rowClasses, interactiveClasses, 'px-inset-control')}
        onClick={onOpen}
      >
        {content}
      </a>
    );
  } else {
    row = <div className={cn(rowClasses, 'px-inset-control')}>{content}</div>;
  }

  return (
    <Root
      data-type={type}
      data-unread={unread ? '' : undefined}
      className={cn('flex list-none', divider && 'border-border not-first:border-t', className)}
    >
      {row}
    </Root>
  );
}
