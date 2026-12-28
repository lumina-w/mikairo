import {
  Card,
  ListRow,
  PeriodNavigator,
  type PeriodNavigatorCurrentProps,
  Stack,
  WeekTable,
  type WeekTableCell,
  type WeekTableRow,
} from '@mikairo/ui';
import { BarChart3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { CalendarEmpty } from '@/features/calendar/calendar-empty';
import { useWeek } from '@/features/calendar/use-week';
import {
  addDaysLocal,
  formatLocalDate,
  isLocalDate,
  isoWeekday,
  todayIn,
  weekInfo,
  weekRangeParts,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { dayCompletion, weekCompletion, type Week } from '@/shared/lib/week-completion';
import { areaColor } from '@/shared/lib/life-areas';
import { dayStatusLabelKey } from '@/shared/lib/day-status';
import { controlStatus } from '@/shared/lib/status-control';

const toPercent = (share: number | null) => (share == null ? null : Math.round(share * 100));

/**
 * The Week tab of Calendar (artboards 4a to 4c): habits to build, a separator, habits to quit;
 * seven status cells per row with an accessible label, the met/scheduled counter, the per-day
 * percentage and the week total.
 */
export function WeekView({ isoWeek }: { isoWeek: string | undefined }) {
  const { t, i18n } = useTranslation(['week', 'common', 'today']);
  const navigate = useNavigate();
  const me = useMe();
  const start = isoWeek && isLocalDate(isoWeek) ? isoWeek : undefined;
  const week = useWeek(start);
  const locale = i18n.language;
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const current = weekInfo(today, weekStartDay);

  if (week.isPending) return <PageLoader />;
  if (week.isError) throw week.error;
  const data: Week = week.data;
  const go = (date: string) => void navigate(`/calendar/week/${date}`);
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];
  const currentProps: PeriodNavigatorCurrentProps =
    data.week.start === current.start
      ? {}
      : { currentLabel: t('backToCurrent'), onCurrent: () => void navigate('/calendar/week') };

  const rows: WeekTableRow[] = data.habits.map((item) => ({
    id: item.habit.id,
    name: item.habit.title,
    link: <Link to={`/habits/${item.habit.id}`} />,
    kind: item.habit.kind === 'negative' ? 'quit' : 'build',
    color: areaColor[item.habit.area] ?? 'slate',
    met: item.counters.met_days,
    scheduled: item.counters.due_days,
    cells: item.cells.map((cell): WeekTableCell => {
      const label = t('cellAria', {
        habit: item.habit.title,
        day: long[isoWeekday(cell.date) - 1],
        date: formatLocalDate(cell.date, locale, { day: 'numeric' }),
        status: t(`common:${dayStatusLabelKey[cell.status]}`),
      });
      const status = controlStatus[cell.status];
      if (status) return { type: 'status', status, label };
      return cell.status === 'empty'
        ? { type: 'scheduled', label }
        : { type: 'unscheduled', label };
    }),
  }));

  return (
    <Stack gap={4}>
      <PeriodNavigator
        aria-label={t('title')}
        label={t('common:header.week', { number: data.week.number })}
        description={t(
          'common:header.weekRange',
          weekRangeParts(data.week.start, data.week.end, locale),
        )}
        previousLabel={t('previous')}
        nextLabel={t('next')}
        onPrevious={() => go(addDaysLocal(data.week.start, -7))}
        onNext={() => go(addDaysLocal(data.week.start, 7))}
        {...currentProps}
      />
      {data.report_available ? (
        <Card padding="sm">
          <ListRow
            icon={BarChart3}
            title={t('today:reportBanner.title', { number: data.week.number })}
            description={t('today:reportBanner.body')}
            control="chevron"
            onClick={() => void navigate(`/reports/week/${data.week.start}`)}
          />
        </Card>
      ) : null}
      {rows.length === 0 ? (
        <CalendarEmpty period="week" />
      ) : (
        <WeekTable
          caption={t('tableLabel')}
          rows={rows}
          dayPercents={data.days.map((_, index) => toPercent(dayCompletion(data, index)))}
          totalPercent={toPercent(weekCompletion(data))}
          weekOf={data.week.start}
          weekStartDay={isoWeekday(data.week.start) - 1}
          today={today}
          locale={locale}
          labels={{
            counter: (met, scheduled) => t('counter', { met, scheduled }),
            day: t('dayRow'),
            habit: t('habitColumn'),
            noneScheduled: t('noneScheduled'),
            quit: t('quitSection'),
            total: t('total'),
          }}
          legend={{
            minimum: t(`common:${dayStatusLabelKey.minimum}`),
            missed: t(`common:${dayStatusLabelKey.failed}`),
            protected: t(`common:${dayStatusLabelKey.protected}`),
            pending: t(`common:${dayStatusLabelKey.pending}`),
            scheduled: t(`common:${dayStatusLabelKey.empty}`),
          }}
        />
      )}
    </Stack>
  );
}
