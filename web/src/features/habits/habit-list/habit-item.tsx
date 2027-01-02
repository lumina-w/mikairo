import { HabitCard, HabitLogRow } from '@mikairo/ui';
import { Target, Telescope } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { habitFacts } from '@/features/habits/habit-list/habit-facts';
import { nameIn, rowStreak } from '@/features/habits/habit-list/habit-groups';
import type { HabitEntry } from '@/features/habits/habit-list/habit-links';
import { kindOf } from '@/features/today/today-habit-kind';
import { areaColor } from '@/shared/lib/life-areas';

/** What the page opens in its summary dialog. */
export interface OpenedSummary {
  kind: 'habit' | 'goal' | 'objective';
  id: string;
  title: string;
}

const FEEDS = {
  goal: { icon: Target, hint: 'card.openGoal' },
  objective: { icon: Telescope, hint: 'card.openObjective' },
} as const;

/**
 * A habit of the list page (flow 07), as a card or as a line: how it is measured, its rule, what it
 * feeds, its streak, its horizon and what to know about it. Its title and its goal open a summary.
 */
export function HabitItem({
  entry,
  view,
  headingLevel = 3,
  onOpen,
}: {
  entry: HabitEntry;
  view: 'cards' | 'list';
  headingLevel?: 3 | 4;
  onOpen: (opened: OpenedSummary) => void;
}) {
  const { t, i18n } = useTranslation([
    'habitList',
    'today',
    'habitForm',
    'habitDetail',
    'onboarding',
  ]);
  const locale = i18n.language;
  const { habit, branch } = entry;
  const { rules, target, horizon, notices } = habitFacts(entry, t, locale);
  const streak = rowStreak(habit);
  const opens = target?.opens;
  const shared = {
    as: 'li' as const,
    title: habit.title,
    onTitleClick: () => onOpen({ kind: 'habit', id: habit.id, title: habit.title }),
    titleHint: t('today:detail.open'),
    color: (branch && areaColor[branch.area.key]) ?? ('slate' as const),
    rules,
    notices,
    ...(branch
      ? { kind: kindOf({ ...habit, area: branch.area.key, category: branch.category.key }, t) }
      : {}),
    ...(horizon ? { horizon } : {}),
    ...(target
      ? {
          feeds: opens
            ? {
                label: target.label,
                icon: FEEDS[opens.kind].icon,
                hint: t(FEEDS[opens.kind].hint),
                onOpen: () => onOpen(opens),
              }
            : { label: target.label, icon: Target },
        }
      : {}),
    ...(streak
      ? {
          streak: {
            ...streak,
            label: t(`today:card.streak.${streak.unit}`, { count: streak.count }),
          },
        }
      : {}),
  };
  if (view === 'list') return <HabitLogRow {...shared} divider />;
  return (
    <HabitCard
      {...shared}
      headingLevel={headingLevel}
      {...(branch
        ? { meta: `${nameIn(branch.area, locale)} · ${nameIn(branch.subcategory, locale)}` }
        : {})}
    />
  );
}
