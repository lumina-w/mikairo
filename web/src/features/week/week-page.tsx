import { Inline } from '@/shared/ui/atoms/inline';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import {
  addDaysLocal,
  isLocalDate,
  todayIn,
  weekInfo,
  weekRangeParts,
  type WeekStartDay,
} from '@/shared/lib/dates';
import { Button, IconButton } from '@/shared/ui/atoms/button';
import { ActionBanner } from '@/shared/ui/molecules/banner';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { useWeek } from '@/features/week/use-week';
import type { Week } from '@/shared/lib/week-completion';
import { WeekTable } from '@/shared/ui/organisms/week-table';

/**
 * Week grid (artboards 4a to 4c): habits to build, a separator, habits to
 * quit; seven status cells per row with an icon and an accessible label, the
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
  const current = weekInfo(todayIn(me.data?.timezone ?? 'UTC'), weekStartDay);

  if (week.isPending) return <PageSkeleton />;
  if (week.isError) throw week.error;
  const data: Week = week.data;
  const range = t(
    'common:header.weekRange',
    weekRangeParts(data.week.start, data.week.end, locale),
  );
  const go = (date: string) => void navigate(`/week/${date}`);

  return (
    <Page
      title={t('title')}
      heading={t('common:header.week', { number: data.week.number })}
      description={range}
      actions={
        <Inline variant="compact">
          <IconButton label={t('previous')} onClick={() => go(addDaysLocal(data.week.start, -7))}>
            <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          <IconButton label={t('next')} onClick={() => go(addDaysLocal(data.week.start, 7))}>
            <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
          {data.week.start !== current.start ? (
            <Button variant="ghost" size={40} onClick={() => void navigate('/week')}>
              {t('backToCurrent')}
            </Button>
          ) : null}
        </Inline>
      }
    >
      {data.report_available ? (
        <ActionBanner
          icon={BarChart3}
          title={t('today:reportBanner.title', { number: data.week.number })}
          description={t('today:reportBanner.body')}
          onClick={() => void navigate(`/reports/week/${data.week.start}`)}
        />
      ) : null}
      <WeekTable data={data} locale={locale} />
    </Page>
  );
}
