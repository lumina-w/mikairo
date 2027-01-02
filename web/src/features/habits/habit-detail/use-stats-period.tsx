import type { FilterSheetFilter, FilterSheetValue } from '@mikairo/ui';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { StatsPeriod } from '@/features/habits/use-habit-detail';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterChips, FilterWindow } from '@/shared/filters/filters';

const ID = 'period';

/** The dropdown takes several values: the last one chosen replaces the one before. */
const onlyLast = (value: FilterSheetValue): FilterSheetValue => ({
  [ID]: (value[ID] ?? []).slice(-1),
});

/**
 * How long the range of the Progress tab is, behind the filter button. There is always one: the
 * usual one is not a filter, so it has no count and no chip, and taking a chip off returns to it.
 */
export function useStatsPeriod({
  options,
  usual,
  onChange,
}: {
  options: readonly StatsPeriod[];
  usual: StatsPeriod;
  onChange: () => void;
}): { period: StatsPeriod; button: ReactElement; chips: ReactElement } {
  const { t } = useTranslation(['habitDetail', 'common']);
  const [period, setPeriod] = useState(usual);
  const [open, setOpen] = useState(false);

  // The usual one is the first row of the dropdown, the one that takes the choice off.
  const filters: FilterSheetFilter[] = [
    {
      id: ID,
      label: t('progress.period'),
      allLabel: t(`page.periods.${usual}`),
      options: options
        .filter((option) => option !== usual)
        .map((value) => ({ value, label: t(`page.periods.${value}`) })),
    },
  ];
  const chosen: FilterSheetValue = { [ID]: period === usual ? [] : [period] };
  const active = activeFilters(filters, chosen);
  const apply = (value: FilterSheetValue) => {
    const next = options.find((option) => option === onlyLast(value)[ID]?.[0]) ?? usual;
    if (next !== period) onChange();
    setPeriod(next);
  };

  return {
    period,
    button: (
      <>
        <FilterButton count={active.length} onClick={() => setOpen(true)} />
        <FilterWindow
          open={open}
          title={t('common:filters.filter')}
          filters={filters}
          value={chosen}
          adjust={onlyLast}
          onApply={(value) => {
            apply(value);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      </>
    ),
    chips: <FilterChips active={active} value={chosen} onChange={apply} />,
  };
}
