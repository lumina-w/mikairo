import { HabitRow, type HabitRowArchivedProps } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { type Branch, nameIn, rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { Habit } from '@/features/habits/use-habits';
import { areaColor } from '@/shared/lib/life-areas';

/** A habit of a list (Habits, a label's page) with its branch, its streak and a link to its page. */
export function HabitLinkRow({
  habit,
  branch,
  divider,
}: {
  habit: Habit;
  branch: Branch | undefined;
  divider: boolean;
}) {
  const { t, i18n } = useTranslation(['categories', 'habitForm']);
  const locale = i18n.language;
  const streak = rowStreak(habit);
  const archivedProps: HabitRowArchivedProps =
    habit.status === 'archived' ? { archived: true, archivedLabel: t('habits.archived') } : {};
  const description = [
    branch ? nameIn(branch.subcategory, locale) : undefined,
    t(`habitForm:create.frequency.${habit.follows_calendar ? 'byEvent' : habit.frequency}`),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <HabitRow
      as="li"
      asChild
      divider={divider}
      color={(branch && areaColor[branch.area.key]) ?? 'slate'}
      kind={habit.kind === 'negative' ? 'quit' : 'build'}
      kindLabel={t(`habits.kind.${habit.kind}`)}
      title={habit.title}
      description={description}
      locale={locale}
      {...(streak ? { streak: { ...streak, label: t('habits.streak') } } : {})}
      {...archivedProps}
    >
      <Link to={`/habits/${habit.id}`} />
    </HabitRow>
  );
}
