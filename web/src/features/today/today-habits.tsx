import { Button, FilterSheet, type FilterSheetValue, Text } from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import { habitsByCategory } from '@/features/today/today-order';
import { TodaySection } from '@/features/today/today-section';
import type { TodayHabit } from '@/features/today/use-today';
import { areaColor } from '@/shared/lib/life-areas';

const FILTERS = ['type', 'area', 'status'] as const;

/** The list of habits of an area, or of one of its categories, of the same kind as the section. */
const habitsPath = (id: 'build' | 'quit', area: string, category?: string) =>
  `/habits?${new URLSearchParams({
    kind: id === 'build' ? 'positive' : 'negative',
    area,
    ...(category ? { category } : {}),
  })}`;

const statusOf = (item: TodayHabit) => (item.period.met_minimum ? 'met' : 'pending');

/**
 * The habits to build or to quit of the day, by area and category, with filters of their own.
 * Every result of a filter shows, so nothing it found stays behind the button.
 */
export function TodayHabits({
  id,
  title,
  habits,
  branches,
  card,
}: {
  id: 'build' | 'quit';
  title: string;
  habits: readonly TodayHabit[];
  branches: ReadonlyMap<string, Branch>;
  /** The card of a habit; under the heading of a category it goes one level down. */
  card: (item: TodayHabit, headingLevel: 3 | 4) => ReactElement;
}) {
  const { t, i18n } = useTranslation('today');
  const locale = i18n.language;
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<FilterSheetValue>({});
  if (habits.length === 0) return null;

  const [type, area, status] = FILTERS.map((filter) => filters[filter]?.[0]);
  const active = [type, area, status].filter(Boolean).length;
  const shown = habits.filter(
    (item) =>
      (!type || item.habit.link_type === type) &&
      (!area || item.habit.area === area) &&
      (!status || statusOf(item) === status),
  );
  const areas = new Map(
    [...branches.values()].map((branch) => [
      branch.area.key as string,
      nameIn(branch.area, locale),
    ]),
  );
  const present = [...new Set(habits.map((item) => item.habit.area))]
    .map((key) => ({ value: key, label: areas.get(key) ?? key, color: areaColor[key] ?? 'slate' }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  const label = active ? t('filters.openCount', { count: active }) : t('filters.open');

  return (
    <>
      <TodaySection
        id={id}
        title={title}
        progress={t('sections.progress', {
          done: habits.filter((item) => statusOf(item) === 'met').length,
          total: habits.length,
        })}
        showAll={active > 0}
        // One habit has nothing to filter, unless a filter is already on.
        {...(habits.length > 1 || active > 0
          ? {
              action: (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={SlidersHorizontal}
                  aria-label={t('filters.openOf', { label, section: title })}
                  onClick={() => setOpen(true)}
                >
                  {label}
                </Button>
              ),
            }
          : {})}
        empty={
          <Text as="p" tone="muted">
            {t('filters.empty')}
          </Text>
        }
        groups={habitsByCategory(shown, branches, locale).map(({ key, branch, habits: items }) => ({
          key,
          ...(branch
            ? {
                path: [
                  { label: branch.names[0], link: <Link to={habitsPath(id, branch.area)} /> },
                  { label: branch.names[1], link: <Link to={habitsPath(id, branch.area, key)} /> },
                ],
              }
            : {}),
          items: items.map((item) => card(item, branch ? 4 : 3)),
        }))}
      />
      <FilterSheet
        open={open}
        title={t('filters.title', { section: title.toLocaleLowerCase(locale) })}
        applyLabel={t('filters.apply')}
        clearLabel={t('filters.clear')}
        closeLabel={t('filters.close')}
        defaultValue={filters}
        onClose={() => setOpen(false)}
        onApply={(value) => {
          setFilters(value);
          setOpen(false);
        }}
        filters={[
          {
            id: 'type',
            label: t('filters.type'),
            allLabel: t('filters.all'),
            options: [
              { value: 'calendar', label: t('filters.calendar') },
              { value: 'free', label: t('filters.free') },
            ],
          },
          { id: 'area', label: t('filters.area'), allLabel: t('filters.all'), options: present },
          {
            id: 'status',
            label: t('filters.status'),
            allLabel: t('filters.all'),
            options: [
              { value: 'pending', label: t('filters.pending') },
              { value: 'met', label: t('filters.met') },
            ],
          },
        ]}
      />
    </>
  );
}
