import { HabitCard, HabitLogRow } from '@mikairo/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type HabitAside, HabitDetailDialog } from '@/features/today/detail/habit-detail-dialog';
import { TodayHabitActions } from '@/features/today/today-habit-actions';
import { HabitMeasureInfo } from '@/features/today/habit-measure-info';
import { kindOf } from '@/features/today/today-habit-kind';
import { type DayOnScreen, progressOf, STREAK_UNITS } from '@/features/today/today-habit-progress';
import { habitWeek } from '@/features/today/today-habit-week';
import { useHabitDay } from '@/features/today/use-habit-day';
import type { TodayHabit } from '@/features/today/use-today';
import type { components } from '@/shared/api/schema.gen';
import { areaColor } from '@/shared/lib/life-areas';

type DayCell = components['schemas']['DayCell'];

export type { DayOnScreen };

/**
 * One Today habit (flow 08), the same parts for every habit: on a HabitCard, its status in words,
 * its bar, its week and its buttons; on a line of a list, all but the bar and the week. Its title
 * opens its detail.
 */
export function TodayHabitCard({
  item,
  meta,
  week,
  day,
  when,
  headingLevel,
  view = 'cards',
  action,
  notSynced,
  aside,
  onServing,
  onOpenSheet,
}: {
  item: TodayHabit;
  meta: string;
  /** The current week's cells of the habit, from `GET /week`; no dots without them. */
  week?: readonly DayCell[] | undefined;
  /** The day on screen (`Today.date`), whose dot follows Today instead of the week. */
  day: string;
  /** Only today takes logs; on another day the buttons show disabled, with the reason (R1). */
  when: DayOnScreen;
  headingLevel: 3 | 4;
  view?: 'cards' | 'list';
  /** Takes the place of the ways to log the day, such as the stopwatch on its own page. */
  action?: ReactNode;
  notSynced: boolean;
  /** Whether it is put aside for the day, and the way to change it; left out when it cannot be. */
  aside?: HabitAside;
  onServing: (item: TodayHabit) => void;
  onOpenSheet: (item: TodayHabit) => void;
}) {
  const { t, i18n } = useTranslation(['today', 'habitDetail', 'onboarding', 'habitForm']);
  const locale = i18n.language;
  const [detail, setDetail] = useState(false);
  const { habit, period, routine } = item;
  const habitDay = useHabitDay({ item, day, when, onServing, onOpenSheet });
  const { status, statusLabel } = habitDay;
  const streak = item.streak.current;
  const unit = STREAK_UNITS[period.horizon];
  const kind = {
    ...kindOf(habit, t),
    info: {
      label: t('card.measure', { habit: habit.title }),
      content: <HabitMeasureInfo item={item} />,
    },
  };
  const progress = progressOf(item, t, locale);
  const shared = {
    as: 'li' as const,
    title: habit.title,
    onTitleClick: () => setDetail(true),
    titleHint: t('detail.open'),
    color: areaColor[habit.area] ?? 'slate',
    status,
    statusLabel,
    progress: { ...progress, parts: progress.summary.split(' · ') },
    streak: { count: streak, unit, label: t(`card.streak.${unit}`, { count: streak }) },
    ...(action || habitDay.actions.length > 0 || routine
      ? {
          actions: action ?? (
            <TodayHabitActions
              item={item}
              day={day}
              when={when}
              habitDay={habitDay}
              view={view}
              aside={aside}
            />
          ),
        }
      : {}),
    ...(period.at_risk && when === 'today' ? { atRiskLabel: t('card.atRisk') } : {}),
    ...(notSynced ? { pendingSyncLabel: t('card.notSynced') } : {}),
  };
  return (
    <>
      {view === 'list' ? (
        <HabitLogRow {...shared} statusLabel={habitDay.shortStatusLabel} kind={kind} divider />
      ) : (
        <HabitCard
          {...shared}
          headingLevel={headingLevel}
          kind={kind}
          meta={meta}
          controlLabel={t('card.statusOf', { habit: habit.title, status: statusLabel })}
          {...(week ? { week: habitWeek(item, week, day, status, t, locale) } : {})}
        />
      )}
      {detail ? (
        <HabitDetailDialog
          item={item}
          day={day}
          when={when}
          habitDay={habitDay}
          aside={aside}
          onClose={() => setDetail(false)}
        />
      ) : null}
    </>
  );
}
