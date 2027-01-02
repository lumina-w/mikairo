import type { WeekTableCell, WeekTableRow } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { OpenHabit } from '@/features/calendar/calendar-habit-detail';
import type { PeriodLine } from '@/features/calendar/period-model';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { formatLocalDate, isoWeekday, type LocalDate } from '@/shared/lib/dates';
import { areaColor } from '@/shared/lib/life-areas';
import { dayMark } from '@/shared/lib/status-control';

/**
 * The row of a habit in a week, for the table of the week and for the one of the month: its marks,
 * each one opening the habit on its day, and its counter.
 */
export function useWeekRows({
  today,
  onOpenHabit,
}: {
  today: LocalDate;
  onOpenHabit: (habit: OpenHabit) => void;
}) {
  const { t, i18n } = useTranslation(['week', 'common']);
  const locale = i18n.language;
  const branches = branchesOf(useLifeTree().data ?? []);
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];

  /** `columns` are the days of the table, and `nameDay` the one the name opens, if it opens any. */
  return (
    { habit, days, counter }: PeriodLine,
    columns: readonly (LocalDate | undefined)[],
    nameDay: LocalDate | undefined,
  ): WeekTableRow => {
    const open = (day: LocalDate) => () => onOpenHabit({ id: habit.id, title: habit.title, day });
    const branch = branches.get(habit.subcategory);
    const cellOf = (date: LocalDate | undefined): WeekTableCell | undefined => {
      const day = days.find((item) => item.date === date);
      if (!day) return undefined;
      const mark = dayMark(
        {
          date: day.date,
          status: day.status,
          total_value: day.value ?? 0,
          times_result: day.timesResult,
        },
        today,
        habit.kind,
      );
      const status = t(`common:${mark.labelKey}`);
      const label = t('cellAria', {
        habit: habit.title,
        day: long[isoWeekday(day.date) - 1],
        date: formatLocalDate(day.date, locale, { day: 'numeric' }),
        status,
      });
      if (mark.status)
        return { type: 'status', status: mark.status, label, onClick: open(day.date) };
      return mark.type === 'free'
        ? { type: 'free', label, text: status }
        : { type: mark.type ?? 'unscheduled', label };
    };
    return {
      id: habit.id,
      name: habit.title,
      ...(branch ? { detail: nameIn(branch.subcategory, locale) } : {}),
      ...(nameDay ? { onSelect: open(nameDay) } : {}),
      color: areaColor[habit.area] ?? 'slate',
      met: counter?.met ?? 0,
      scheduled: counter?.scheduled ?? 0,
      cells: columns.map(cellOf),
    };
  };
}
