import type {
  FilterSheetChoice,
  FilterSheetFilter,
  FilterSheetValue,
  MultiSelectFieldOption,
} from '@mikairo/ui';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FILTER_KEYS, type FilterKey, type ReportFilters } from '@/features/reports/r29-group';
import {
  organizeFrom,
  type OrganizeKey,
  type ReportOrganize,
  SECTION_ORGANIZE,
} from '@/features/reports/report-organize';
import type { ReportSection } from '@/features/reports/report-view';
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
  /** The part on screen, which decides what the window organizes. */
  section: ReportSection;
  organize: ReportOrganize;
  onOrganize: (organize: ReportOrganize) => void;
}

function toFilters(value: FilterSheetValue): ReportFilters {
  return Object.fromEntries(
    FILTER_KEYS.flatMap((key) => (value[key]?.length ? [[key, [...(value[key] ?? [])]]] : [])),
  );
}

/**
 * The filters of a report and how its part is organized (flow 17): the button with its window, and
 * the chips of what is on.
 */
export function useReportFilters({
  choicesOf,
  value,
  onChange,
  section,
  organize,
  onOrganize,
}: ReportFiltersOptions): {
  button: ReactElement;
  chips: ReactElement | null;
} {
  const { t } = useTranslation(['report', 'today']);
  const [open, setOpen] = useState(false);
  const filtersOf = (draft: FilterSheetValue): FilterSheetFilter[] =>
    choicesOf(toFilters(draft)).map(({ key, options }) => ({
      id: key,
      label: t(`filters.${key}`),
      allLabel: t(key === 'polarity' || key === 'result' ? 'filters.all' : 'filters.allFeminine'),
      countLabel: (chosen) => t('filters.chosen', { count: chosen }),
      options,
    }));
  const choices: Record<OrganizeKey, Omit<FilterSheetChoice, 'id'>> = {
    group: {
      label: t('today:organize.groupBy'),
      options: [
        { value: 'area', label: t('filters.area') },
        { value: 'result', label: t('filters.result') },
        { value: 'polarity', label: t('filters.polarity') },
      ],
    },
    sort: {
      label: t('today:organize.sortBy'),
      options: [
        { value: 'tree', label: t('organize.tree') },
        { value: 'compliance', label: t('organize.compliance') },
      ],
    },
    areas: {
      label: t('organize.show'),
      options: [
        { value: 'all', label: t('organize.allLevels') },
        { value: 'area', label: t('organize.onlyAreas') },
      ],
    },
    time: {
      label: t('organize.show'),
      options: [
        { value: 'both', label: t('organize.both') },
        { value: 'habit', label: t('time.byHabit') },
        { value: 'branch', label: t('time.byBranch') },
      ],
    },
  };
  const keys = SECTION_ORGANIZE[section];
  const organizes = keys.length > 0;
  const active = activeFilters(filtersOf(value), value);

  return {
    chips:
      active.length > 0 ? (
        <FilterChips active={active} value={value} onChange={(next) => onChange(toFilters(next))} />
      ) : null,
    button: (
      <>
        <FilterButton organize={organizes} count={active.length} onClick={() => setOpen(true)} />
        <FilterWindow
          open={open}
          title={t(organizes ? 'organize.title' : 'filters.title')}
          description={t('filters.description')}
          filters={filtersOf}
          organize={keys.map((id) => ({ id, ...choices[id] }))}
          value={{
            ...value,
            ...Object.fromEntries(keys.map((key) => [key, [organize[key]]])),
          }}
          onApply={(next) => {
            onChange(toFilters(next));
            onOrganize(
              organizeFrom({
                ...organize,
                ...Object.fromEntries(keys.map((key) => [key, next[key]?.[0]])),
              }),
            );
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      </>
    ),
  };
}
