import {
  Button,
  Card,
  IconButton,
  ListRow,
  PageTemplate,
  Stack,
  WeekTable,
  type WeekTableCell,
  type WeekTableRow,
} from '@mikairo/ui';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { useWeek } from '@/features/week/use-week';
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
import { areaColor } from '@/shared/ui/atoms/category-colors';
import { dayStatusStyle } from '@/shared/ui/atoms/day-status-style';
import { controlStatus } from '@/shared/lib/status-control';

const toPercent = (share: number | null) => (share == null ? null : Math.round(share * 100));

/**
 * Week grid (artboards 4a to 4c): habits to build, a separator, habits to
 * quit; seven status cells per row with an accessible label, the
 * met/scheduled counter, the per-day percentage and the week total.
 */
export function WeekPage() {
  const { isoWeek } = useParams();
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
  const range = t(
    'common:header.weekRange',
    weekRangeParts(data.week.start, data.week.end, locale),
  );
  const go = (date: string) => void navigate(`/week/${date}`);
  const long = t('common:weekdays.long', { returnObjects: true }) as string[];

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
        status: t(`common:${dayStatusStyle[cell.status].labelKey}`),
      });
      const status = controlStatus[cell.status];
      if (status) return { type: 'status', status, label };
      return cell.status === 'empty'
        ? { type: 'scheduled', label }
        : { type: 'unscheduled', label };
    }),
  }));

  return (
    <PageTemplate
      title={t('common:header.week', { number: data.week.number })}
      documentTitle={t('common:pageTitle', { page: t('title') })}
      focusTitle={shouldFocusHeading()}
      description={range}
      actions={
        <Stack direction="horizontal" gap={1} align="center">
          <IconButton
            aria-label={t('previous')}
            icon={ChevronLeft}
            onClick={() => go(addDaysLocal(data.week.start, -7))}
          />
          <IconButton
            aria-label={t('next')}
            icon={ChevronRight}
            onClick={() => go(addDaysLocal(data.week.start, 7))}
          />
          {data.week.start !== current.start ? (
            <Button type="button" variant="ghost" onClick={() => void navigate('/week')}>
              {t('backToCurrent')}
            </Button>
          ) : null}
        </Stack>
      }
    >
      <Stack gap={4}>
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
            minimum: t(`common:${dayStatusStyle.minimum.labelKey}`),
            missed: t(`common:${dayStatusStyle.failed.labelKey}`),
            protected: t(`common:${dayStatusStyle.protected.labelKey}`),
            pending: t(`common:${dayStatusStyle.pending.labelKey}`),
            scheduled: t(`common:${dayStatusStyle.empty.labelKey}`),
          }}
        />
      </Stack>
    </PageTemplate>
  );
}
