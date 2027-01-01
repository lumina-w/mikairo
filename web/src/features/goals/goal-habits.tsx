import { HabitRow, ListSection, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { useLifeTree } from '@/features/categories/use-life-tree';
import type { GoalLinks } from '@/features/goals/use-goal-links';
import type { Goal } from '@/features/goals/use-goals';
import { branchesOf, nameIn, rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { Habit } from '@/features/habits/use-habits';
import { areaColor } from '@/shared/lib/life-areas';

/** The habits of a goal and of its parts; closing unlinks the free ones, so then the ones it had. */
const habitsOf = (goal: Goal): Set<string> =>
  new Set(
    [goal, ...goal.subgoals].flatMap((owner) =>
      goal.status === 'active' ? owner.habits : [...owner.habits, ...owner.period_habits],
    ),
  );

/** The Habits tab: the rows of the Habits page, each opening the summary of its habit. */
export function GoalHabits({
  goal,
  habits,
  links,
}: {
  goal: Goal;
  /** The habits on the device; undefined while they are read. */
  habits: readonly Habit[] | undefined;
  links: GoalLinks;
}) {
  const { t, i18n } = useTranslation(['goals', 'categories', 'habitForm']);
  const locale = i18n.language;
  const tree = useLifeTree();
  if (!habits) return null;
  const linked = habitsOf(goal);
  const rows = habits.filter((habit) => linked.has(habit.id));
  if (rows.length === 0) return <Text tone="muted">{t('detail.habitsEmpty')}</Text>;
  const branches = branchesOf(tree.data ?? []);
  return (
    <ListSection title={t('detail.habitsTitle')}>
      {rows.map((habit) => {
        const branch = branches.get(habit.subcategory);
        const streak = rowStreak(habit);
        const archived =
          habit.status === 'archived'
            ? { archived: true as const, archivedLabel: t('categories:habits.archived') }
            : {};
        return (
          <HabitRow
            key={habit.id}
            as="li"
            asChild
            divider
            color={(branch && areaColor[branch.area.key]) ?? 'slate'}
            kind={habit.kind === 'negative' ? 'quit' : 'build'}
            kindLabel={t(`categories:habits.kind.${habit.kind}`)}
            title={habit.title}
            description={[
              branch ? nameIn(branch.subcategory, locale) : undefined,
              t(`habitForm:create.frequency.${habit.frequency}`),
            ]
              .filter(Boolean)
              .join(' · ')}
            locale={locale}
            {...(streak ? { streak: { ...streak, label: t('categories:habits.streak') } } : {})}
            {...archived}
          >
            {links.habitLink(habit.id)}
          </HabitRow>
        );
      })}
    </ListSection>
  );
}
