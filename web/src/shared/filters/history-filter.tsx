import { type FilterSheetFilter, type FilterSheetValue, Stack } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterChips, FilterWindow } from '@/shared/filters/filters';

const ID = 'kind';

/** The dropdown takes several values: the last one chosen replaces the one before. */
const onlyLast = (value: FilterSheetValue): FilterSheetValue => ({
  [ID]: (value[ID] ?? []).slice(-1),
});

/**
 * The one filter of a history, the same in every one: the filter button with its window, and a chip
 * that takes the choice off. It holds one choice at a time and never groups or sorts.
 */
export function HistoryFilter<Value extends string>({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  /** What it chooses, such as "Result". */
  label: string;
  /** The choice of no filter, such as "All". */
  allLabel: string;
  options: readonly { value: Value; label: string }[];
  /** The choice that is on; nothing shows every row. */
  value: Value | undefined;
  /** Runs with the new choice; the history goes back to its first page. */
  onChange: (value: Value | undefined) => void;
}) {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const filters: FilterSheetFilter[] = [{ id: ID, label, allLabel, options }];
  const chosen: FilterSheetValue = { [ID]: value ? [value] : [] };
  const active = activeFilters(filters, chosen);
  const apply = (next: FilterSheetValue) =>
    onChange(options.find((option) => option.value === onlyLast(next)[ID]?.[0])?.value);

  return (
    <Stack direction="horizontal" gap={2} wrap align="center">
      <FilterButton count={active.length} onClick={() => setOpen(true)} />
      <FilterChips active={active} value={chosen} onChange={apply} />
      <FilterWindow
        open={open}
        title={t('filters.filter')}
        filters={filters}
        value={chosen}
        adjust={onlyLast}
        onApply={(next) => {
          apply(next);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
