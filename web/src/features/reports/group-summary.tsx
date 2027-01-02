import { GroupResultCard, Stack, Text } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { resultKey } from '@/features/reports/report-organize';
import type { components } from '@/shared/api/schema.gen';

type ReportGroup = components['schemas']['ReportGroup'];

/** The figures of a group of habits by the R29 rule: a report, its filter or a label. */
export function GroupSummary({
  group,
  title,
  inProgress,
  coins = group.coins,
  freezesUsed = group.freezes_used,
}: {
  group: Pick<
    ReportGroup,
    | 'compliance_pct'
    | 'met'
    | 'due'
    | 'required'
    | 'average_pct'
    | 'habits_approved'
    | 'habits'
    | 'coins'
    | 'freezes_used'
    | 'best_streak'
  > & { result: NonNullable<ReportGroup['result']> };
  title: string;
  /** Whether the period still runs, so a group under the minimum has not failed yet. */
  inProgress: boolean;
  coins?: number;
  freezesUsed?: number;
}) {
  const { t, i18n } = useTranslation('report');
  const shown = resultKey(group.result, inProgress);
  const infoOf = (figure: 'average' | 'compliance') => ({
    label: t(`summary.guide.${figure}.title`),
    content: <Text variant="bodySm">{t(`summary.guide.${figure}.text`)}</Text>,
  });
  return (
    <GroupResultCard
      headingLevel={2}
      locale={i18n.language}
      title={title}
      description={t('summary.description')}
      result={group.result}
      period={inProgress ? 'open' : 'closed'}
      minimumPct={90}
      resultInfo={{
        label: t('summary.guide.result.title'),
        content: (
          <Stack gap={2}>
            {(['approved', 'approved_target', inProgress ? 'pending' : 'failed'] as const).map(
              (result) => (
                <Text key={result} variant="bodySm">
                  {t(`summary.guide.result.${result}`)}
                </Text>
              ),
            )}
          </Stack>
        ),
      }}
      resultLabel={t(`result.${shown}`)}
      complianceInfo={infoOf('compliance')}
      complianceLabel={t('summary.compliance')}
      compliancePct={group.compliance_pct ?? 0}
      complianceDetail={t('summary.complianceDetail', {
        met: group.met,
        due: group.due,
        required: group.required,
      })}
      averageInfo={infoOf('average')}
      averageLabel={t('summary.average')}
      averagePct={group.average_pct ?? 0}
      averageDetail={t('summary.averageDetail')}
      habitsLabel={t('summary.habits')}
      habitsApproved={group.habits_approved}
      habitsDetail={t('summary.habitsDetail', { count: group.habits })}
      coinsLabel={t('summary.coins')}
      coins={coins}
      freezesLabel={t('summary.freezes')}
      freezesUsed={freezesUsed}
      bestStreakLabel={t('summary.bestStreak')}
      bestStreak={group.best_streak}
    />
  );
}
