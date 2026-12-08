import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { isApiError } from '@/shared/api/problem';
import { useMe } from '@/features/account/use-me';
import { useOnline } from '@/shared/hooks/use-online';
import { isLocalDate, type WeekStartDay } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/atoms/button';
import { Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { WeeklyReportContent } from '@/shared/ui/templates/weekly-report-content';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { useWeeklyReport } from '@/features/report/use-report';

/** Weekly report (10a, 10b): summary, coins and focus, one line per habit, planned versus focus. Online only. */
export function ReportPage() {
  const { isoWeek = '' } = useParams();
  const weekStart = isLocalDate(isoWeek) ? isoWeek : '';
  const { t, i18n } = useTranslation(['report', 'common', 'dashboard']);
  const navigate = useNavigate();
  const online = useOnline();
  const report = useWeeklyReport(weekStart, online);
  const me = useMe();
  const locale = i18n.language;

  if (weekStart === '' || (isApiError(report.error) && report.error.status === 404)) {
    return (
      <Page title={t('title', { number: '' }).trim()}>
        <EmptyState
          title={t('notFound')}
          action={<Button onClick={() => void navigate('/week')}>{t('common:nav.week')}</Button>}
        />
      </Page>
    );
  }
  if (report.isError) throw report.error;
  if (!report.data) {
    return online ? (
      <PageSkeleton />
    ) : (
      <Page title={t('title', { number: '' }).trim()}>
        <Banner variant="offline">{t('common:onlineOnly')}</Banner>
      </Page>
    );
  }

  return (
    <Page title={t('title', { number: report.data.week_number })} hideHeading>
      <WeeklyReportContent
        report={report.data}
        locale={locale}
        weekStartDay={(me.data?.week_start_day ?? 0) as WeekStartDay}
        onToday={() => void navigate('/today')}
        onDashboard={() => void navigate('/dashboard')}
      />
    </Page>
  );
}
