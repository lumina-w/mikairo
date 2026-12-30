import {
  Banner,
  Button,
  FormField,
  ObjectivePlanCard,
  RadioCardGroup,
  type RadioCardOption,
  SelectField,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import {
  CircleCheck,
  CircleSlash,
  ListChecks,
  Pencil,
  Play,
  SlidersHorizontal,
  SkipForward,
  Trophy,
} from 'lucide-react';
import { isOpen } from '@/features/vision/objective-status';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { MoveTasksDialog } from '@/features/tasks/task-dialogs';
import { usePlanGroups } from '@/features/vision/plan-groups';
import { type Review, type ReviewItem, useDecide } from '@/features/vision/use-review';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { openPeriodsOf } from '@/features/vision/vision-periods';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import type { LocalDate } from '@/shared/lib/dates';

type Decision = 'achieve' | 'adjust' | 'drop' | 'keep';
/** How to adjust: what the API does with what is missing, or changing the objective by hand. */
type How = 'catch_up' | 'copy_text' | 'edit' | 'spread';
const NOTE_MAX = 280;

const icons = { achieve: Trophy, adjust: SlidersHorizontal, drop: CircleSlash, keep: Play };

/**
 * One objective of the quarterly review (flow 25, steps 3 to 6): how its quarter ended, what to do
 * with it and, when it is adjusted, with what is missing.
 */
export function ReviewStep({
  review,
  item,
  today,
  onSaved,
  onSkip,
  onBack,
}: {
  review: Review;
  item: ReviewItem;
  today: LocalDate;
  onSaved: () => void;
  onSkip: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation('vision');
  const openForm = useOpenForm();
  const explain = useVisionError();
  const decide = useDecide(review.quarter);
  const { areaOf } = useVisionAreas();
  const text = useVisionText();
  const { headOf, savingsGroup } = usePlanGroups();
  const { objective, later, decision: saved, pending_tasks: tasks } = item;
  const [decision, setDecision] = useState<Decision | undefined>(saved?.decision);
  const [how, setHow] = useState<How | undefined>(
    saved?.decision === 'adjust' ? (saved.missing ?? 'edit') : undefined,
  );
  const [target, setTarget] = useState('');
  const [note, setNote] = useState(saved?.note ?? '');
  const [moving, setMoving] = useState(false);

  const last = review.quarter === 4;
  const measured = objective.unit !== null;
  const missedText = item.checkpoints.some(
    ({ checkpoint, result }) =>
      result === 'missed' && checkpoint.span === 'quarter' && checkpoint.expected_text,
  );
  const quarters = openPeriodsOf(review.year, objective.deadline, today).filter(
    ({ span, start }) => span === 'quarter' && start > review.period_end,
  );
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

  const decisions: Decision[] = [
    'keep',
    // The last quarter leaves nothing to adjust: the next year is another vision.
    ...(last ? [] : (['adjust'] as const)),
    ...(last || objective.progress_pct >= 100 || saved?.decision === 'achieve'
      ? (['achieve'] as const)
      : []),
    'drop',
  ];
  const ways: How[] = [
    ...(measured && later.length > 0 ? (['catch_up'] as const) : []),
    ...(later.some((row) => row.spread_value !== null) ? (['spread'] as const) : []),
    ...(!measured && missedText && quarters.length > 0 ? (['copy_text'] as const) : []),
    'edit',
  ];
  const describe = (way: How) => {
    if (way === 'catch_up')
      return t('review.how.catch_upHelp', {
        amounts: amounts((row) => row.checkpoint.expected_value),
      });
    if (way === 'spread')
      return t('review.how.spreadHelp', { amounts: amounts((row) => row.spread_value) });
    return t(`review.how.${way}Help`);
  };
  const reason = !decision
    ? t('review.choose')
    : decision === 'adjust' && (!how || !ways.includes(how))
      ? t('review.chooseHow')
      : decision === 'adjust' && how === 'copy_text' && !target
        ? t('review.chooseQuarter')
        : undefined;

  const save = () => {
    if (!decision) return;
    const adjusting = decision === 'adjust';
    decide.mutate(
      {
        id: objective.id,
        body: {
          decision,
          note: note.trim() || null,
          missing: adjusting && how && how !== 'edit' ? how : null,
          ...(adjusting && how === 'copy_text' ? { target_period_start: target } : {}),
        },
      },
      {
        onSuccess: () => {
          toast(t('review.saved'), { tone: 'success' });
          // The form opens over this objective, which stays to go on from it.
          if (adjusting && how === 'edit') openForm(`/vision/objectives/${objective.id}/edit`);
          else onSaved();
        },
      },
    );
  };

  return (
    <Stack gap={5}>
      <ObjectivePlanCard
        headingLevel={2}
        area={areaOf(objective.area)}
        title={objective.title}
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
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={ListChecks}
              onClick={() => setMoving(true)}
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
        value={decision ?? ''}
        onValueChange={(value) => setDecision(value as Decision)}
        options={decisions.map((value): RadioCardOption => ({
          value,
          icon: icons[value],
          label: t(last && value === 'keep' ? 'review.decision.leave' : `review.decision.${value}`),
          description: t(
            last && value === 'keep' ? 'review.decision.leaveHelp' : `review.decision.${value}Help`,
          ),
        }))}
      />
      {decision === 'adjust' ? (
        <RadioCardGroup
          legend={t('review.howQuestion')}
          size="sm"
          value={how ?? ''}
          onValueChange={(value) => setHow(value as How)}
          options={ways.map((value) => ({
            value,
            label: t(`review.how.${value}`),
            description: describe(value),
          }))}
        />
      ) : null}
      {decision === 'adjust' && how === 'copy_text' ? (
        <SelectField
          label={t('review.targetQuarter')}
          placeholder={t('review.targetQuarter')}
          labels={{ empty: t('checkpoint.noneFree') }}
          required
          value={target || undefined}
          onValueChange={setTarget}
          options={quarters.map((period) => ({
            value: period.start,
            label: text.periodName(period),
          }))}
        />
      ) : null}
      <FormField
        type="multiline"
        rows={2}
        label={t('closing.note')}
        placeholder={t('review.notePlaceholder')}
        helper={t('optional')}
        maxLength={NOTE_MAX}
        counterLabel={(count, max) => t('counter', { count, max })}
        errorMessages={{}}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {decide.error ? (
        <Banner
          tone="error"
          title={t('saveFailed')}
          dismissLabel={t('dismiss')}
          onDismiss={() => decide.reset()}
          action={null}
        >
          {explain(decide.error)}
        </Banner>
      ) : null}
      <Stack direction="horizontal" gap={2} wrap justify="end">
        <Button type="button" variant="ghost" onClick={onBack}>
          {t('review.summary')}
        </Button>
        <Button type="button" variant="secondary" icon={SkipForward} onClick={onSkip}>
          {t(saved ? 'review.next' : 'review.skip')}
        </Button>
        <Button
          type="button"
          icon={decision === 'adjust' && how === 'edit' ? Pencil : CircleCheck}
          {...(decide.isPending
            ? { loading: true as const, loadingReason: t('saving') }
            : blockedBy(reason))}
          onClick={save}
        >
          {t('review.save')}
        </Button>
      </Stack>
      {moving ? (
        <MoveTasksDialog
          pending={tasks}
          targets={later.map(({ checkpoint }) => ({
            id: checkpoint.id,
            name: text.checkpointName(checkpoint),
          }))}
          explain={explain}
          onClose={() => setMoving(false)}
        />
      ) : null}
    </Stack>
  );
}
