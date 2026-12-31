import { Button, Chip, FilterSheet, IconButton, Stack } from '@mikairo/ui';
import { SlidersHorizontal } from 'lucide-react';
import { type ReactElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  countPeriod,
  type HabitSummary,
  hasMissedDay,
  kindOf,
  occurring,
  type PeriodLine,
  share,
} from '@/features/calendar/period-model';
import type { CalendarChoices } from '@/features/calendar/use-calendar-choices';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import {
  applyFilters,
  type ChosenValues,
  groupItems,
  type OrganizedGroup,
  type OrganizeFilter,
  type OrganizeGrouping,
  type OrganizeSort,
  sortItems,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { areaColor } from '@/shared/lib/life-areas';

const LINK_TYPES = ['calendar', 'free'] as const;
const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;

const habitsPath = (habit: HabitSummary, branch: Record<string, string>) =>
  `/habits?${new URLSearchParams({ kind: habit.kind, ...branch })}`;

export interface CalendarFilters {
  /** At least one filter is on. */
  active: boolean;
  /** The lines the filters let in, also the ones with nothing to show, which totals still count. */
  lines: PeriodLine[];
  /** Whether a habit of a day passes the filters and has something to show in the period. */
  shows: (habit: HabitSummary) => boolean;
  /** Whether a habit passes the filters, for data of another range, such as the trend. */
  includes: (habit: HabitSummary) => boolean;
  /** Lines sorted and grouped as the person chose. */
  organized: (lines: readonly PeriodLine[]) => OrganizedGroup<PeriodLine>[];
  grouping: string;
  /** The button that opens the filters: only its icon and how many are on, on a phone. */
  button: ReactElement;
  /** A chip for each filter that is on, which takes it off; nothing without filters. */
  chips: ReactElement | null;
}

/**
 * The filters of Calendar over the lines of the period: everything under them, the summary and the
 * charts included, counts only what they let in. `organize` adds how the table groups and sorts.
 */
export function useCalendarFilters(
  all: readonly PeriodLine[],
  choices: CalendarChoices,
  { organize = false }: { organize?: boolean } = {},
): CalendarFilters {
  const { t, i18n } = useTranslation(['calendar', 'today', 'habitForm']);
  const locale = i18n.language;
  const [open, setOpen] = useState(false);
  const phone = useMediaQuery(PHONE_QUERY);
  const branches = branchesOf(useLifeTree().data ?? []);
  const { compare } = new Intl.Collator(locale);

  const habit: OrganizeFilter<PeriodLine> = {
    id: 'habit',
    label: t('filters.habit'),
    allLabel: t('filters.allHabits'),
    countLabel: (count) => t('filters.habits', { count }),
    options: occurring(all)
      .map((line) => ({
        value: line.habit.id,
        label: line.habit.title,
        color: areaColor[line.habit.area] ?? 'slate',
      }))
      .sort((a, b) => compare(a.label, b.label)),
    valueOf: (line) => line.habit.id,
  };
  const area = useAreaFilter<PeriodLine>((line) => line.habit.area);
  const type: OrganizeFilter<PeriodLine> = {
    id: 'type',
    label: t('today:filters.type'),
    allLabel: t('today:organize.all'),
    countLabel: (count) => t('today:filters.types', { count }),
    options: LINK_TYPES.map((value) => ({ value, label: t(`today:filters.${value}`) })),
    valueOf: (line) => line.habit.link_type,
  };
  const result: OrganizeFilter<PeriodLine> = {
    id: 'result',
    label: t('filters.result'),
    allLabel: t('today:organize.all'),
    countLabel: (count) => t('filters.results', { count }),
    options: [{ value: 'missed', label: t('filters.missed') }],
    valueOf: (line) => (hasMissedDay(line) ? 'missed' : ''),
  };
  const filters = [habit, area, type, result];

  // A value that is no option of this period, such as a habit of another month, filters nothing.
  const active = filters.flatMap((filter) =>
    filter.options
      .filter((option) => choices.filters[filter.id]?.includes(option.value))
      .map((option) => ({ filter, option })),
  );
  const chosen: ChosenValues = Object.fromEntries(
    filters.map(({ id }) => [
      id,
      active.filter(({ filter }) => filter.id === id).map(({ option }) => option.value),
    ]),
  );
  const lines = applyFilters(all, filters, chosen);

  const byOption =
    (options: readonly { value: string; label: string }[], valueOf: (line: PeriodLine) => string) =>
    (line: PeriodLine) => {
      const order = options.findIndex(({ value }) => value === valueOf(line));
      const option = options[order];
      return option && { levels: [{ key: option.value, label: option.label }] as const, order };
    };
  const byAreaAndCategory: OrganizeGrouping<PeriodLine> = {
    value: 'area',
    label: t('today:filters.areaCategory'),
    groupOf: (line) => {
      const branch = branches.get(line.habit.subcategory);
      return (
        branch && {
          levels: [
            {
              key: branch.area.key,
              label: nameIn(branch.area, locale),
              link: <Link to={habitsPath(line.habit, { area: branch.area.key })} />,
            },
            {
              key: branch.category.key,
              label: nameIn(branch.category, locale),
              link: (
                <Link
                  to={habitsPath(line.habit, {
                    area: branch.area.key,
                    category: branch.category.key,
                  })}
                />
              ),
            },
          ],
        }
      );
    },
  };
  const groupings: OrganizeGrouping<PeriodLine>[] = [
    byAreaAndCategory,
    { value: 'type', label: type.label, groupOf: byOption(type.options, type.valueOf) },
    {
      value: 'frequency',
      label: t('today:filters.frequency'),
      groupOf: byOption(
        FREQUENCIES.map((value) => ({ value, label: t(`habitForm:create.frequency.${value}`) })),
        (line) => line.habit.frequency,
      ),
    },
    { value: 'none', label: t('today:organize.none') },
  ];
  // A habit with no result yet goes last.
  const completion = (line: PeriodLine) => share(countPeriod([line])) ?? -1;
  const byName: OrganizeSort<PeriodLine> = { value: 'name', label: t('today:organize.name') };
  const sorts: OrganizeSort<PeriodLine>[] = [
    byName,
    {
      value: 'completion',
      label: t('filters.completion'),
      compare: (a, b) => completion(b) - completion(a),
    },
  ];
  const { preferences } = choices;
  const grouping = groupings.find(({ value }) => value === preferences.group) ?? byAreaAndCategory;
  const sort = sorts.find(({ value }) => value === preferences.sort) ?? byName;

  const known = new Set(lines.map((line) => line.habit.id));
  const hidden = new Set(all.filter(({ occurs }) => !occurs).map((line) => line.habit.id));
  // A habit that ended before this period has no line here: only what it is can be checked.
  const includes = (item: HabitSummary) =>
    known.has(item.id) ||
    (!all.some((line) => line.habit.id === item.id) &&
      applyFilters([{ habit: item, occurs: true, days: [] }], filters, chosen).length > 0);
  const count = active.length;
  const label = organize
    ? count
      ? t('today:organize.openCount', { count })
      : t('today:organize.open')
    : count
      ? t('organize.filterCount', { count })
      : t('organize.filter');

  const opens = {
    type: 'button',
    variant: 'secondary',
    icon: SlidersHorizontal,
    onClick: () => setOpen(true),
  } as const;

  return {
    active: count > 0,
    lines,
    includes,
    shows: (item) => includes(item) && !hidden.has(item.id),
    organized: (items) =>
      groupItems(
        sortItems(items, sort, (line) => line.habit.title, locale),
        grouping,
        locale,
      ),
    grouping: grouping.value,
    chips:
      count > 0 ? (
        <Stack direction="horizontal" gap={2} wrap align="center">
          {active.map(({ filter, option }) => {
            const names = { filter: filter.label, value: option.label };
            return (
              <Chip
                key={`${filter.id}-${option.value}`}
                size="sm"
                selected
                onSelectedChange={() =>
                  choices.setFilters({
                    ...chosen,
                    [filter.id]: (chosen[filter.id] ?? []).filter(
                      (value) => value !== option.value,
                    ),
                  })
                }
              >
                {t('today:organize.chip', names)}
              </Chip>
            );
          })}
        </Stack>
      ) : null,
    button: (
      <>
        {!phone ? (
          <Button {...opens}>{label}</Button>
        ) : count > 0 ? (
          <Button {...opens} aria-label={label}>
            {String(count)}
          </Button>
        ) : (
          <IconButton {...opens} aria-label={label} />
        )}
        <FilterSheet
          open={open}
          layout="dropdowns"
          title={t(organize ? 'organize.title' : 'organize.filterTitle')}
          applyLabel={t('today:organize.apply')}
          clearLabel={t('today:organize.clear')}
          closeLabel={t('today:organize.close')}
          filters={filters.map(({ id, label: name, allLabel, countLabel, options }) => ({
            id,
            label: name,
            allLabel,
            countLabel,
            options: [...options],
          }))}
          {...(organize
            ? {
                organize: [
                  { id: 'group', label: t('today:organize.groupBy'), options: groupings },
                  { id: 'sort', label: t('today:organize.sortBy'), options: sorts },
                ],
              }
            : {})}
          defaultValue={{
            ...Object.fromEntries(Object.entries(chosen).map(([key, list]) => [key, [...list]])),
            ...(organize ? { group: [grouping.value], sort: [sort.value] } : {}),
          }}
          onClose={() => setOpen(false)}
          onApply={({ group, sort: order, ...next }) => {
            choices.setFilters(next);
            if (organize)
              choices.organize({
                ...(group?.[0] ? { group: group[0] } : {}),
                ...(order?.[0] ? { sort: order[0] } : {}),
              });
            setOpen(false);
          }}
        />
      </>
    ),
  };
}

/** The lines of one kind. */
export const ofKind = (lines: readonly PeriodLine[], kind: 'build' | 'quit') =>
  lines.filter((line) => kindOf(line.habit) === kind);
