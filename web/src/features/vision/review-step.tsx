import {
  Button,
  CheckboxGroup,
  FormField,
  ObjectivePlanCard,
  RadioCardGroup,
  type RadioCardOption,
  SelectField,
  Stack,
  Text,
} from '@mikairo/ui';
import { CircleSlash, ListChecks, Play, SlidersHorizontal, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { isOpen } from '@/features/vision/objective-status';
import { usePlanGroups } from '@/features/vision/plan-groups';
import {
  type Decision,
  decisionsOf,
  type How,
  type ReviewDraft,
  targetsOf,
  waysOf,
} from '@/features/vision/review-draft';
import type { Review, ReviewItem } from '@/features/vision/use-review';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import type { LocalDate } from '@/shared/lib/dates';

const NOTE_MAX = 280;

const icons = { achieve: Trophy, adjust: SlidersHorizontal, drop: CircleSlash, keep: Play };

interface StepProps {
  item: ReviewItem;
  draft: ReviewDraft;
  onChange: (patch: Partial<ReviewDraft>) => void;
}

/** How the quarter of an objective ended, what to do with it and a note (flow 25, steps 3, 4). */
export function ReviewDecision({ review, item, draft, onChange }: StepProps & { review: Review }) {
  const { t } = useTranslation('vision');
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const { headOf, savingsGroup } = usePlanGroups();
  const { objective, later, pending_tasks: tasks } = item;
  const last = review.quarter === 4;
  return (
    <>
      <ObjectivePlanCard
        headingLevel={3}
        area={areaOf(objective.area)}
        title={objective.title}
        // Its page and not its summary: a dialog never opens another one over itself.
        link={<Link to={`/vision/objectives/${objective.id}`} />}
        progressText={text.pace({ ...objective, expected_pct: item.expected_pct })}
        groups={[
          ...item.checkpoints.map(({ checkpoint, result }) =>
            headOf(objective, checkpoint, result === 'pending' ? 'open' : result),
          ),
          ...savingsGroup(item),
        ]}
      />
      {item.checkpoints.length === 0 ? <Text tone="muted">{t('review.noCheckpoint')}</Text> : null}
      {tasks.length > 0 && later.length > 0 && isOpen(objective.status) ? (
        <Stack gap={2}>
          <Text>{t('review.pendingTasks', { count: tasks.length })}</Text>
          <Stack direction="horizontal" justify="end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={ListChecks}
              onClick={() => onChange({ view: 'tasks' })}
            >
              {t('review.moveTasks')}
            </Button>
          </Stack>
        </Stack>
      ) : null}
      <RadioCardGroup
        legend={t('review.question')}
        size="sm"
        columns={2}
        value={draft.decision ?? ''}
        onValueChange={(value) => onChange({ decision: value as Decision })}
        options={decisionsOf(review, item).map((value): RadioCardOption => ({
          value,
          icon: icons[value],
          ...(value === 'achieve' && draft.decision !== 'achieve'
            ? blockedBy(text.notMetAt(objective))
            : {}),
          label: t(last && value === 'keep' ? 'review.decision.leave' : `review.decision.${value}`),
          description: t(
            last && value === 'keep' ? 'review.decision.leaveHelp' : `review.decision.${value}Help`,
          ),
        }))}
      />
      <FormField
        type="multiline"
        rows={2}
        label={t('closing.note')}
        placeholder={t('review.notePlaceholder')}
        helper={t('optional')}
        maxLength={NOTE_MAX}
        counterLabel={(count, max) => t('counter', { count, max })}
        errorMessages={{}}
        value={draft.note}
        onChange={(event) => onChange({ note: event.target.value })}
      />
    </>
  );
}

/** The second step of adjusting: what to do with what is missing, with its amounts in sight. */
export function ReviewHow({
  review,
  item,
  today,
  draft,
  onChange,
}: StepProps & { review: Review; today: LocalDate }) {
  const { t } = useTranslation('vision');
  const text = useVisionText();
  const { objective, later } = item;
  const amounts = (value: (row: ReviewItem['later'][number]) => number | null) =>
    later
      .flatMap((row) => {
        const amount = value(row);
        return amount === null
          ? []
          : [
              t('review.amount', {
                period: text.checkpointName(row.checkpoint),
                value: text.amount(objective, amount),
              }),
            ];
      })
      .join('. ');
  const describe = (way: How) => {
    if (way === 'catch_up')
      return t('review.how.catch_upHelp', {
        amounts: amounts((row) => row.checkpoint.expected_value),
      });
    if (way === 'spread')
      return t('review.how.spreadHelp', { amounts: amounts((row) => row.spread_value) });
    return t(`review.how.${way}Help`);
  };
  return (
    <>
      <Text as="h3" variant="title">
        {objective.title}
      </Text>
      <RadioCardGroup
        legend={t('review.howQuestion')}
        size="sm"
        value={draft.how ?? ''}
        onValueChange={(value) => onChange({ how: value as How })}
        options={waysOf(review, item, today).map((value) => ({
          value,
          label: t(`review.how.${value}`),
          description: describe(value),
        }))}
      />
      {draft.how === 'copy_text' ? (
        <SelectField
          label={t('review.targetQuarter')}
          placeholder={t('review.targetQuarter')}
          labels={{ empty: t('checkpoint.noneFree') }}
          required
          value={draft.target || undefined}
          onValueChange={(target) => onChange({ target })}
          options={targetsOf(review, item, today).map((period) => ({
            value: period.start,
            label: text.periodName(period),
          }))}
        />
      ) : null}
    </>
  );
}

/** Takes the pending tasks to a later checkpoint without leaving the review (flow 25, step 5). */
export function ReviewTasks({ item, draft, onChange }: StepProps) {
  const { t } = useTranslation('tasks');
  const text = useVisionText();
  return (
    <>
      <Stack gap={1}>
        <Text as="h3" variant="title">
          {t('move.title')}
        </Text>
        <Text tone="muted">{t('move.help')}</Text>
      </Stack>
      <SelectField
        label={t('move.target')}
        placeholder={t('move.target')}
        labels={{ empty: t('move.noTarget') }}
        required
        value={draft.checkpoint}
        onValueChange={(checkpoint) => onChange({ checkpoint })}
        options={item.later.map(({ checkpoint }) => ({
          value: checkpoint.id,
          label: text.checkpointName(checkpoint),
        }))}
      />
      <Stack gap={2}>
        <CheckboxGroup
          legend={t('move.which')}
          name="move-tasks"
          labels={{ counter: (count) => t('move.count', { count }), maxReached: '' }}
          value={draft.tasks}
          onValueChange={(tasks) => onChange({ tasks })}
          options={item.pending_tasks.map((task) => ({ value: task.id, label: task.title }))}
        />
        <Text variant="caption" tone="muted">
          {t('move.dateNote')}
        </Text>
      </Stack>
    </>
  );
}
