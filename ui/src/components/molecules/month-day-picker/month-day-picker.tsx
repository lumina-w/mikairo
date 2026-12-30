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

// Each day draws the lines after it, and the frame clips the ones along its edge. The outline goes
// inside the cell, so the frame does not cut it.
const cell =
  '-mb-px inline-flex h-control-md min-w-0 cursor-pointer items-center justify-center border-e border-b border-border text-sm tabular-nums transition-control nth-[7n]:border-e-0 focus-visible:outline-(length:--mk-border-width-focus) focus-visible:-outline-offset-(--mk-border-width-focus) focus-visible:outline-solid';

const cellState = (pressed: boolean) =>
  pressed
    ? 'bg-action font-(weight:--mk-font-weight-semibold) text-on-action hover:bg-action-hover focus-visible:outline-on-action'
    : 'text-fg hover:bg-surface-sunken focus-visible:outline-action';

/**
 * The 31 days of a month as a calendar page, seven to a row, without the weekdays of any given
 * month, such as the days a monthly habit is due on. It is a `group` of toggle buttons with
 * `aria-pressed`, each in the tab order and named by its number. It reports the pressed days in
 * order.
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
        className="grid grid-cols-7 overflow-hidden rounded-card border border-border bg-surface"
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
              className={cn(cell, cellState(pressed))}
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
