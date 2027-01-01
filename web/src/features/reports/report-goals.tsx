import { Card, GoalPaceRow, Pagination, Stack, Text } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { quarterParts } from '@/features/reports/report-periods';
import { goalsNewestFirst, type ReportGoal } from '@/features/reports/report-view';
import { formatLocalDate, weekRangeParts } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';

const PAGE_SIZE = 10;

/** The goals of a report (flow 17): plain rows, the newest first, ten a page; a title opens its goal. */
export function ReportGoals({
  goals,
  onOpen,
}: {
  /** The goals of the chosen filters, at least one. */
  goals: readonly ReportGoal[];
  onOpen: (goal: string) => void;
}) {
  const { t, i18n } = useTranslation(['report', 'goals']);
  const locale = i18n.language;
  const [asked, setAsked] = useState(1);
  const pageCount = Math.ceil(goals.length / PAGE_SIZE);
  // A filter may take the last pages away.
  const page = Math.max(1, Math.min(asked, pageCount));

  const periodOf = ({ horizon, period_start: start, period_end: end }: ReportGoal) => {
    if (horizon === 'weekly') return t('breakdown.range', weekRangeParts(start, end, locale));
    if (horizon === 'quarterly') return t('period.quarter', quarterParts(start));
    return capitalizeFirst(
      formatLocalDate(start, locale, { month: 'long', year: 'numeric' }),
      locale,
    );
  };

  return (
    <Stack as="section" gap={3}>
      <Text as="h2" variant="heading3">
        {t('goals.title')}
      </Text>
      <Card>
        <Stack as="ul" gap={1}>
          {goalsNewestFirst(goals)
            .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
            .map((goal, index) => (
              <GoalPaceRow
                key={goal.goal}
                as="li"
                divider={index > 0}
                locale={locale}
                title={goal.title}
                onTitleClick={() => onOpen(goal.goal)}
                titleHint={t('goals.open')}
                horizonLabel={`${t(`goals.horizon.${goal.horizon}`)} · ${periodOf(goal)}`}
                status={goal.status}
                statusLabel={t(`goals.status.${goal.status}`)}
                progress={goal.progress_pct}
                expected={goal.expected_pct}
                labels={{ progress: t('goals.progress'), expected: t('goals.expected') }}
                progressText={(progress, expected) =>
                  t('goals.progressText', { progress, expected })
                }
              />
            ))}
        </Stack>
      </Card>
      <Pagination
        label={t('goals.pages')}
        page={page}
        pageCount={pageCount}
        onPageChange={setAsked}
        pageLabel={(number) => t('goals:history.pages.page', { page: number })}
        status={t('goals:history.pages.status', { page, total: pageCount })}
        previousLabel={t('goals:history.pages.previous')}
        nextLabel={t('goals:history.pages.next')}
        firstPageReason={t('goals:history.pages.first')}
        lastPageReason={t('goals:history.pages.last')}
      />
    </Stack>
  );
}
