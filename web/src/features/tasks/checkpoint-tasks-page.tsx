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
import { CheckpointCard } from '@/features/tasks/checkpoint-card';
import { TaskActions } from '@/features/tasks/task-actions';
import { TaskBoard } from '@/features/tasks/task-board';
import { useTaskList } from '@/features/tasks/use-tasks';
import { useObjective } from '@/features/vision/use-vision';
import { useVisionText } from '@/features/vision/vision-format';
import { periodOf } from '@/features/vision/vision-periods';
import { VisionTrail } from '@/features/vision/vision-trail';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

/**
 * `/vision/objectives/:id/checkpoints/:checkpointId` (flow 22): the tasks of a checkpoint,
 * under a card that says what they are for. What adds to the list is in the title line.
 * Once it became the goal of the quarter its tasks are in the plan of that goal.
 */
export function CheckpointTasksPage() {
  // The dialogs use the others: loaded late, they would blank the page as one opens.
  const { t } = useTranslation(['tasks', 'common', 'goals', 'habitForm', 'today', 'vision']);
  const { id = '', checkpointId = '' } = useParams();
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

  const period = periodOf(checkpoint);
  const title = period ? t(`page.${period.span}.${period.number}` as 'page.quarter.1') : t('title');
  const owner = { kind: 'checkpoint' as const, id: checkpoint.id };
  const targets = objective.data.checkpoints
    .filter(
      (item) => item.id !== checkpoint.id && item.state === 'open' && item.period_end >= today,
    )
    .map((item) => ({ id: item.id, name: checkpointName(item) }));
  return (
    <PageTemplate
      title={title}
      sectionMenuLabel={t('common:actions.goToSection')}
      documentTitle={t('common:pageTitle', { page: title })}
      wrapActions
      actions={
        <TaskActions
          owner={owner}
          list={list.data}
          today={today}
          timeZone={timeZone}
          online={online}
        />
      }
      breadcrumb={
        <VisionTrail
          year={objective.data.year}
          steps={[
            { label: objective.data.title, to: `/vision/objectives/${id}` },
            { label: title, to: `/vision/objectives/${id}/checkpoints/${checkpointId}` },
          ]}
        />
      }
    >
      <Stack gap={5}>
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offlineBody')}
          </Banner>
        ) : null}
        <CheckpointCard
          objective={objective.data}
          checkpoint={checkpoint}
          tasks={list.data.tasks}
          open={list.data.editable}
          today={today}
        />
        <TaskBoard
          owner={owner}
          list={list.data}
          subject={{
            area: objective.data.area,
            objective: objective.data.id,
            owner_title: objective.data.title,
          }}
          targets={targets}
          opensOn={
            !list.data.editable && checkpoint.state === 'locked' ? checkpoint.opens_on : undefined
          }
          today={today}
          timeZone={timeZone}
          online={online}
        />
      </Stack>
    </PageTemplate>
  );
}
