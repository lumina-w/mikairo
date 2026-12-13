import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { todayIn, weekInfo, weekRangeParts, type WeekStartDay } from '@/shared/lib/dates';

/** Week label "Semana N" and range (R12), computed in the account timezone with the account week start. */
export function useWeekLabel() {
  const { t, i18n } = useTranslation('common');
  const me = useMe();
  if (!me.data) return null;
  const week = weekInfo(todayIn(me.data.timezone), me.data.week_start_day as WeekStartDay);
  return {
    title: t('header.week', { number: week.number }),
    range: t('header.weekRange', weekRangeParts(week.start, week.end, i18n.language)),
  };
}
