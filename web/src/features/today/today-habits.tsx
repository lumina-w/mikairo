import { SegmentedControl, Stack } from '@mikairo/ui';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { type Branch, nameIn } from '@/features/habits/habit-list/habit-groups';
import { countsAsMet } from '@/features/today/day-progress';
import { type ItemLevel, nestGroups } from '@/features/today/organize/nested-groups';
import type { OrganizeFilter } from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';
import { useOrganize } from '@/features/today/organize/use-organize';
import { progressOf } from '@/features/today/today-habit-progress';
import { TodayGroupedSection } from '@/features/today/today-section';
import { useFocusAfterMove } from '@/features/today/use-focus-after-move';
import type { TodayHabit } from '@/features/today/use-today';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';

/** How a section draws its habits: every part of each one, or a line per habit. */
export type HabitsView = 'cards' | 'list';

/** The columns of the list fit from 1280 px, beside the navigation. */
const LIST_QUERY = '(min-width: 80rem)';

const LINK_TYPES = ['calendar', 'free'] as const;
const STATUSES = ['pending', 'met'] as const;
const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly'] as const;

/** The key of the group of the habits put aside for the day. */
const ASIDE_GROUP = 'aside';

/** `timed` holds the habits of the Stopwatch page, all of them free. */
type HabitsSection = 'build' | 'quit' | 'timed';

/** The list of habits of an area, or of one of its categories, of the same kind as the section. */
const habitsPath = (id: HabitsSection, area: string, category?: string) =>
  `/habits?${new URLSearchParams({
    ...(id === 'timed'
      ? { link_type: 'free' }
      : { kind: id === 'build' ? 'positive' : 'negative' }),
    area,
    ...(category ? { category } : {}),
  })}`;

/**
 * The habits to build or to quit of the day, filtered, grouped and sorted on their own: by area and
 * category, in alphabetical order, until the person chooses otherwise. The groups open and close,
 * and each section shows cards or a list, remembered on this device.
 */
export function TodayHabits({
  id,
  title,
  habits,
  branches,
  day,
  closed,
  isAside,
  habit,
}: {
  id: HabitsSection;
  title: string;
  habits: readonly TodayHabit[];
  branches: ReadonlyMap<string, Branch>;
  /** The day on screen, and whether it is over. */
  day: LocalDate;
  closed: boolean;
  /** Whether a habit goes to "Completed today", the closed group at the end (flow 08). */
  isAside?: (item: TodayHabit) => boolean;
  /** A habit, as a card or as a line; under the name of a group its heading goes one level down. */
  habit: (item: TodayHabit, view: HabitsView, headingLevel: ItemLevel) => ReactElement;
}) {
  const { t, i18n } = useTranslation(['today', 'habitForm']);
  const locale = i18n.language;
  const statusOf = (item: TodayHabit) => (countsAsMet(item, closed) ? 'met' : 'pending');
  const count = (items: readonly TodayHabit[]) => ({
    done: items.filter((item) => countsAsMet(item, closed)).length,
    total: items.length,
  });

  const type: OrganizeFilter<TodayHabit> = {
    id: 'type',
    label: t('filters.type'),
    allLabel: t('organize.all'),
    countLabel: (count) => t('filters.types', { count }),
    options: LINK_TYPES.map((value) => ({ value, label: t(`filters.${value}`) })),
    valueOf: (item) => item.habit.link_type,
  };
  const area = useAreaFilter<TodayHabit>((item) => item.habit.area);
  const status: OrganizeFilter<TodayHabit> = {
    id: 'status',
    label: t('filters.status'),
    allLabel: t('organize.all'),
    countLabel: (count) => t('filters.statuses', { count }),
    options: STATUSES.map((value) => ({ value, label: t(`filters.${value}`) })),
    valueOf: statusOf,
  };
  const frequency: OrganizeFilter<TodayHabit> = {
    id: 'frequency',
    label: t('filters.frequency'),
    allLabel: t('organize.all'),
    countLabel: (count) => t('filters.frequencies', { count }),
    options: FREQUENCIES.map((value) => ({
      value,
      label: t(`habitForm:create.frequency.${value}`),
    })),
    valueOf: (item: TodayHabit) => item.habit.frequency,
  };
  /** One group per option, in the order of the options. */
  const byOption =
    ({ options, valueOf }: Pick<OrganizeFilter<TodayHabit>, 'options' | 'valueOf'>) =>
    (item: TodayHabit) => {
      const order = options.findIndex(({ value }) => value === valueOf(item));
      const option = options[order];
      return option && { levels: [{ key: option.value, label: option.label }] as const, order };
    };
  /** How far the bar of the card is, from 0 to 1. */
  const shareOf = (item: TodayHabit) => {
    const { value, max } = progressOf(item, t, locale);
    return Math.min(value / max, 1);
  };

  const desktop = useMediaQuery(LIST_QUERY);
  const {
    groups,
    grouping,
    view: chosen,
    setView,
    section,
    sheet,
  } = useOrganize({
    id,
    title,
    items: habits,
    nameOf: (item) => item.habit.title,
    emptyText: t('filters.empty'),
    filters: id === 'timed' ? [area, status, frequency] : [type, area, status],
    groupings: [
      {
        value: 'area',
        label: t('filters.areaCategory'),
        // A habit out of the tree, or while it loads, goes last with no heading.
        groupOf: (item) => {
          const branch = branches.get(item.habit.subcategory);
          return (
            branch && {
              levels: [
                {
                  key: branch.area.key,
                  label: nameIn(branch.area, locale),
                  // The Stopwatch page keeps its groups with no dot.
                  color: id === 'timed' ? undefined : areaColor[branch.area.key],
                  link: <Link to={habitsPath(id, branch.area.key)} />,
                },
                {
                  key: branch.category.key,
                  label: nameIn(branch.category, locale),
                  link: <Link to={habitsPath(id, branch.area.key, branch.category.key)} />,
                },
              ],
            }
          );
        },
      },
      ...(id === 'timed' ? [] : [{ value: 'type', label: type.label, groupOf: byOption(type) }]),
      { value: 'status', label: status.label, groupOf: byOption(status) },
      { value: 'frequency', label: frequency.label, groupOf: byOption(frequency) },
      { value: 'none', label: t('organize.none') },
    ],
    sorts: [
      { value: 'name', label: t('organize.name') },
      {
        value: 'progress',
        label: t('filters.progress'),
        compare: (a, b) => shareOf(b) - shareOf(a),
      },
      {
        value: 'streak',
        label: t('filters.streak'),
        compare: (a, b) => b.streak.current - a.streak.current,
      },
    ],
  });
  const aside = isAside ? groups.flatMap(({ items }) => items.filter(isAside)) : [];
  useFocusAfterMove(
    id,
    ASIDE_GROUP,
    aside.map((item) => item.habit.id),
  );
  if (habits.length === 0) return null;

  // The list lines up in columns; narrower screens keep the cards (owner, 30-12-2026).
  const view: HabitsView = desktop && chosen === 'list' ? 'list' : 'cards';

  const inPlace = isAside
    ? groups
        .map((group) => ({ ...group, items: group.items.filter((item) => !isAside(item)) }))
        .filter((group) => group.items.length > 0)
    : groups;

  return (
    <>
      <TodayGroupedSection
        id={id}
        day={day}
        title={title}
        progress={t('sections.progress', count(habits))}
        {...section}
        action={
          <>
            {desktop ? (
              <Stack>
                <SegmentedControl
                  size="sm"
                  aria-label={t('view.label', { section: title })}
                  value={view}
                  onValueChange={setView}
                  options={[
                    { value: 'cards', label: t('view.cards') },
                    { value: 'list', label: t('view.list') },
                  ]}
                />
              </Stack>
            ) : null}
            {section.action}
          </>
        }
        {...(view === 'list' ? { columns: 1 as const, gap: 1 as const } : {})}
        groups={[
          ...nestGroups(inPlace, {
            grouping,
            count,
            render: (item, headingLevel) => habit(item, view, headingLevel),
          }),
          ...(aside.length > 0
            ? [
                {
                  key: ASIDE_GROUP,
                  label: t('aside.group'),
                  daily: true,
                  ...count(aside),
                  progress: String(aside.length),
                  subgroups: [{ key: 'all', items: aside.map((item) => habit(item, view, 4)) }],
                },
              ]
            : []),
        ]}
      />
      {sheet}
    </>
  );
}
