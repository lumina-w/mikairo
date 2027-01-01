import type { FilterSheetFilter, FilterSheetValue, MultiSelectFieldOption } from '@mikairo/ui';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FILTER_KEYS, type FilterKey, type ReportFilters } from '@/features/reports/r29-group';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterChips, FilterWindow } from '@/shared/filters/filters';

export interface ReportFilterChoice {
  key: FilterKey;
  options: Pick<MultiSelectFieldOption, 'label' | 'value'>[];
}

interface ReportFiltersOptions {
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

/** The filters of a report (flow 17): the button with its window, and the chips of what is on. */
export function useReportFilters({ choicesOf, value, onChange }: ReportFiltersOptions): {
  button: ReactElement;
  chips: ReactElement | null;
} {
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

  return {
    chips:
      active.length > 0 ? (
        <FilterChips active={active} value={value} onChange={(next) => onChange(toFilters(next))} />
      ) : null,
    button: (
      <>
        <FilterButton count={active.length} onClick={() => setOpen(true)} />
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
      </>
    ),
  };
}
