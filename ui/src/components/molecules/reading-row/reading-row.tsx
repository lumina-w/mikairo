import { Flag, Trash2 } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type ReadingRowElement = 'div' | 'li';

/** The starting value, which cannot be deleted, or another reading, which may be. */
export type ReadingRowKindProps =
  | {
      /** Marks the starting value of the metric (`is_start`), which is never deleted. */
      isStart: true;
      /** Runs on the delete button; left out, the row has none. Never on the starting value. */
      onDelete?: never;
      /**
       * The accessible name of the delete button, from the formatted date, such as
       * `(date) => \`Delete the value of ${date}\``. Required with `onDelete`.
       */
      deleteLabel?: never;
      /** The words of the pill on the starting value, such as "Starting value". */
      startLabel: string;
    }
  | {
      isStart?: false;
      onDelete?: never;
      deleteLabel?: never;
      startLabel?: never;
    }
  | {
      isStart?: false;
      onDelete: () => void;
      deleteLabel: (formattedDate: string) => string;
      startLabel?: never;
    };

/** The delete button runs, is blocked with a reason, or waits while the reading is deleted. */
export type ReadingRowDeleteStateProps =
  | {
      /** Blocks the delete button while it stays focusable, such as offline; pair it with its reason. */
      deleteDisabled?: false;
      /** Why the reading cannot be deleted now, shown in a Tooltip, such as "You are offline". */
      deleteDisabledReason?: never;
      /** Shows a spinner on the delete button and blocks it while the reading is deleted. */
      deleting?: false;
      /** What is running, such as "Deleting the value". */
      deletingReason?: never;
    }
  | {
      deleteDisabled: true;
      deleteDisabledReason: string;
      deleting?: false;
      deletingReason?: never;
    }
  | {
      deleteDisabled?: false;
      deleteDisabledReason?: never;
      deleting: true;
      deletingReason: string;
    };

export type ReadingRowProps = ReadingRowKindProps &
  ReadingRowDeleteStateProps & {
    /** `li` inside a list (`ul`) of readings, `div` elsewhere. */
    as?: ReadingRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** The day of the reading, as `YYYY-MM-DD` (`local_date`). */
    date: string;
    /**
     * The options of `Intl.DateTimeFormat` for the day; the day, the short month and the year by
     * default. The day is read as a calendar date, so no time zone moves it.
     */
    dateFormat?: Intl.DateTimeFormatOptions;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** The BCP 47 locale of the date and the value, such as `es-CO`. */
    locale: string;
    /** The person's note on the reading, on a second line. */
    note?: string;
    /**
     * The options of `Intl.NumberFormat` for the value, such as `{ style: 'unit', unit: 'percent' }`
     * for a 0 to 100 percentage.
     */
    numberFormat?: Intl.NumberFormatOptions;
    /** The unit written after the value, such as "kg" or "pages", in the product's language. */
    unit?: string;
    /** The value recorded that day, in the metric's unit. */
    value: number;
  };

const defaultDateFormat: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
};

/** Formats a `YYYY-MM-DD` day as a calendar date, at noon UTC so no offset moves it. */
function formatReadingDate(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = defaultDateFormat,
) {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day, 12)),
  );
}

/**
 * One reading of an outcome metric in its history: the day, the value, an optional note and, on
 * the starting value, a "Starting value" pill. A reading other than the starting value may carry a
 * delete button; the starting value never does, since it cannot be deleted.
 */
export function ReadingRow(props: ReadingRowProps) {
  const {
    as: Root = 'div',
    className,
    date,
    dateFormat,
    divider = false,
    locale,
    note,
    numberFormat,
    unit,
    value,
  } = props;
  const formattedDate = formatReadingDate(date, locale, dateFormat);
  const number = new Intl.NumberFormat(locale, numberFormat).format(value);
  const blocked = props.deleteDisabled
    ? { disabled: true as const, disabledReason: props.deleteDisabledReason }
    : props.deleting
      ? { loading: true as const, loadingReason: props.deletingReason }
      : {};

  return (
    <Root
      data-start={props.isStart || undefined}
      className={cn(
        'flex min-h-tap list-none items-center gap-stack py-2.5',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <Text as="span" variant="label">
            <time dateTime={date}>{formattedDate}</time>
          </Text>
          {props.isStart && <StatusPill icon={Flag}>{props.startLabel}</StatusPill>}
        </span>
        {note && (
          <Text as="span" variant="caption" tone="muted" className="break-words">
            {note}
          </Text>
        )}
      </span>
      <Text
        as="span"
        variant="bodySm"
        data-part="value"
        className="shrink-0 whitespace-nowrap tabular-nums"
      >
        {unit ? `${number} ${unit}` : number}
      </Text>
      {props.onDelete && (
        <IconButton
          variant="danger"
          icon={Trash2}
          aria-label={props.deleteLabel(formattedDate)}
          onClick={props.onDelete}
          className="-me-2.5 shrink-0"
          {...blocked}
        />
      )}
    </Root>
  );
}
