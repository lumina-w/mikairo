import * as RadioGroup from '@radix-ui/react-radio-group';
import { type ReactNode, useId, useState } from 'react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { Checkbox, type CheckboxDisabledProps } from '@/components/atoms/checkbox/checkbox';
import { Label } from '@/components/atoms/label/label';
import { Radio, type RadioDisabledProps } from '@/components/atoms/radio/radio';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { SearchField } from '@/components/molecules/search-field/search-field';
import { cn } from '@/lib/cn';

export type HabitPickerListMode = 'single' | 'multiple';

/** A habit that cannot be picked stays focusable and says why in a tooltip on its control. */
export type HabitPickerItemDisabledProps =
  | {
      /** Keeps the row focusable but unpickable; it then needs `disabledReason`. */
      disabled?: false;
      /** Why the habit cannot be picked, such as "Already linked to another goal". */
      disabledReason?: never;
    }
  | {
      /** Keeps the row focusable but unpickable; it then needs `disabledReason`. */
      disabled: true;
      /** Why the habit cannot be picked, such as "Already linked to another goal". */
      disabledReason: string;
    };

/** One habit of the list. */
export type HabitPickerItem = HabitPickerItemDisabledProps & {
  /** Its category colour token by name, as the API stores it, such as `teal`. */
  color: CategoryColor;
  /** The habit's id, the value the list reports and sends with the form. */
  id: string;
  /** A second line under the name, such as its category or "Calendar · 3 times a week". */
  meta?: string;
  /** The habit's name, as the person wrote it. */
  name: string;
};

/** Without `max` any number of habits can be picked; with it, `maxReachedMessage` says why no more can. */
export type HabitPickerListMaxProps =
  | {
      /** The most habits that can be picked; at it the unpicked rows are blocked. */
      max?: never;
      /**
       * Shown under the list once `max` habits are picked, and in the tooltip of each blocked row,
       * such as "You can link up to 5 habits".
       */
      maxReachedMessage?: never;
    }
  | {
      /** The most habits that can be picked; at it the unpicked rows are blocked. */
      max: number;
      /**
       * Shown under the list once `max` habits are picked, and in the tooltip of each blocked row,
       * such as "You can link up to 5 habits".
       */
      maxReachedMessage: string;
    };

/** `single` picks one habit with radios; `multiple` picks several with checkboxes. */
export type HabitPickerListSelectionProps =
  | {
      /** The picked habit at first when the list owns its state. */
      defaultValue?: string;
      max?: never;
      maxReachedMessage?: never;
      /** `single`: one habit, a radio group. `multiple`: several, a group of checkboxes. */
      mode: 'single';
      /** Called with the id of the habit the person picks. */
      onValueChange?: (value: string) => void;
      /** The picked habit's id when the product owns the state; pair it with `onValueChange`. */
      value?: string;
    }
  | (HabitPickerListMaxProps & {
      /** The picked habits at first when the list owns its state. */
      defaultValue?: readonly string[];
      /** `single`: one habit, a radio group. `multiple`: several, a group of checkboxes. */
      mode: 'multiple';
      /** Called with the picked ids, in the order they were picked. */
      onValueChange?: (values: string[]) => void;
      /** The picked ids when the product owns the state; pair it with `onValueChange`. */
      value?: readonly string[];
    });

/** With `searchLabel` the list gains a SearchField that filters the habits by name. */
export type HabitPickerListSearchProps =
  | {
      /** Shown in place of the rows when no habit matches the search, such as "No habit matches". */
      noMatchesLabel?: never;
      /** Names the clear button of the search field, such as "Clear search". */
      searchClearLabel?: never;
      /** The visible label of the search field, such as "Search habits"; it turns the filter on. */
      searchLabel?: never;
      /** An example of what to search, such as "Reading". */
      searchPlaceholder?: never;
      /** The count of matches in words, such as "3 habits found", announced as the person types. */
      searchResultsLabel?: never;
    }
  | {
      /** Shown in place of the rows when no habit matches the search, such as "No habit matches". */
      noMatchesLabel: string;
      /** Names the clear button of the search field, such as "Clear search". */
      searchClearLabel: string;
      /** The visible label of the search field, such as "Search habits"; it turns the filter on. */
      searchLabel: string;
      /** An example of what to search, such as "Reading". */
      searchPlaceholder: string;
      /** The count of matches in words, such as "3 habits found", announced as the person types. */
      searchResultsLabel?: (count: number) => string;
    };

export type HabitPickerListProps = HabitPickerListSelectionProps &
  HabitPickerListSearchProps & {
    /** Extra classes for layout, such as width or margin; never to restyle the component. */
    className?: string;
    /** Shown in place of the list when there are no habits at all, such as "No habits yet". */
    emptyLabel: string;
    /** The habits to pick from, in the order they show. */
    habits: readonly HabitPickerItem[];
    /** What the person picks the habits for, such as "Habits of this goal"; names the group. */
    legend: string;
    /** Hides the legend on screen and keeps it as the group's name, when a title already asks. */
    legendHidden?: boolean;
    /** The language the search folds case in, such as `es`; the browser's by default. */
    locale?: string;
    /** The form field name every radio or checkbox is sent under. */
    name?: string;
  };

/** Folds case and accents, so "lectura" finds "Lectura" and "medita" finds "Meditación". */
function fold(text: string, locale?: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale);
}

const rowClasses =
  'relative flex min-h-tap items-center gap-inline border-border py-1 not-first:border-t';

/**
 * A list of habits to pick from, such as the habits of a goal or the habit of a focus session.
 * Each row shows the habit's category dot, its name and an optional second line, and the whole row
 * takes the click. `single` is a radio group with one tab stop and the arrow keys; `multiple` is a
 * group of checkboxes with an optional maximum. With `searchLabel` a search field filters the rows
 * by name. A habit that cannot be picked stays focusable and says why in a tooltip.
 */
export function HabitPickerList(props: HabitPickerListProps) {
  const {
    className,
    emptyLabel,
    habits,
    legend,
    legendHidden = false,
    locale,
    name,
    noMatchesLabel,
    searchClearLabel,
    searchLabel,
    searchPlaceholder,
    searchResultsLabel,
  } = props;
  const baseId = useId();
  const legendId = `${baseId}-legend`;
  const statusId = `${baseId}-status`;
  const [query, setQuery] = useState('');
  const [ownSingle, setOwnSingle] = useState(props.mode === 'single' ? props.defaultValue : '');
  const [ownMultiple, setOwnMultiple] = useState<readonly string[]>(
    props.mode === 'multiple' ? (props.defaultValue ?? []) : [],
  );

  const picked: readonly string[] =
    props.mode === 'single'
      ? [props.value ?? ownSingle ?? ''].filter(Boolean)
      : (props.value ?? ownMultiple);
  const max = props.mode === 'multiple' ? props.max : undefined;
  const atMax = max !== undefined && picked.length >= max;
  const maxReachedMessage = props.mode === 'multiple' ? props.maxReachedMessage : undefined;

  const needle = fold(query.trim(), locale);
  const shown = needle
    ? habits.filter((habit) => fold(habit.name, locale).includes(needle))
    : habits;

  const pickSingle = (next: string) => {
    if (props.mode !== 'single') return;
    if (props.value === undefined) setOwnSingle(next);
    props.onValueChange?.(next);
  };
  const toggle = (id: string, on: boolean) => {
    if (props.mode !== 'multiple') return;
    const next = on ? [...picked, id] : picked.filter((item) => item !== id);
    if (props.value === undefined) setOwnMultiple(next);
    props.onValueChange?.(next);
  };

  const row = (habit: HabitPickerItem, index: number) => {
    const controlId = `${baseId}-${index}`;
    const metaId = `${controlId}-meta`;
    const checked = picked.includes(habit.id);
    const reason = habit.disabled
      ? habit.disabledReason
      : atMax && !checked
        ? maxReachedMessage
        : undefined;
    const rowDisabled = reason !== undefined;
    let control: ReactNode;
    if (props.mode === 'single') {
      const disabledProps: RadioDisabledProps = rowDisabled
        ? { disabled: true, disabledReason: reason }
        : {};
      control = (
        <Radio
          {...disabledProps}
          id={controlId}
          value={habit.id}
          aria-describedby={habit.meta ? metaId : undefined}
        />
      );
    } else {
      const disabledProps: CheckboxDisabledProps = rowDisabled
        ? { disabled: true, disabledReason: reason }
        : {};
      control = (
        <Checkbox
          {...disabledProps}
          id={controlId}
          name={name}
          value={habit.id}
          checked={checked}
          aria-describedby={habit.meta ? metaId : undefined}
          onChange={(event) => toggle(habit.id, event.currentTarget.checked)}
        />
      );
    }
    return (
      <div
        key={habit.id}
        data-part="row"
        data-disabled={rowDisabled || undefined}
        className={rowClasses}
      >
        {/* Above the label's overlay, so the tooltip of a blocked control still opens. */}
        <span className="relative z-10 flex size-tap shrink-0 items-center justify-center">
          {control}
        </span>
        <CategoryDot color={habit.color} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {/* The label's overlay covers the row, so a click anywhere on it picks the habit. */}
          <Label
            htmlFor={controlId}
            disabled={rowDisabled}
            className={cn(
              "after:absolute after:inset-0 after:content-['']",
              rowDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            <Text as="span" variant="label" tone={rowDisabled ? 'subtle' : 'default'}>
              {habit.name}
            </Text>
          </Label>
          {habit.meta && (
            <Text as="span" id={metaId} variant="caption" tone="muted">
              {habit.meta}
            </Text>
          )}
        </span>
      </div>
    );
  };

  const rows = shown.map(row);
  const placeholder = (text: string) => (
    <Text as="p" variant="bodySm" tone="muted" data-part="empty" className="py-3">
      {text}
    </Text>
  );
  const body =
    habits.length === 0
      ? placeholder(emptyLabel)
      : shown.length === 0
        ? placeholder(noMatchesLabel ?? emptyLabel)
        : null;

  return (
    <div data-mode={props.mode} className={cn('flex min-w-0 flex-col gap-stack', className)}>
      {searchLabel !== undefined && habits.length > 0 && (
        <SearchField
          label={searchLabel}
          placeholder={searchPlaceholder}
          clearLabel={searchClearLabel}
          value={query}
          onValueChange={setQuery}
          resultsLabel={needle && searchResultsLabel ? searchResultsLabel(shown.length) : undefined}
        />
      )}
      <fieldset
        aria-describedby={max !== undefined ? statusId : undefined}
        className="m-0 flex min-w-0 flex-col border-0 p-0"
      >
        <legend id={legendId} className={cn('p-0', !legendHidden && 'mb-1')}>
          {legendHidden ? (
            <VisuallyHidden>{legend}</VisuallyHidden>
          ) : (
            <Text as="span" variant="label">
              {legend}
            </Text>
          )}
        </legend>
        {body ??
          (props.mode === 'single' ? (
            <RadioGroup.Root
              name={name}
              value={picked[0] ?? ''}
              onValueChange={pickSingle}
              aria-labelledby={legendId}
              className="flex flex-col"
            >
              {rows}
            </RadioGroup.Root>
          ) : (
            <div className="flex flex-col">{rows}</div>
          ))}
        {max !== undefined && (
          <Text
            as="p"
            id={statusId}
            role="status"
            variant="caption"
            tone="muted"
            className="mt-1 empty:sr-only"
          >
            {atMax ? maxReachedMessage : ''}
          </Text>
        )}
      </fieldset>
    </div>
  );
}
