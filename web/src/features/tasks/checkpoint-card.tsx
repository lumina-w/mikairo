import { Card, CategoryDot, Link, ProgressBar, Stack, Text } from '@mikairo/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Task } from '@/features/tasks/task-ticks';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/**
 * What the tasks of a checkpoint are for (flow 22): the area and the objective, whose link opens
 * its summary, the days of the checkpoint, what it expects at its end and how many tasks are done.
 */
export function CheckpointCard({
  objective,
  checkpoint,
  tasks,
}: {
  objective: Objective;
  checkpoint: Checkpoint;
  tasks: readonly Pick<Task, 'done_at'>[];
}) {
  const { t, i18n } = useTranslation(['tasks', 'vision']);
  const { areaOf } = useVisionAreas();
  const { amount, checkpointName } = useVisionText();
  const [opened, setOpened] = useState<OpenedObjective>();
  const area = areaOf(objective.area);
  const day = (date: LocalDate, year?: 'numeric') =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long', year });
  const { expected_text: text, expected_value: value } = checkpoint;
  const expected = text
    ? { label: t('vision:checkpoint.expectedText'), what: text }
    : value === null
      ? undefined
      : { label: t('vision:checkpoint.expectedValue'), what: amount(objective, value) };
  const total = tasks.length;
  const done = tasks.filter((task) => task.done_at).length;
  const progress = t('card.done', { done, total });
  return (
    <Card as="section" aria-labelledby="checkpoint-objective">
      <Stack gap={5} columns={2}>
        <Stack gap={2}>
          <Stack direction="horizontal" gap={2} align="center">
            <CategoryDot color={area.color} />
            <Text as="span" variant="label" tone="muted">
              {area.name}
            </Text>
          </Stack>
          <Text as="h2" id="checkpoint-objective" variant="heading3">
            <Link asChild>
              <ObjectiveLink objective={objective} onOpen={setOpened}>
                {objective.title}
              </ObjectiveLink>
            </Link>
          </Text>
          <Text variant="bodySm" tone="muted">
            {t('card.period', {
              period: checkpointName(checkpoint),
              start: day(checkpoint.period_start),
              end: day(checkpoint.period_end, 'numeric'),
            })}
          </Text>
        </Stack>
        <Stack gap={4}>
          {expected ? (
            <Stack gap={1}>
              <Text variant="label" tone="muted">
                {expected.label}
              </Text>
              <Text variant="title">{expected.what}</Text>
            </Stack>
          ) : null}
          {total > 0 ? (
            <Stack gap={2}>
              <Text variant="label">{progress}</Text>
              <ProgressBar
                label={t('card.progress')}
                value={done}
                max={total}
                valueText={progress}
                tone={done === total ? 'success' : 'action'}
              />
            </Stack>
          ) : null}
        </Stack>
      </Stack>
      {opened ? (
        <ObjectiveSummaryDialog
          objectiveId={opened.id}
          title={opened.title}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </Card>
  );
}
