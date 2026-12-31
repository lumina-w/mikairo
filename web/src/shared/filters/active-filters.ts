import type { FilterSheetFilter, FilterSheetValue } from '@mikairo/ui';

export interface ActiveFilter {
  /** The id of the filter. */
  id: string;
  value: string;
  /** The names of the filter and of its value, as the person reads them. */
  filter: string;
  label: string;
}

/** The values that are on, in the order of the filters; one that is no option now is left out. */
export const activeFilters = (
  filters: readonly FilterSheetFilter[],
  value: FilterSheetValue,
): ActiveFilter[] =>
  filters.flatMap(({ id, label, options }) =>
    options
      .filter((option) => value[id]?.includes(option.value))
      .map((option) => ({ id, value: option.value, filter: label, label: option.label })),
  );
