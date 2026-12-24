import { Play } from 'lucide-react';
import { type ReactElement, useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type StartableHabitRowElement = 'div' | 'li';

/** Where the habit stands: its block is startable, its next block comes later, or it is blocked. */
export type StartableHabitRowState = 'blocked' | 'startable' | 'upcoming';

/** The startable block: the habit's name, its block and Start. */
interface StartableBlockProps {
  /** The start of the startable block (`CurrentBlock.start`), as an ISO 8601 date-time. */
  blockStart: string;
  /** The end of the startable block (`CurrentBlock.end`), as an ISO 8601 date-time. */
  blockEnd: string;
  /** The block line from the formatted range, such as `(range) => \`Block ${range}\``. */
  blockLabel: (range: string) => string;
  fix?: never;
  nextBlockLabel?: never;
  nextBlockStart?: never;
  /**
   * `startable` while a block is in progress or starts within 5 minutes, `upcoming` without one
   * (`focus_no_block`) and `blocked` when a precondition fails, such as
   * `focus_calendar_not_connected`.
   */
  state: 'startable';
}

/**
 * `startable`: a block of the habit's series is in progress or starts within 5 minutes.
 * `upcoming`: no startable block (`focus_no_block`), with the next block's start when there is
 * one. `blocked`: a precondition of the session fails, such as `focus_calendar_not_connected`.
 */
export type StartableHabitRowStateProps =
  | (StartableBlockProps & {
      /**
       * Blocks Start while it stays focusable, such as while another session runs
       * (`focus_session_running`); pair it with `startDisabledReason`.
       */
      startDisabled?: false;
      /**
       * Why Start is blocked, shown in a Tooltip on hover and focus, such as "Another session is
       * running". Required with `startDisabled`, and in the `upcoming` and `blocked` states.
       */
      startDisabledReason?: never;
    })
  | (StartableBlockProps & { startDisabled: true; startDisabledReason: string })
  | {
      blockEnd?: never;
      blockLabel?: never;
      blockStart?: never;
      fix?: never;
      /** The next block line from the formatted time, such as `(time) => \`Next block ${time}\``. */
      nextBlockLabel: (time: string) => string;
      /** The start of the next block of the series, as an ISO 8601 date-time. */
      nextBlockStart: string;
      startDisabled?: never;
      startDisabledReason: string;
      state: 'upcoming';
    }
  | {
      blockEnd?: never;
      blockLabel?: never;
      blockStart?: never;
      fix?: never;
      nextBlockLabel?: never;
      nextBlockStart?: never;
      startDisabled?: never;
      startDisabledReason: string;
      state: 'upcoming';
    }
  | {
      blockEnd?: never;
      blockLabel?: never;
      blockStart?: never;
      /**
       * The way to fix a failed precondition under the habit, such as a ghost Button "Connect
       * Google Calendar" or a Link to the habit's settings.
       */
      fix?: ReactElement;
      nextBlockLabel?: never;
      nextBlockStart?: never;
      startDisabled?: never;
      startDisabledReason: string;
      state: 'blocked';
    };

export type StartableHabitRowProps = StartableHabitRowStateProps & {
  /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
  as?: StartableHabitRowElement;
  /** Extra classes for layout, such as a margin; never to restyle the row. */
  className?: string;
  /** The habit's category colour, drawn as a dot before the name. */
  color?: CategoryColor;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** The name of the calendar habit. */
  habit: string;
  /** The BCP 47 locale of the times, such as `es-CO`. */
  locale: string;
  /** Runs on Start; the product opens the session setup. */
  onStart: () => void;
  /** Names the start action, such as "Start"; the button is named by it and the habit. */
  startLabel: string;
  /**
   * The options of `Intl.DateTimeFormat` for the times; the hour and the minute by default. Add
   * the weekday for a next block on another day.
   */
  timeFormat?: Intl.DateTimeFormatOptions;
  /** The person's IANA time zone, such as `America/Bogota`; the runtime's by default. */
  timeZone?: string;
};

const defaultTimeFormat: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

/**
 * One calendar habit on the Sessions page: its name, its block (in progress, starting soon or
 * next) and Start. Start runs only while a block is startable; otherwise it stays focusable and a
 * tooltip says why, and a blocked habit may show the way to fix it.
 */
export function StartableHabitRow(props: StartableHabitRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    divider = false,
    habit,
    locale,
    onStart,
    startLabel,
    timeFormat = defaultTimeFormat,
    timeZone,
  } = props;
  const id = useId();
  const format = new Intl.DateTimeFormat(locale, { ...timeFormat, timeZone });

  let line: string | undefined;
  if (props.state === 'startable') {
    line = props.blockLabel(
      format.formatRange(new Date(props.blockStart), new Date(props.blockEnd)),
    );
  } else if (props.state === 'upcoming' && props.nextBlockStart !== undefined) {
    line = props.nextBlockLabel(format.format(new Date(props.nextBlockStart)));
  }

  const reason =
    props.state === 'startable'
      ? props.startDisabled
        ? props.startDisabledReason
        : undefined
      : props.startDisabledReason;
  const blocked = reason ? { disabled: true as const, disabledReason: reason } : {};

  return (
    <Root
      data-state={props.state}
      className={cn(
        'flex min-h-tap list-none items-center gap-stack py-2.5',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      {color && <CategoryDot color={color} />}
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <Text as="span" variant="label" id={`${id}-habit`} className="max-w-full break-words">
          {habit}
        </Text>
        {line && (
          <Text as="span" variant="caption" tone="muted" data-part="block">
            {line}
          </Text>
        )}
        {props.state === 'blocked' && props.fix && (
          <span data-part="fix" className="inline-flex">
            {props.fix}
          </span>
        )}
      </span>
      <Button
        id={`${id}-start`}
        aria-labelledby={`${id}-start ${id}-habit`}
        size="sm"
        icon={Play}
        onClick={onStart}
        {...blocked}
      >
        {startLabel}
      </Button>
    </Root>
  );
}
