import type { FilterSheetFilter, FilterSheetValue, MultiSelectFieldOption } from '@mikairo/ui';
import { Stack } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FILTER_KEYS, type FilterKey, type ReportFilters } from '@/features/reports/r29-group';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterChips, FilterWindow } from '@/shared/filters/filters';

export interface ReportFilterChoice {
  key: FilterKey;
  options: Pick<MultiSelectFieldOption, 'color' | 'label' | 'value'>[];
}

interface ReportFiltersBarProps {
  /** The filters to show for some chosen values: a category only shows once it has an area. */
  choicesOf: (value: ReportFilters) => ReportFilterChoice[];
  value: ReportFilters;
  onChange: (value: ReportFilters) => void;
}

function toFilters(value: FilterSheetValue): ReportFilters {
  return Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (value[key]?.length ? [[key, [...(value[key] ?? [])]]] : [])),
  );
}

/** The filters of a report (flow 17): the button, the window and the chips of every page. */
export function ReportFiltersBar({ choicesOf, value, onChange }: ReportFiltersBarProps) {
  const { t } = useTranslation('report');
  const [open, setOpen] = useState(false);
  const filtersOf = (draft: FilterSheetValue): FilterSheetFilter[] =>
    choicesOf(toFilters(draft)).map(({ key, options }) => ({
      id: key,
      label: t(`filters.${key}`),
      allLabel: t(key === 'polarity' || key === 'result' ? 'filters.all' : 'filters.allFeminine'),
      countLabel: (chosen) => t('filters.chosen', { count: chosen }),
      options,
    }));
  const active = activeFilters(filtersOf(value), value);

  return (
    <Stack direction="horizontal" gap={2} wrap align="center">
      <FilterButton count={active.length} onClick={() => setOpen(true)} />
      <FilterChips active={active} value={value} onChange={(next) => onChange(toFilters(next))} />
      <FilterWindow
        open={open}
        title={t('filters.title')}
        description={t('filters.description')}
        filters={filtersOf}
        value={value}
        onApply={(next) => {
          onChange(toFilters(next));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </Stack>
  );
}
