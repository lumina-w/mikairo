import {
  Banner,
  Button,
  EmptyState,
  GoalPaceRow,
  HabitCardSkeleton,
  Link,
  SkeletonRegion,
  Stack,
  Text,
} from '@mikairo/ui';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import { useArchivedGoals } from '@/features/goals/use-goals';
import { describeError } from '@/shared/api/describe-error';
import { formatLocalDate } from '@/shared/lib/dates';

const fullDate = { day: 'numeric', month: 'short', year: 'numeric' } as const;

/** The Archived tab of Goals: every archived goal, with its period, its page and Restore. */
export function ArchivedGoals({ online }: { online: boolean }) {
  const { t, i18n } = useTranslation('goals');
  const goals = useArchivedGoals(online);
  const [failure, setFailure] = useState<string | null>(null);
  const date = (value: string) => formatLocalDate(value, i18n.language, fullDate);

  if (!online)
    return (
      <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
        {t('offline')}
      </Banner>
    );
  if (goals.isError)
    return (
      <Banner
        tone="error"
        title={t('failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void goals.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(goals.error)}
      </Banner>
    );
  if (goals.isPending)
    return (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );
  if (goals.data.length === 0)
    return (
      <EmptyState illustration="empty-dashboard" title={t('archived.emptyTitle')} action={null}>
        {t('archived.emptyBody')}
      </EmptyState>
    );
  return (
    <Stack gap={6}>
      {failure ? (
        <Banner
          tone="error"
          title={t('archived.restoreFailed')}
          dismissLabel={t('dismiss')}
          onDismiss={() => setFailure(null)}
          action={null}
        >
          {failure}
        </Banner>
      ) : null}
      {goals.data.map((goal) => (
        <Stack key={goal.id} gap={3}>
          <Text tone="muted">
            {t('period.range', { start: date(goal.period_start), end: date(goal.period_end) })}
          </Text>
          <GoalPaceRow
            title={goal.title}
            horizonLabel={t(`horizonGoal.${goal.horizon}`)}
            progress={goal.progress_pct}
            expected={goal.expected_pct}
            status={goal.status}
            statusLabel={t(`status.${goal.status}`)}
            labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
            progressText={(progress, expected) => t('pace.text', { progress, expected })}
            locale={i18n.language}
          />
          <Stack direction="horizontal" gap={2} wrap align="center">
            <Link
              asChild
              variant="standalone"
              aria-label={t('actions.openNamed', { goal: goal.title })}
            >
              <RouterLink to={`/goals/${goal.id}`}>{t('actions.open')}</RouterLink>
            </Link>
            <RestoreGoalButton goal={goal} online={online} onError={setFailure} />
          </Stack>
        </Stack>
      ))}
    </Stack>
  );
}
