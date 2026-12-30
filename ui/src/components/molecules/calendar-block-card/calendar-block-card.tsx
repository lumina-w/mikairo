import { CircleDot, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/atoms/card/card';
import { CategoryDot } from '@/components/atoms/category-dot/category-dot';
import { Icon } from '@/components/atoms/icon/icon';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

/** A block in progress says so in a pill and takes its colour on the border; another shows its time. */
export type CalendarBlockCardLiveProps =
  | {
      /** The block is in progress now (`in_progress`). */
      live?: false;
      /** Says the block is in progress, such as "Now". Required with `live`. */
      liveLabel?: never;
    }
  | {
      live: true;
      liveLabel: string;
    };

export type CalendarBlockCardProps = CalendarBlockCardLiveProps &
  TitleActionProps & {
    /** What the block offers, such as a primary Button "Start session" while it is startable. */
    action?: ReactNode;
    /** `li` inside a list (`ul`) of blocks, `div` elsewhere. */
    as?: 'div' | 'li';
    /** The colour of the block's calendar, as the provider sends it, such as `#039be5`. */
    calendarColor?: string;
    /** Extra classes for layout, such as a margin; never to restyle the component. */
    className?: string;
    /** The end of the block (`end_at`), as an ISO 8601 date-time. */
    end: string;
    /**
     * The habits the block feeds, in words, such as "Deep work · Read 20 pages"; the product joins
     * the titles of `habits`.
     */
    habits?: string;
    /** The BCP 47 locale of the times, such as `es-CO`. */
    locale: string;
    /**
     * What the person should know about the block, such as "Overlaps with Team meeting", under the
     * time with a warning icon. It only informs: the action stays as it is.
     */
    notice?: string;
    /** The start of the block (`start_at`), as an ISO 8601 date-time. */
    start: string;
    /** The options of `Intl.DateTimeFormat` for the times; the hour and the minute by default. */
    timeFormat?: Intl.DateTimeFormatOptions;
    /** The person's time zone, such as `America/Bogota`; the device's by default. */
    timeZone?: string;
    /** The title of the calendar event, such as "Writing". */
    title: string;
  };

const defaultTimeFormat: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/**
 * One block of today's calendar linked to habits: the title of the event with the colour of its
 * calendar, the habits it feeds, its time range, a pill and a border of the pill's colour while it
 * is in progress, an optional notice, and the action the product passes, such as starting a focus
 * session.
 */
export function CalendarBlockCard(props: CalendarBlockCardProps) {
  const {
    action,
    as = 'div',
    calendarColor,
    className,
    end,
    habits,
    locale,
    notice,
    start,
    timeFormat = defaultTimeFormat,
    timeZone,
    title,
  } = props;
  const range = new Intl.DateTimeFormat(locale, { ...timeFormat, timeZone }).formatRange(
    new Date(start),
    new Date(end),
  );

  return (
    <Card
      as={as}
      padding="sm"
      className={cn('@container list-none', props.live && 'border-info-text', className)}
    >
      <div
        data-slot="calendar-block-card"
        data-live={props.live ? '' : undefined}
        className="flex flex-col items-start gap-3 @compact:flex-row @compact:items-center @compact:gap-stack"
      >
        <div className="flex w-full min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex min-w-0 items-center gap-2">
              {calendarColor && <CategoryDot hex={calendarColor} />}
              <Text as="span" variant="label" className="min-w-0 break-words">
                {props.onTitleClick ? (
                  <TitleButton title={title} hint={props.titleHint} onClick={props.onTitleClick} />
                ) : (
                  title
                )}
              </Text>
            </span>
            {props.live && (
              <StatusPill icon={CircleDot} tone="info">
                {props.liveLabel}
              </StatusPill>
            )}
          </div>
          {habits && (
            <Text as="span" variant="bodySm" tone="muted">
              {habits}
            </Text>
          )}
          <Text as="span" variant="caption" tone="muted" className="tabular-nums">
            {range}
          </Text>
          {notice && (
            <span data-part="notice" className="flex items-start gap-1">
              <Icon icon={TriangleAlert} size="sm" tone="warning" />
              <Text as="span" variant="caption" tone="warning" className="min-w-0 break-words">
                {notice}
              </Text>
            </span>
          )}
        </div>
        {action && <div className="flex shrink-0">{action}</div>}
      </div>
    </Card>
  );
}
