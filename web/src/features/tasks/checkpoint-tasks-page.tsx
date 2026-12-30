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
import { Navigate, useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { TaskBoard } from '@/features/tasks/task-board';
import { useTaskList } from '@/features/tasks/use-tasks';
import { useObjective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * `/vision/objectives/:id/checkpoints/:checkpointId` (flow 22): the tasks of a checkpoint.
 * Once it became the goal of the quarter its tasks are in the plan of that goal.
 */
export function CheckpointTasksPage() {
  const { t } = useTranslation(['tasks', 'common']);
  const { id = '', checkpointId = '' } = useParams();
  const navigate = useNavigate();
  const me = useMe();
  const online = useOnline();
  const timeZone = me.data?.timezone ?? 'UTC';
  const today = todayIn(timeZone);
  const objective = useObjective(id, today, online);
  const list = useTaskList({ kind: 'checkpoint', id: checkpointId }, today, online);
  const { checkpointName } = useVisionText();
  const checkpoint = objective.data?.checkpoints.find((item) => item.id === checkpointId);
  const error = objective.error ?? list.error;

  if (checkpoint?.goal) return <Navigate to={`/goals/${checkpoint.goal}?tab=plan`} replace />;
  if (!objective.data || !checkpoint || !list.data || !me.data) {
    const missing = Boolean(objective.data) && !checkpoint;
    return (
      <PageTemplate title={t('title')}>
        {error || missing ? (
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
                onClick={() => void Promise.all([objective.refetch(), list.refetch()])}
              >
                {t('retry')}
              </Button>
            }
          >
            {error ? describeError(error) : t('missing')}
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
  const targets = objective.data.checkpoints
    .filter(
      (item) =>
        item.id !== checkpoint.id &&
        (item.state === 'open' || item.state === 'locked') &&
        item.period_end >= today,
    )
    .map((item) => ({ id: item.id, name: checkpointName(item) }));
  return (
    <PageTemplate
      title={title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: title })}
      description={objective.data.title}
      wrapActions
      actions={
        <Button
          type="button"
          variant="ghost"
          onClick={() => void navigate(`/vision/objectives/${id}`)}
        >
          {t('page.back')}
        </Button>
      }
    >
      <Stack gap={5}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offlineBody')}
          </Banner>
        ) : null}
        <TaskBoard
          owner={{ kind: 'checkpoint', id: checkpoint.id }}
          list={list.data}
          targets={targets}
          today={today}
          timeZone={timeZone}
          online={online}
        />
      </Stack>
    </PageTemplate>
  );
}
