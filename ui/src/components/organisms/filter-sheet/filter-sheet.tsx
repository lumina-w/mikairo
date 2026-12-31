import { Check } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import {
  ChipGroup,
  type ChipGroupDisabledProps,
  type ChipGroupOption,
  type ChipGroupSelectionMode,
} from '@/components/molecules/chip-group/chip-group';
import {
  MultiSelectField,
  type MultiSelectFieldDisabledProps,
} from '@/components/molecules/multi-select-field/multi-select-field';
import { SelectField } from '@/components/molecules/select-field/select-field';
import {
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';
import { cn } from '@/lib/cn';

/** The chosen values of every filter, by the filter's `id`; a filter with none is left out or `[]`. */
export type FilterSheetValue = Readonly<Record<string, readonly string[]>>;

/**
 * How the filters show: `chips` (the default), a group of chips under each other, or `dropdowns`,
 * a MultiSelectField each, side by side from 768 px (one row up to four, rows of three from five)
 * and stacked below it.
 */
export type FilterSheetLayout = 'chips' | 'dropdowns';

/** One filter of the sheet, shown as a labelled group of chips or as a dropdown. */
export interface FilterSheetFilter {
  /**
   * The label of a first chip that clears this filter, such as "All". A `single` filter needs it
   * to be cleared, since pressing its pressed chip keeps it. In a dropdown, its text while nothing
   * is chosen and its first row, which clears it; the filter's label without it.
   */
  allLabel?: string;
  /**
   * The text of a dropdown with two or more chosen, such as `(count) => \`${count} areas\``; it
   * lists their labels without it. Chips do not use it.
   */
  countLabel?: (count: number) => string;
  /**
   * Why the filter cannot be used yet, such as "Choose a category first": its chips stay focusable
   * but inert and say it in their tooltip.
   */
  disabledReason?: string;
  /** A key unique within the sheet, such as `kind`, `area` or `label`; the key of its values. */
  id: string;
  /** What the filter chooses, such as "Area"; shown above its chips or its dropdown. */
  label: string;
  /** The chips or the rows of the dropdown, in the order they show; a filter with none is not shown. */
  options: readonly ChipGroupOption[];
  /** Draws the emphasis border around the pressed chips, as the category filters do. */
  outlined?: boolean;
  /**
   * `single` (the default) keeps one chip pressed; `multiple` lets several be pressed at once. A
   * dropdown always takes several.
   */
  selectionMode?: ChipGroupSelectionMode;
}

/** One way to organize the results, such as how to group them: a dropdown with one choice. */
export interface FilterSheetChoice {
  /** A key unique within the sheet, filters included, such as `group`; the key of its value. */
  id: string;
  /** What it organizes, such as "Group by"; shown above its dropdown. */
  label: string;
  /** The choices, in the order they show; the first one is chosen until the person picks another. */
  options: readonly { label: string; value: string }[];
}

export interface FilterSheetProps {
  /** The text of the button that applies the filters, such as "Show 12 habits". */
  applyLabel: string;
  /**
   * The text of the button that clears every filter of the sheet, such as "Clear all"; what
   * `organize` holds stays.
   */
  clearLabel: string;
  /** The accessible name of the close button, an X with no visible text, such as "Close". */
  closeLabel: string;
  /**
   * The values the sheet starts from each time it opens when uncontrolled, such as the filters
   * applied now; none chosen without it. Closing without applying drops the changes.
   */
  defaultValue?: FilterSheetValue;
  /** One sentence under the title, such as "Every section recomputes for the group you form." */
  description?: string;
  /** The filters, in the order they show. */
  filters: readonly FilterSheetFilter[];
  /**
   * Renders the card in place, always open, with no scrim and without taking the focus: `sheet` as
   * on a phone, `modal` as from 768 px. Only for documentation previews.
   */
  inline?: BottomSheetInline;
  /**
   * `chips` (the default) stacks a group of chips per filter; `dropdowns` shows each filter as a
   * dropdown that takes several values, side by side from 768 px, where the modal widens to 640 px
   * (one row up to four, rows of three from five), and stacked on a phone.
   */
  layout?: FilterSheetLayout;
  /** Runs with the chosen values when the person presses the apply button; the product closes it. */
  onApply: (value: FilterSheetValue) => void;
  /** Runs when the person closes it without applying: the X, Escape or a swipe down. */
  onClose: () => void;
  /**
   * Runs with every change of the chosen values, such as to recompute the options of a dependent
   * filter or the count in `applyLabel`.
   */
  onValueChange?: (value: FilterSheetValue) => void;
  /**
   * How the results are organized, such as group by and sort by: dropdowns with one choice each, in
   * a row under the filters. Their values come with those of the filters, under their own `id`.
   */
  organize?: readonly FilterSheetChoice[];
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** What the sheet holds, such as "Filters"; the dialog's name. */
  title: string;
  /** The chosen values when the sheet is controlled; pair it with `onValueChange`. */
  value?: FilterSheetValue;
}

/** More dropdowns than these in one row of the 640 px modal cut their values. */
const ONE_ROW = 4;

const empty: FilterSheetValue = {};

/**
 * The filters of a list or a report in a BottomSheet: one ChipGroup or one dropdown per filter, such
 * as build or quit, result, area, category, subcategory, goal and label, and a footer that clears every filter
 * or applies them. The choices are a draft until the person applies them; closing the sheet drops
 * them. Every option and every word comes from the product, which also computes the result of the
 * filters.
 */
export function FilterSheet({
  applyLabel,
  clearLabel,
  closeLabel,
  defaultValue = empty,
  description,
  filters,
  inline,
  layout = 'chips',
  onApply,
  onClose,
  onValueChange,
  open,
  organize = [],
  title,
  value,
}: FilterSheetProps) {
  const [own, setOwn] = useState<FilterSheetValue>(defaultValue);
  const [wasOpen, setWasOpen] = useState(open);
  // An uncontrolled sheet starts each opening from `defaultValue`, so a closed draft is dropped.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOwn(defaultValue);
  }
  const controlled = value !== undefined;
  const chosen = controlled ? value : own;

  const commit = (next: FilterSheetValue) => {
    if (!controlled) setOwn(next);
    onValueChange?.(next);
  };
  // Clearing takes the filters away and leaves how the results are organized.
  const clear = () =>
    commit(
      Object.fromEntries(
        organize.flatMap(({ id }) => (chosen[id] ? [[id, chosen[id]] as const] : [])),
      ),
    );
  const choose = (id: string, values: readonly string[]) => commit({ ...chosen, [id]: values });

  const shown = filters.filter((filter) => filter.options.length > 0);
  const oneRow = shown.length <= ONE_ROW;

  const sheet = (
    <BottomSheet
      open={open}
      inline={inline}
      title={title}
      description={description}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" fullWidth onClick={clear}>
            {clearLabel}
          </Button>
          <Button icon={Check} fullWidth onClick={() => onApply(chosen)}>
            {applyLabel}
          </Button>
        </>
      }
    >
      <div className={cn('flex flex-col', layout === 'dropdowns' ? 'gap-4' : 'gap-5')}>
        {layout === 'dropdowns' ? (
          <div
            data-layout="dropdowns"
            className={cn(
              'grid gap-3',
              inline === undefined && 'max-md:gap-2',
              // A preview in place follows its own shape, not the width of the window.
              inline === undefined &&
                (oneRow ? 'md:auto-cols-fr md:grid-flow-col' : 'md:grid-cols-3'),
              inline === 'modal' && (oneRow ? 'auto-cols-fr grid-flow-col' : 'grid-cols-3'),
            )}
          >
            {shown.map((filter) => {
              const blocked: MultiSelectFieldDisabledProps = filter.disabledReason
                ? { disabled: true, disabledReason: filter.disabledReason }
                : {};
              return (
                <MultiSelectField
                  key={filter.id}
                  {...blocked}
                  label={filter.label}
                  allLabel={filter.allLabel ?? filter.label}
                  countLabel={filter.countLabel}
                  options={filter.options.map(({ color, label, value: option }) => ({
                    color,
                    label,
                    value: option,
                  }))}
                  value={chosen[filter.id] ?? []}
                  onValueChange={(next) => choose(filter.id, next)}
                />
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {shown.map((filter) => {
              const values = chosen[filter.id] ?? [];
              const blocked: ChipGroupDisabledProps = filter.disabledReason
                ? { disabled: true, disabledReason: filter.disabledReason }
                : {};
              const shared = {
                allLabel: filter.allLabel,
                label: filter.label,
                options: filter.options,
                outlined: filter.outlined,
              };
              return (
                <div key={filter.id} data-filter={filter.id}>
                  {filter.selectionMode === 'multiple' ? (
                    <ChipGroup
                      {...shared}
                      {...blocked}
                      selectionMode="multiple"
                      value={[...values]}
                      onValueChange={(next) => choose(filter.id, next)}
                    />
                  ) : (
                    <ChipGroup
                      {...shared}
                      {...blocked}
                      value={values[0] ?? null}
                      onValueChange={(next) => choose(filter.id, next === null ? [] : [next])}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
        {organize.length > 0 && (
          <div data-part="organize" className="grid auto-cols-fr grid-flow-col gap-3">
            {organize.map((choice) => (
              <SelectField
                key={choice.id}
                className="min-w-0"
                label={choice.label}
                labels={{ empty: '' }}
                placeholder={choice.label}
                options={[...choice.options]}
                value={chosen[choice.id]?.[0] ?? choice.options[0]?.value}
                onValueChange={(next) => choose(choice.id, [next])}
              />
            ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );

  // Three dropdowns do not fit side by side in the modal's 480 px without cutting their values, so
  // the sheet takes the width of a form there. `contents` adds no box of its own.
  return layout === 'dropdowns' ? (
    <div className="contents [--mk-container-modal:var(--mk-container-form)]">{sheet}</div>
  ) : (
    sheet
  );
}
