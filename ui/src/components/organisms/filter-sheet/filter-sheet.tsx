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
  BottomSheet,
  type BottomSheetInline,
} from '@/components/organisms/bottom-sheet/bottom-sheet';

/** The chosen values of every filter, by the filter's `id`; a filter with none is left out or `[]`. */
export type FilterSheetValue = Readonly<Record<string, readonly string[]>>;

/** One filter of the sheet, shown as a labelled group of chips. */
export interface FilterSheetFilter {
  /**
   * The label of a first chip that clears this filter, such as "All". A `single` filter needs it
   * to be cleared, since pressing its pressed chip keeps it.
   */
  allLabel?: string;
  /**
   * Why the filter cannot be used yet, such as "Choose a category first": its chips stay focusable
   * but inert and say it in their tooltip.
   */
  disabledReason?: string;
  /** A key unique within the sheet, such as `kind`, `area` or `label`; the key of its values. */
  id: string;
  /** What the filter chooses, such as "Area"; shown above its chips. */
  label: string;
  /** The chips, in the order they show; a filter with none is not shown. */
  options: readonly ChipGroupOption[];
  /** Draws the emphasis border around the pressed chips, as the category filters do. */
  outlined?: boolean;
  /** `single` (the default) keeps one chip pressed; `multiple` lets several be pressed at once. */
  selectionMode?: ChipGroupSelectionMode;
}

export interface FilterSheetProps {
  /** The text of the button that applies the filters, such as "Show 12 habits". */
  applyLabel: string;
  /** The text of the button that clears every filter of the sheet, such as "Clear all". */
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
  /** Runs with the chosen values when the person presses the apply button; the product closes it. */
  onApply: (value: FilterSheetValue) => void;
  /** Runs when the person closes it without applying: the X, Escape or a swipe down. */
  onClose: () => void;
  /**
   * Runs with every change of the chosen values, such as to recompute the options of a dependent
   * filter or the count in `applyLabel`.
   */
  onValueChange?: (value: FilterSheetValue) => void;
  /** Whether the sheet is shown; the product owns this state. */
  open: boolean;
  /** What the sheet holds, such as "Filters"; the dialog's name. */
  title: string;
  /** The chosen values when the sheet is controlled; pair it with `onValueChange`. */
  value?: FilterSheetValue;
}

const empty: FilterSheetValue = {};

/**
 * The filters of a list or a report in a BottomSheet: one ChipGroup per filter, such as build or
 * quit, result, area, category, subcategory, goal and label, and a footer that clears every filter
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
  onApply,
  onClose,
  onValueChange,
  open,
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
  const choose = (id: string, values: readonly string[]) => commit({ ...chosen, [id]: values });

  return (
    <BottomSheet
      open={open}
      inline={inline}
      title={title}
      description={description}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" fullWidth onClick={() => commit({})}>
            {clearLabel}
          </Button>
          <Button icon={Check} fullWidth onClick={() => onApply(chosen)}>
            {applyLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {filters
          .filter((filter) => filter.options.length > 0)
          .map((filter) => {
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
    </BottomSheet>
  );
}
