import { Card, Link, ProgressRing, Stack, StatusPill, Text } from '@mikairo/ui';
import { CalendarDays, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Task } from '@/features/tasks/task-ticks';
import { ObjectiveLink, type OpenedObjective } from '@/features/vision/objective-link';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import type { Checkpoint, Objective } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/**
 * What the tasks of a checkpoint are for (flow 22): the image and the area of the objective, whose
 * link opens its summary, the days of the checkpoint and what it expects at its end, beside how many
 * tasks are done, how many are late and how many are for today.
 */
export function CheckpointCard({
  objective,
  checkpoint,
  tasks,
  open,
  today,
}: {
  objective: Objective;
  checkpoint: Checkpoint;
  tasks: readonly Pick<Task, 'done_at' | 'due_date'>[];
  /** Whether the list takes ticks: in a closed one nothing is late or for today. */
  open: boolean;
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation(['tasks', 'today', 'vision']);
  const { areaOf } = useVisionAreas();
  const { amount, checkpointName } = useVisionText();
  const [opened, setOpened] = useState<OpenedObjective>();
  const area = areaOf(objective.area);
  const [image] = objective.images;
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
  const days = open ? tasks.flatMap((task) => (task.done_at ? [] : (task.due_date ?? []))) : [];
  const late = days.filter((due) => due < today).length;
  const due = days.filter((date) => date === today).length;
  return (
    <Card
      as="section"
      aria-labelledby="checkpoint-objective"
      padding="lg"
      image={{ color: area.color, icon: area.icon, ...(image ? { src: image.url } : {}) }}
    >
      <Stack direction="horizontal" gap={5} align="center" justify="between" wrap>
        <Stack gap={3}>
          <Stack gap={2}>
            <Text as="span" variant="label" tone="muted">
              {area.name}
            </Text>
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
          {expected ? (
            <Stack gap={1}>
              <Text variant="label" tone="muted">
                {expected.label}
              </Text>
              <Text variant="title">{expected.what}</Text>
            </Stack>
          ) : null}
        </Stack>
        {total > 0 ? (
          <Stack direction="horizontal" gap={4} align="center" wrap>
            <ProgressRing
              label={t('card.progress')}
              value={done / total}
              valueText={t('card.done', { done, total })}
              tone={done === total ? 'success' : 'action'}
            >
              <Stack gap={1} align="center">
                <Text as="span" variant="title">
                  {t('today:sections.progress', { done, total })}
                </Text>
                <Text as="span" variant="caption" tone="muted">
                  {t('card.doneWord', { count: done })}
                </Text>
              </Stack>
            </ProgressRing>
            {late > 0 || due > 0 ? (
              <Stack gap={2} align="start">
                {late > 0 ? (
                  <StatusPill icon={TriangleAlert} tone="warning">
                    {t('card.late', { count: late })}
                  </StatusPill>
                ) : null}
                {due > 0 ? (
                  <StatusPill icon={CalendarDays} tone="info">
                    {t('card.today', { count: due })}
                  </StatusPill>
                ) : null}
              </Stack>
            ) : null}
          </Stack>
        ) : null}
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
