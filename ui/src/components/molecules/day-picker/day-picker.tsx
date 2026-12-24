import * as RadioGroup from '@radix-ui/react-radio-group';
import { useId, useMemo, useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { FieldMessage } from '@/components/molecules/field-message/field-message';
import { cn } from '@/lib/cn';

/** An ISO weekday, as the API sends `schedule_days`: 1 is Monday and 7 is Sunday. */
export type DayPickerWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type DayPickerSelectionMode = 'multiple' | 'single';

/** The visible letter and the full name of one day, passed by the product in its language. */
export interface DayPickerDayLabel {
  /** The visible letter of the day, such as "L" for lunes. */
  letter: string;
  /** The full day name, the accessible name of its button, such as "Lunes". */
  name: string;
}

/** The seven days in ISO order, Monday first, whatever `weekStart` is. */
export type DayPickerDayLabels = readonly [
  DayPickerDayLabel,
  DayPickerDayLabel,
  DayPickerDayLabel,
  DayPickerDayLabel,
  DayPickerDayLabel,
  DayPickerDayLabel,
  DayPickerDayLabel,
];

/** Any number of days, such as the weekdays of a daily or weekly habit. */
export interface DayPickerMultipleProps {
  /** The days pressed first when the picker is uncontrolled; none without it. */
  defaultValue?: readonly DayPickerWeekday[];
  /** Called with the pressed days in ISO order, Monday first, every time one is pressed or released. */
  onValueChange?: (value: DayPickerWeekday[]) => void;
  /** `multiple` (the default) toggles each day on its own; `single` keeps exactly one day checked. */
  selectionMode?: 'multiple';
  /** The pressed days when the picker is controlled; pair it with `onValueChange`. */
  value?: readonly DayPickerWeekday[];
}

/** Exactly one day once chosen, such as the weekday of "the second Tuesday of the month": a radio group. */
export interface DayPickerSingleProps {
  /** The day checked first when the picker is uncontrolled; none without it. */
  defaultValue?: DayPickerWeekday | null;
  /** Called with the day the person checks, by a click or the arrow keys; not called again for the checked day. */
  onValueChange?: (value: DayPickerWeekday) => void;
  /** `multiple` (the default) toggles each day on its own; `single` keeps exactly one day checked. */
  selectionMode: 'single';
  /** The checked day when the picker is controlled, `null` for none; pair it with `onValueChange`. */
  value?: DayPickerWeekday | null;
}

export type DayPickerProps = (DayPickerMultipleProps | DayPickerSingleProps) & {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * The letters and full names of the days, Monday first, when the product passes its own; built
   * with Intl in `locale` without it (the narrow weekday, uppercased, and the long weekday).
   */
  dayLabels?: DayPickerDayLabels;
  /**
   * An error under the days, passed by the product in its language, such as "Pick at least one
   * day"; it describes the group and is announced when it appears.
   */
  error?: string;
  /** What the days choose, such as "Days"; shown above them and naming the group. */
  label: string;
  /** Hides the label on screen and keeps it as the name of the group, when a heading already says it. */
  labelHidden?: boolean;
  /**
   * The BCP 47 locale the day letters and names are built in, such as "es-CO"; the runtime's by
   * default. Not used with `dayLabels`.
   */
  locale?: string;
  /** The ISO weekday the row starts on: 1 (Monday, the default), 7 (Sunday) or any other. */
  weekStart?: DayPickerWeekday;
};

const weekdays: readonly DayPickerWeekday[] = [1, 2, 3, 4, 5, 6, 7];

const toList = (value: readonly DayPickerWeekday[] | DayPickerWeekday | null | undefined) =>
  value == null ? [] : typeof value === 'number' ? [value] : [...value];

/**
 * The seven days in ISO order, from Intl in `locale`: 1 January 2024 was a Monday. Some locales
 * give lowercase narrow weekdays (Spanish "l m m"), so the letter is uppercased in the locale.
 */
function intlLabels(locale?: string): DayPickerDayLabels {
  const letter = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
  const name = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
  return weekdays.map((day) => {
    const date = Date.UTC(2024, 0, day);
    return { letter: letter.format(date).toLocaleUpperCase(locale), name: name.format(date) };
  }) as unknown as DayPickerDayLabels;
}

// 44 px circles that shrink together, keeping their shape, when the column is narrower, never
// below the 24 px minimum target. A width, not a flex basis, so a shrink-to-fit parent counts it.
const circle =
  'inline-flex aspect-square w-(--mk-size-control-md) min-w-6 shrink cursor-pointer items-center justify-center rounded-full border text-caption font-(weight:--mk-font-weight-semibold) transition-control focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-offset-(--mk-offset-focus) focus-visible:outline-action focus-visible:outline-solid';

const circleState = (pressed: boolean) =>
  pressed
    ? 'border-transparent bg-action text-on-action hover:bg-action-hover'
    : 'border-border-control bg-surface text-fg hover:bg-surface-sunken';

/**
 * A labelled row of seven round buttons, one per weekday, such as the days a habit is scheduled
 * on, each named by the full day name. In `multiple` mode the row is a `group` of toggle buttons
 * with `aria-pressed`, each in the tab order; in `single` mode it is a `radiogroup` of radios with
 * one tab stop, moved and checked with the arrow keys. The row starts on `weekStart` and reports
 * ISO weekdays.
 */
export function DayPicker(props: DayPickerProps) {
  const { className, dayLabels, error, label, labelHidden = false, locale, weekStart = 1 } = props;
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const [own, setOwn] = useState<DayPickerWeekday[]>(() => toList(props.defaultValue));
  const controlled = props.value !== undefined;
  const selected = controlled ? toList(props.value) : own;
  const labels = useMemo(() => dayLabels ?? intlLabels(locale), [dayLabels, locale]);
  const order = weekdays.map((_, index) => (((weekStart - 1 + index) % 7) + 1) as DayPickerWeekday);

  const press = (day: DayPickerWeekday) => {
    if (props.selectionMode === 'single') {
      if (!controlled) setOwn([day]);
      props.onValueChange?.(day);
      return;
    }
    const next = selected.includes(day)
      ? selected.filter((item) => item !== day)
      : weekdays.filter((item) => item === day || selected.includes(item));
    if (!controlled) setOwn(next);
    props.onValueChange?.(next);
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
      {props.selectionMode === 'single' ? (
        <RadioGroup.Root
          aria-labelledby={labelId}
          aria-describedby={error ? errorId : undefined}
          data-selection-mode="single"
          value={selected[0] === undefined ? '' : String(selected[0])}
          onValueChange={(next) => press(Number(next) as DayPickerWeekday)}
          orientation="horizontal"
          className="flex items-start gap-1"
        >
          {order.map((day) => {
            const { letter, name } = labels[day - 1]!;
            return (
              <RadioGroup.Item
                key={day}
                value={String(day)}
                data-value={day}
                className={cn(circle, circleState(selected.includes(day)))}
              >
                <span aria-hidden="true">{letter}</span>
                <VisuallyHidden>{name}</VisuallyHidden>
              </RadioGroup.Item>
            );
          })}
        </RadioGroup.Root>
      ) : (
        <div
          role="group"
          aria-labelledby={labelId}
          aria-describedby={error ? errorId : undefined}
          data-selection-mode="multiple"
          className="flex items-start gap-1"
        >
          {order.map((day) => {
            const pressed = selected.includes(day);
            const { letter, name } = labels[day - 1]!;
            return (
              <button
                key={day}
                type="button"
                aria-pressed={pressed}
                data-value={day}
                onClick={() => press(day)}
                className={cn(circle, circleState(pressed))}
              >
                <span aria-hidden="true">{letter}</span>
                <VisuallyHidden>{name}</VisuallyHidden>
              </button>
            );
          })}
        </div>
      )}
      {error && (
        <FieldMessage tone="error" id={errorId}>
          {error}
        </FieldMessage>
      )}
    </div>
  );
}
