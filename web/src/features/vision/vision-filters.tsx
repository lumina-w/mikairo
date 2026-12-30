import { Button, FilterSheet, Stack, Text } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  changedFilters,
  otherFilters,
  type VisionFilters,
  type VisionView,
} from '@/features/vision/filter-matches';
import { OBJECTIVE_TYPES } from '@/features/vision/objective-draft';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { periodsOf } from '@/features/vision/vision-periods';

const STATUSES = ['planned', 'active', 'achieved', 'dropped'] as const;

/** How many objectives a view shows and its filters; the shared ones are kept between views. */
export function VisionFilterBar({
  view,
  year,
  count,
  filters,
  onFilters,
}: {
  view: VisionView;
  year: number;
  count: number;
  filters: VisionFilters;
  onFilters: (filters: VisionFilters) => void;
}) {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const text = useVisionText();
  const [open, setOpen] = useState(false);
  const others = otherFilters(view);
  const chosen = changedFilters(filters, view);
  const own =
    view === 'board'
      ? [
          {
            id: 'pace',
            label: t('filters.pace'),
            allLabel: t('filters.all'),
            options: [
              { value: 'on_pace', label: t('filters.onPace') },
              { value: 'behind', label: t('filters.behind') },
            ],
          },
          {
            id: 'attention',
            label: t('filters.attention'),
            allLabel: t('filters.all'),
            options: [{ value: 'pending', label: t('overview.decisions') }],
          },
          {
            id: 'quarter',
            label: t('filters.quarter'),
            allLabel: t('filters.all'),
            options: periodsOf(year)
              .filter(({ span }) => span === 'quarter')
              .map((period) => ({ value: period.key, label: text.periodName(period) })),
          },
        ]
      : view === 'plan'
        ? [
            {
              id: 'plans',
              label: t('filters.plans'),
              allLabel: t('filters.all'),
              options: [
                { value: 'tasks', label: t('filters.plansTasks') },
                { value: 'routine', label: t('filters.plansRoutine') },
                { value: 'savings', label: t('filters.plansSavings') },
              ],
            },
          ]
        : [];
  return (
    <>
      <Stack direction="horizontal" justify="between" align="center" gap={3} wrap>
        <Text as="p" tone="muted">
          {t('board.count', { count })}
        </Text>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
          {chosen ? t('filters.openCount', { count: chosen }) : t('filters.open')}
        </Button>
      </Stack>
      <FilterSheet
        key={open ? 'open' : 'closed'}
        open={open}
        title={t('filters.title')}
        applyLabel={t('filters.apply')}
        clearLabel={t('filters.clear')}
        closeLabel={t('filters.close')}
        defaultValue={filters}
        onClose={() => setOpen(false)}
        onApply={(value) => {
          const kept = Object.fromEntries(
            others.flatMap((id) => (filters[id] ? [[id, filters[id]]] : [])),
          );
          onFilters({ ...value, ...kept });
          setOpen(false);
        }}
        filters={[
          {
            id: view === 'plan' ? 'status' : 'board',
            label: t('filters.status'),
            allLabel: t('filters.all'),
            options: STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
          },
          {
            id: 'area',
            label: t('filters.area'),
            allLabel: t('filters.all'),
            options: areas.map(({ key, name, color }) => ({ value: key, label: name, color })),
          },
          {
            id: 'type',
            label: t('filters.type'),
            allLabel: t('filters.all'),
            options: OBJECTIVE_TYPES.map((value) => ({ value, label: t(`type.${value}`) })),
          },
          ...own,
        ]}
      />
    </>
  );
}
