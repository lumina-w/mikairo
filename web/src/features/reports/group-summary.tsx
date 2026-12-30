import { GroupResultCard } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import type { components } from '@/shared/api/schema.gen';

type ReportGroup = components['schemas']['ReportGroup'];

/** The figures of a group of habits by the R29 rule: a report, its filter or a label. */
export function GroupSummary({
  group,
  title,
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
  coins?: number;
  freezesUsed?: number;
}) {
  const { t, i18n } = useTranslation('report');
  return (
    <GroupResultCard
      headingLevel={2}
      locale={i18n.language}
      title={title}
      description={t('summary.description')}
      result={group.result}
      resultLabel={t(`result.${group.result}`)}
      complianceLabel={t('summary.compliance')}
      compliancePct={group.compliance_pct ?? 0}
      complianceDetail={t('summary.complianceDetail', {
        met: group.met,
        due: group.due,
        required: group.required,
      })}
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
