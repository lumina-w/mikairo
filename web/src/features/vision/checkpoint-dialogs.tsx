import { Banner, CheckboxGroup, Dialog, SelectField, Stack, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkpointInput, expectedInput, proposedOf } from '@/features/vision/objective-draft';
import {
  type Checkpoint,
  type Objective,
  useAddCheckpoint,
  useLinkHabits,
  useUpdateCheckpoint,
} from '@/features/vision/use-vision';
import { useExpectedField } from '@/features/vision/use-expected-field';
import { useVisionError } from '@/features/vision/vision-error';
import { unitScale } from '@/features/goals/goal-metric-format';
import { useVisionText } from '@/features/vision/vision-format';
import type { VisionPeriod } from '@/features/vision/vision-periods';
import { db } from '@/shared/offline/db';

export function Failure({ error }: { error: unknown }) {
  const { t } = useTranslation('vision');
  const explain = useVisionError();
  if (!error) return null;
  return (
    <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
      {explain(error)}
    </Banner>
  );
}

/**
 * Adds a checkpoint for a free period, with the value of an even split already written, or changes
 * what one expects.
 */
export function CheckpointDialog({
  objective,
  checkpoint,
  free,
  onClose,
}: {
  objective: Objective;
  /** The checkpoint to change; without one it adds one. */
  checkpoint: Checkpoint | undefined;
  /** The periods that have none yet. */
  free: readonly VisionPeriod[];
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const { periodName, checkpointName } = useVisionText();
  const add = useAddCheckpoint();
  const update = useUpdateCheckpoint();
  const scale = unitScale(objective);
  const [key, setKey] = useState(free[0]?.key ?? '');
  const period = free.find((item) => item.key === key);
  // Until the person writes, it is what it already expects or the even split of the period.
  const [written, setWritten] = useState<string>();
  const value =
    written ??
    (checkpoint
      ? (checkpoint.expected_text ??
        (checkpoint.expected_value === null ? '' : String(checkpoint.expected_value / scale)))
      : period
        ? proposedOf(objective, period.end)
        : '');
  const { field, reason } = useExpectedField(objective, value, setWritten);
  const pending = add.isPending || update.isPending;
  const save = () => {
    const done = {
      onSuccess: () => {
        toast(t('checkpoint.saved'), { tone: 'success' });
        onClose();
      },
    };
    if (checkpoint)
      update.mutate({ id: checkpoint.id, body: expectedInput(objective.type, value, scale) }, done);
    else if (period)
      add.mutate(
        { id: objective.id, body: checkpointInput(period, objective.type, value, scale) },
        done,
      );
  };
  return (
    <Dialog
      open
      title={checkpoint ? checkpointName(checkpoint) : t('checkpoint.add')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(pending ? { loadingReason: t('saving') } : {}),
          ...(reason ? { disabledReason: reason } : {}),
          onSelect: save,
        },
      ]}
    >
      <Stack gap={4}>
        <Failure error={add.error ?? update.error} />
        {checkpoint ? null : (
          <SelectField
            label={t('checkpoint.period')}
            placeholder={t('checkpoint.period')}
            labels={{ empty: t('checkpoint.noneFree') }}
            required
            value={key || undefined}
            onValueChange={setKey}
            options={free.map((period) => ({ value: period.key, label: periodName(period) }))}
          />
        )}
        {field}
      </Stack>
    </Dialog>
  );
}

/**
 * The habits of an open checkpoint: the ones it has and the free ones that hang from nothing. A
 * calendar habit always needs a goal or a checkpoint, so it is not let go here (flow 21, decision 2).
 */
export function LinkHabitsDialog({
  checkpoint,
  onClose,
}: {
  checkpoint: Checkpoint;
  onClose: () => void;
}) {
  const { t } = useTranslation('vision');
  const link = useLinkHabits();
  const [chosen, setChosen] = useState<string[]>(checkpoint.habits);
  const habits = useLiveQuery(
    async () =>
      (await db.habits.toArray())
        .filter(
          (habit) =>
            habit.status === 'active' &&
            (checkpoint.habits.includes(habit.id)
              ? habit.link_type === 'free'
              : !habit.goal && !habit.checkpoint),
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
    [checkpoint],
  );
  if (!habits) return null;
  const added = chosen.filter((id) => !checkpoint.habits.includes(id));
  const removed = checkpoint.habits.filter((id) => !chosen.includes(id));
  return (
    <Dialog
      open
      title={t('checkpoint.link')}
      description={t('checkpoint.linkHelp')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      actions={[
        {
          variant: 'primary',
          icon: Check,
          label: t('save'),
          ...(link.isPending ? { loadingReason: t('saving') } : {}),
          ...(added.length + removed.length === 0
            ? { disabledReason: t('checkpoint.linkNothing') }
            : {}),
          onSelect: () =>
            link.mutate(
              { checkpoint: checkpoint.id, link: added, unlink: removed },
              {
                onSuccess: () => {
                  toast(t('checkpoint.linked'), { tone: 'success' });
                  onClose();
                },
              },
            ),
        },
      ]}
    >
      <Stack gap={4}>
        <Failure error={link.error} />
        {habits.length === 0 ? (
          <Text tone="muted">{t('checkpoint.linkEmpty')}</Text>
        ) : (
          <CheckboxGroup
            legend={t('checkpoint.link')}
            legendHidden
            name="checkpoint-habits"
            labels={{
              counter: (count) => t('checkpoint.linkCount', { count }),
              maxReached: '',
            }}
            value={chosen}
            onValueChange={setChosen}
            options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
          />
        )}
      </Stack>
    </Dialog>
  );
}
