import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { nameIn, rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import type {
  ChosenValues,
  OrganizeFilter,
  OrganizeGrouping,
  OrganizeLevel,
  OrganizeSort,
} from '@/features/today/organize/organize';
import { useAreaFilter } from '@/features/today/organize/use-area-filter';
import type { components } from '@/shared/api/schema.gen';

type Label = components['schemas']['Label'];

const LINK_TYPES = ['calendar', 'free'] as const;
/** From the most to the least often; a habit due on the events of its series has no frequency. */
const FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly', 'quarterly', 'byEvent'] as const;
const DAYS_OF = { days: 1, weeks: 7, months: 30 } as const;

/** The value of the habits without a goal, an objective or a label. */
export const NONE = 'none';

/** The filters an address of `/habits` can carry, with the parameter of each one. */
const ADDRESS_FILTERS = {
  area: 'area',
  category: 'category',
  subcategory: 'subcategory',
  label: 'label',
  type: 'link_type',
} as const;

/** The filters other pages open `/habits` with, such as `?area=health&category=water`. */
export const filtersFromAddress = (params: URLSearchParams): ChosenValues =>
  Object.fromEntries(
    Object.entries(ADDRESS_FILTERS).flatMap(([id, name]) => {
      const values = params.getAll(name).filter(Boolean);
      return values.length > 0 ? [[id, values]] : [];
    }),
  );

/** The page with only the habits of an area, or of a category, in the section of the habit. */
function placePath({ habit }: HabitEntry, area: string, category?: string) {
  const params = new URLSearchParams({ kind: habit.kind, area });
  if (category) params.set('category', category);
  return `/habits?${params.toString()}`;
}

const streakDays = ({ habit }: HabitEntry) => {
  const streak = rowStreak(habit);
  return streak ? streak.count * DAYS_OF[streak.unit] : 0;
};

/** The options the entries give, once each and by name. */
function optionsOf(
  entries: readonly HabitEntry[],
  optionOf: (entry: HabitEntry) => { value: string; label: string } | null | undefined,
  locale: string,
) {
  const options = new Map(
    entries.flatMap((entry) => {
      const option = optionOf(entry);
      return option ? [[option.value, option] as const] : [];
    }),
  );
  return [...options.values()].sort((a, b) => a.label.localeCompare(b.label, locale));
}

/**
 * How the habits of the list page can be filtered, grouped and sorted (flow 07). The goals, the
 * objectives, the categories and the subcategories offered are the ones `entries` have.
 */
export function useHabitOrganize(
  entries: readonly HabitEntry[],
  labels: readonly Label[],
): {
  filters: OrganizeFilter<HabitEntry>[];
  groupings: OrganizeGrouping<HabitEntry>[];
  sorts: OrganizeSort<HabitEntry>[];
} {
  const { t, i18n } = useTranslation(['habitList', 'habitForm']);
  const locale = i18n.language;
  const labelNames = new Map(labels.map((label) => [label.id, label.name]));

  const filter = (
    id: 'goal' | 'objective' | 'category' | 'subcategory' | 'type' | 'frequency' | 'label',
    options: OrganizeFilter<HabitEntry>['options'],
    valueOf: (entry: HabitEntry) => string,
  ): OrganizeFilter<HabitEntry> => ({
    id,
    label: t(`filters.${id}.label`),
    allLabel: t(`filters.${id}.all`),
    countLabel: (count) => t(`filters.${id}.count`, { count }),
    options,
    valueOf,
  });

  const area = useAreaFilter<HabitEntry>(({ branch }) => branch?.area.key ?? '');
  // A habit of a sub-goal counts for its parent goal, the one with a page.
  const goal = filter(
    'goal',
    [
      { value: NONE, label: t('none.goal') },
      ...optionsOf(
        entries,
        (entry) => entry.goal && { value: entry.goal.parent.id, label: entry.goal.parent.title },
        locale,
      ),
    ],
    (entry) => (entry.goal === null ? NONE : (entry.goal?.parent.id ?? '')),
  );
  const objective = filter(
    'objective',
    [
      { value: NONE, label: t('none.objective') },
      ...optionsOf(
        entries,
        (entry) => entry.objective && { value: entry.objective.id, label: entry.objective.title },
        locale,
      ),
    ],
    (entry) => (entry.objective === null ? NONE : (entry.objective?.id ?? '')),
  );
  const category = filter(
    'category',
    optionsOf(
      entries,
      ({ branch }) =>
        branch && { value: branch.category.key, label: nameIn(branch.category, locale) },
      locale,
    ),
    ({ branch }) => branch?.category.key ?? '',
  );
  const subcategory = filter(
    'subcategory',
    optionsOf(
      entries,
      ({ branch }) =>
        branch && { value: branch.subcategory.id, label: nameIn(branch.subcategory, locale) },
      locale,
    ),
    ({ habit }) => habit.subcategory,
  );
  const type = filter(
    'type',
    LINK_TYPES.map((value) => ({ value, label: t(`filters.type.${value}`) })),
    ({ habit }) => habit.link_type,
  );
  const frequency = filter(
    'frequency',
    FREQUENCIES.map((value) => ({ value, label: t(`habitForm:create.frequency.${value}`) })),
    ({ habit }) => (habit.follows_calendar ? 'byEvent' : habit.frequency),
  );
  const label = filter(
    'label',
    [
      { value: NONE, label: t('none.label') },
      ...labels.map(({ id, name }) => ({ value: id, label: name })),
    ],
    ({ habit }) => (habit.label && labelNames.has(habit.label) ? habit.label : NONE),
  );

  /** One group per option by name, the habits with none last. */
  const byName =
    ({ options, valueOf }: OrganizeFilter<HabitEntry>) =>
    (entry: HabitEntry) => {
      const option = options.find(({ value }) => value === valueOf(entry));
      const level: OrganizeLevel | undefined = option && {
        key: option.value,
        label: option.label,
      };
      return level && { levels: [level] as const, order: level.key === NONE ? 1 : 0 };
    };

  return {
    filters: [goal, objective, area, category, subcategory, type, frequency, label],
    groupings: [
      {
        value: 'area',
        label: t('group.area'),
        groupOf: (entry) => {
          const { branch } = entry;
          return (
            branch && {
              levels: [
                {
                  key: branch.area.key,
                  label: nameIn(branch.area, locale),
                  link: <Link to={placePath(entry, branch.area.key)} />,
                },
                {
                  key: branch.category.key,
                  label: nameIn(branch.category, locale),
                  link: <Link to={placePath(entry, branch.area.key, branch.category.key)} />,
                },
              ],
            }
          );
        },
      },
      { value: 'goal', label: goal.label, groupOf: byName(goal) },
      { value: 'objective', label: objective.label, groupOf: byName(objective) },
      { value: 'label', label: label.label, groupOf: byName(label) },
      {
        value: 'frequency',
        label: frequency.label,
        // In the order of its options, never by name.
        groupOf: (entry) => {
          const order = frequency.options.findIndex(
            ({ value }) => value === frequency.valueOf(entry),
          );
          const option = frequency.options[order];
          return option && { levels: [{ key: option.value, label: option.label }], order };
        },
      },
      { value: 'none', label: t('group.none') },
    ],
    sorts: [
      { value: 'name', label: t('sort.name') },
      {
        value: 'streak',
        label: t('sort.streak'),
        compare: (a, b) => streakDays(b) - streakDays(a),
      },
      {
        value: 'horizon',
        label: t('sort.horizon'),
        // The one that ends first goes first; a habit with no horizon goes last.
        compare: ({ habit: a }, { habit: b }) =>
          (a.current_horizon?.end_date ?? '9999').localeCompare(
            b.current_horizon?.end_date ?? '9999',
          ),
      },
      {
        value: 'newest',
        label: t('sort.newest'),
        compare: ({ habit: a }, { habit: b }) =>
          Date.parse(b.created_at) - Date.parse(a.created_at),
      },
    ],
  };
}
