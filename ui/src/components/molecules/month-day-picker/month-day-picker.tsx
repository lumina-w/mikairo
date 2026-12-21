import { useId, useMemo, useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** A day of the month, as the API sends `month_days`: 1 to 31. */
export type MonthDay = number;

export interface MonthDayPickerProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The days pressed first when the picker is uncontrolled; none without it. */
  defaultValue?: readonly MonthDay[];
  /**
   * An error under the days, passed by the product in its language, such as "Pick at least one
   * day"; it describes the group and is announced when it appears.
   */
  error?: string;
  /**
   * A note under the days, such as "Months without day 30 use their last day"; the product shows
   * it while a day above 28 is pressed. It describes the group.
   */
  hint?: string;
  /** What the days choose, such as "Days of the month"; shown above them and naming the group. */
  label: string;
  /** Hides the label on screen and keeps it as the name of the group, when a heading already says it. */
  labelHidden?: boolean;
  /** The BCP 47 locale the numbers are written in, such as "es-CO"; the runtime's by default. */
  locale?: string;
  /** Called with the pressed days in order, every time one is pressed or released. */
  onValueChange?: (value: MonthDay[]) => void;
  /** The pressed days when the picker is controlled; pair it with `onValueChange`. */
  value?: readonly MonthDay[];
}

const days: readonly MonthDay[] = Array.from({ length: 31 }, (_, index) => index + 1);

// 44 px circles that shrink together, keeping their shape, when the column is narrower.
const circle =
  'inline-flex aspect-square w-full max-w-(--mk-size-control-md) min-w-0 cursor-pointer items-center justify-center justify-self-center rounded-full border text-caption font-(weight:--mk-font-weight-semibold) tabular-nums transition-control focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid';

const circleState = (pressed: boolean) =>
  pressed
    ? 'border-transparent bg-action text-on-action hover:bg-action-hover'
    : 'border-border-control bg-surface text-fg hover:bg-surface-sunken';

/**
 * A labelled grid of the 31 days of a month, seven to a row, such as the days a monthly habit is
 * due on. It is a `group` of toggle buttons with `aria-pressed`, each in the tab order and named
 * by its number. It reports the pressed days in order.
 */
export function MonthDayPicker({
  className,
  defaultValue,
  error,
  hint,
  label,
  labelHidden = false,
  locale,
  onValueChange,
  value,
}: MonthDayPickerProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [own, setOwn] = useState<MonthDay[]>(() => [...(defaultValue ?? [])]);
  const controlled = value !== undefined;
  const selected = controlled ? [...value] : own;
  const format = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  const press = (day: MonthDay) => {
    const next = selected.includes(day)
      ? selected.filter((item) => item !== day)
      : days.filter((item) => item === day || selected.includes(item));
    if (!controlled) setOwn(next);
    onValueChange?.(next);
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {labelHidden ? (
        <VisuallyHidden id={labelId}>{label}</VisuallyHidden>
      ) : (
        <Text as="span" variant="label" id={labelId}>
          {label}
        </Text>
      )}
      <div
        role="group"
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        className="grid w-fit max-w-full grid-cols-[repeat(7,minmax(0,var(--mk-size-control-md)))] gap-1"
      >
        {days.map((day) => {
          const pressed = selected.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={pressed}
              data-value={day}
              onClick={() => press(day)}
              className={cn(circle, circleState(pressed))}
            >
              {format.format(day)}
            </button>
          );
        })}
      </div>
      {hint && (
        <FieldMessage tone="helper" id={hintId}>
          {hint}
        </FieldMessage>
      )}
      {error && (
        <FieldMessage tone="error" id={errorId}>
          {error}
        </FieldMessage>
      )}
    </div>
  );
}
