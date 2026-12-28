import { Bell, Clock, type LucideIcon, Plus, X } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Tooltip } from '@/components/atoms/tooltip/tooltip';
import { cn } from '@/lib/cn';

export type TimeChipHourCycle = 'h12' | 'h23';
export type TimeChipIcon = 'bell' | 'clock' | 'none';
export type TimeChipVariant = 'time' | 'add';

/** A time chip shows one time of day and removes it; it takes none of the props of the add chip. */
export interface TimeChipTimeProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** Keeps the add chip focusable but inert; only on the add chip. */
  disabled?: never;
  /** Why the add chip is disabled, shown in a tooltip; only on the add chip. */
  disabledReason?: never;
  /**
   * The clock the time is shown in: `h23` (24 hours, such as 18:30) or `h12` (such as 06:30 PM);
   * the locale's own by default. Only used when `time` is `HH:MM` or `HH:MM:SS`.
   */
  hourCycle?: TimeChipHourCycle;
  /**
   * The glyph before the time: `bell` (the default) for a reminder, `clock` for a time of day, or
   * `none` where the place already says what the times are and the chips need the room.
   */
  icon?: TimeChipIcon;
  /** The visible text of the add chip, such as "Add time"; only on the add chip. */
  label?: never;
  /**
   * The BCP 47 locale the time is formatted in, such as "es-CO"; the runtime's by default. Only
   * used when `time` is `HH:MM` or `HH:MM:SS`.
   */
  locale?: string;
  /** Called when the person presses the add chip; only on the add chip. */
  onClick?: never;
  /** Called when the person presses the remove button; the product then drops the time. */
  onRemove: () => void;
  /**
   * The accessible name of the remove button, an X with no visible text, passed by the product in
   * its language with the time in it, such as "Remove reminder 07:50".
   */
  removeLabel: string;
  /**
   * The time of day. `HH:MM` or `HH:MM:SS` (24 hours, as the API sends `local_time`) is formatted
   * with Intl in `locale`; any other text, already formatted by the product, is shown as given.
   */
  time: string;
  /** `time` (the default) shows a time with its remove button; `add` is the dashed add chip. */
  variant?: 'time';
}

/** A disabled add chip stays focusable and says why in a tooltip, such as a full list. */
export type TimeChipAddDisabledProps =
  | {
      /** Keeps the add chip focusable but inert; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the add chip is disabled, shown in a tooltip on hover and on focus. */
      disabledReason?: never;
    }
  | {
      /**
       * Keeps the add chip focusable and named but inert: it sets `aria-disabled`, not the native
       * attribute, and ignores clicks. Pair it with `disabledReason`.
       */
      disabled: true;
      /** Why the add chip is disabled, shown by a Tooltip on hover and focus and read as its description. */
      disabledReason: string;
    };

/** The add chip is a dashed button that starts adding a time; it takes none of the time props. */
export type TimeChipAddProps = TimeChipAddDisabledProps & {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The clock the time is shown in, `h23` or `h12`; only on a time chip. */
  hourCycle?: never;
  /** The glyph before the time, `bell`, `clock` or `none`; only on a time chip. */
  icon?: never;
  /** The visible text of the add chip, passed by the product in its language, such as "Add time". */
  label: string;
  /** The BCP 47 locale the time is formatted in; only on a time chip. */
  locale?: never;
  /** Called when the person presses the add chip, unless it is disabled. */
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Called when the person presses the remove button; only on a time chip. */
  onRemove?: never;
  /** The accessible name of the remove button; only on a time chip. */
  removeLabel?: never;
  /** The time of day; only on a time chip. */
  time?: never;
  /** `add` is the dashed chip that starts adding a time, after the time chips. */
  variant: 'add';
};

export type TimeChipProps = TimeChipTimeProps | TimeChipAddProps;

const icons: Record<Exclude<TimeChipIcon, 'none'>, LucideIcon> = { bell: Bell, clock: Clock };

const base =
  'inline-flex h-control-md shrink-0 items-center rounded-control border whitespace-nowrap';

/** `HH:MM` or `HH:MM:SS` in the locale's own format; any other text as given. */
function formatTime(time: string, locale?: string, hourCycle?: TimeChipHourCycle) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(time.trim());
  if (!match) return time;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return time;
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle,
    timeZone: 'UTC',
  }).format(Date.UTC(1970, 0, 1, hours, minutes));
}

/**
 * One time of day in a 44 px chip, such as a reminder of a habit: a bell or clock icon (or none), the
 * time in tabular digits and a remove button named by `removeLabel`. The `add` variant is the dashed
 * chip after the list that starts adding a time.
 */
export function TimeChip(props: TimeChipProps) {
  if (props.variant === 'add') return <AddChip {...props} />;
  const { className, hourCycle, icon = 'bell', locale, onRemove, removeLabel, time } = props;
  return (
    <span
      data-variant="time"
      className={cn(
        base,
        'gap-2 border-border bg-surface ps-3 pe-1.5 text-md font-(weight:--mk-font-weight-medium) text-fg tabular-nums',
        className,
      )}
    >
      {icon !== 'none' && <Icon icon={icons[icon]} size="sm" tone="muted" />}
      {formatTime(time, locale, hourCycle)}
      {/* A 32 px circle that keeps a 44 px hit area, reaching the edges of the chip. */}
      <IconButton
        variant="ghost"
        shape="circle"
        icon={X}
        aria-label={removeLabel}
        onClick={() => onRemove()}
        className="relative size-(--mk-size-icon-button-sm) before:absolute before:-inset-1.5 before:content-['']"
      />
    </span>
  );
}

function AddChip({
  className,
  disabled = false,
  disabledReason,
  label,
  onClick,
}: TimeChipAddProps) {
  const button = (
    <button
      type="button"
      aria-disabled={disabled || undefined}
      data-variant="add"
      className={cn(
        base,
        'cursor-pointer gap-1.5 border-dashed border-border-control bg-transparent px-3 text-sm font-(weight:--mk-font-weight-semibold) text-action-text transition-control',
        'focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid',
        disabled
          ? 'cursor-not-allowed opacity-(--mk-opacity-disabled)'
          : 'hover:bg-action-subtle active:bg-action-subtle',
        className,
      )}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onClick(event);
      }}
    >
      <Icon icon={Plus} size="sm" />
      {label}
    </button>
  );
  if (!disabled || !disabledReason) return button;
  return <Tooltip content={disabledReason}>{button}</Tooltip>;
}
