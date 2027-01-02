import type { FilterSheetFilter } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PACE_PARTS,
  type PacePart,
  type VisionFilters,
  type VisionView,
} from '@/features/vision/filter-matches';
import { OBJECTIVE_TYPES } from '@/features/vision/objective-draft';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { periodsOf } from '@/features/vision/vision-periods';
import { activeFilters } from '@/shared/filters/active-filters';
import { FilterButton, FilterWindow } from '@/shared/filters/filters';

const STATUSES = ['planned', 'active', 'achieved', 'dropped'] as const;

/** The filters of a view, in the order they show. */
function useViewFilters(view: VisionView, year: number): FilterSheetFilter[] {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const text = useVisionText();
  const filter = (
    id: string,
    name: 'area' | 'pace' | 'plans' | 'quarter' | 'status' | 'type',
    options: FilterSheetFilter['options'],
    allLabel = t('filters.all'),
  ): FilterSheetFilter => ({
    id,
    label: t(`filters.${name}`),
    allLabel,
    countLabel: (count) => t('filters.chosen', { count }),
    options,
  });
  const plan = view === 'plan';
  // The columns of the board are its status; the other views keep one each.
  const status = filter(
    plan ? 'status' : 'year',
    'status',
    STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
    t(plan ? 'filters.allOpen' : 'filters.allButDropped'),
  );
  const shared = [
    filter(
      'area',
      'area',
      areas.map(({ key, name, color }) => ({ value: key, label: name, color })),
      t('filters.allAreas'),
    ),
    filter(
      'type',
      'type',
      OBJECTIVE_TYPES.map((value) => ({ value, label: t(`type.${value}`) })),
    ),
  ];
  if (plan)
    return [
      status,
      ...shared,
      filter('plans', 'plans', [
        { value: 'tasks', label: t('filters.plansTasks') },
        { value: 'routine', label: t('filters.plansRoutine') },
        { value: 'savings', label: t('filters.plansSavings') },
      ]),
    ];
  if (view === 'year') return [status, ...shared];
  return [
    filter(
      'pace',
      'pace',
      PACE_PARTS.map((value) => ({ value, label: t(`filters.paceParts.${value}`) })),
    ),
    ...shared,
    filter(
      'quarter',
      'quarter',
      periodsOf(year)
        .filter(({ span }) => span === 'quarter')
        .map((period) => ({ value: period.key, label: text.periodName(period) })),
    ),
  ];
}

export interface FiltersOfView {
  view: VisionView;
  year: number;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
  /** How many objectives a value of "How it is going" would show with the filters of the window. */
  countPace?: (part: PacePart, draft: VisionFilters) => number;
}

/**
 * The filters of a view: the values that are on, the button that opens them and their window, for
 * the page to place. The filters that views share are kept between them.
 */
export function useVisionFilters({ view, year, filters, onFilters, countPace }: FiltersOfView) {
  const { t } = useTranslation('vision');
  const [open, setOpen] = useState(false);
  const shown = useViewFilters(view, year);
  const active = activeFilters(shown, filters);
  // Only the window says how many each one has: the chips under the button just name them.
  const counted = (draft: VisionFilters) =>
    shown.map((filter) =>
      filter.id === 'pace' && countPace
        ? {
            ...filter,
            options: PACE_PARTS.map((value) => ({
              value,
              label: t('filters.withCount', {
                label: t(`filters.paceParts.${value}`),
                count: countPace(value, draft),
              }),
            })),
          }
        : filter,
    );
  return {
    active,
    button: <FilterButton count={active.length} onClick={() => setOpen(true)} />,
    sheet: (
      <FilterWindow
        open={open}
        title={t('filters.title')}
        filters={counted}
        value={filters}
        onClose={() => setOpen(false)}
        onApply={(value) => {
          // The filters it does not show stay: those of the other views.
          const kept = Object.fromEntries(
            Object.entries(filters).filter(([key]) => !shown.some(({ id }) => id === key)),
          );
          onFilters({ ...value, ...kept });
          setOpen(false);
        }}
      />
    ),
  };
}
