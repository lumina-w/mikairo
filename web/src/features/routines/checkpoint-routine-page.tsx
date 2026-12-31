import {
  Banner,
  Button,
  HabitCardSkeleton,
  PageTemplate,
  SkeletonRegion,
  Stack,
} from '@mikairo/ui';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { RoutineBoard } from '@/features/routines/routine-board';
import { useObjective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { VisionTrail } from '@/features/vision/vision-trail';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn, weekRuleOf } from '@/shared/lib/dates';

/**
 * `/vision/objectives/:id/checkpoints/:checkpointId/routine` (flow 23): the typical week of a
 * quarter. Once it became the goal, its routine is in the plan of that goal.
 */
export function CheckpointRoutinePage() {
  const { t } = useTranslation(['routines', 'common']);
  const { id = '', checkpointId = '' } = useParams();
  const me = useMe();
  const online = useOnline();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const objective = useObjective(id, today, online);
  const { checkpointName } = useVisionText();
  const checkpoint = objective.data?.checkpoints.find((item) => item.id === checkpointId);

  if (checkpoint?.goal) return <Navigate to={`/goals/${checkpoint.goal}?tab=plan`} replace />;
  if (!objective.data || !checkpoint || !me.data) {
    const missing = Boolean(objective.data) && !checkpoint;
    return (
      <PageTemplate title={t('title')}>
        {objective.error || missing ? (
          <Banner
            tone="error"
            title={t('failed')}
            dismissLabel={t('close')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void objective.refetch()}
              >
                {t('retry')}
              </Button>
            }
          >
            {objective.error ? describeError(objective.error) : t('missing')}
          </Banner>
        ) : (
          <SkeletonRegion label={t('loading')}>
            <HabitCardSkeleton />
          </SkeletonRegion>
        )}
      </PageTemplate>
    );
  }
  const title = t('page.title', { period: checkpointName(checkpoint) });
  return (
    <PageTemplate
      title={title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: title })}
      description={objective.data.title}
      breadcrumb={
        <VisionTrail
          year={objective.data.year}
          steps={[
            { label: objective.data.title, to: `/vision/objectives/${id}` },
            { label: title, to: `/vision/objectives/${id}/checkpoints/${checkpointId}/routine` },
          ]}
        />
      }
    >
      <Stack gap={5}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('close')} action={null}>
            {t('offlineBody')}
          </Banner>
        ) : null}
        <RoutineBoard
          owner={{ kind: 'checkpoint', id: checkpoint.id }}
          habitIds={checkpoint.habits}
          today={today}
          weekRule={weekRuleOf(me.data)}
          online={online}
        />
      </Stack>
    </PageTemplate>
  );
}
