import { Banner, Button, ImagesField, StepDialog, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Check } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { METRIC_COPY, metricProblems, ORDER_COPY } from '@/features/goals/goal-draft';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  MAX_IMAGES,
  MAX_PER_AREA,
  MEASURE_FIRST,
  measureLeft,
  measureOf,
  newObjective,
  type ObjectiveDraft,
  objectiveDraftOf,
  OBJECTIVE_STEPS,
  objectiveProblems,
  type ObjectiveStep,
  PROBLEM_STEPS,
  toObjectiveCreate,
  toObjectiveUpdate,
} from '@/features/vision/objective-draft';
import { isOpen } from '@/features/vision/objective-status';
import {
  AchievableStep,
  MeasurableStep,
  RelevantStep,
  SpecificStep,
  TimeboundStep,
} from '@/features/vision/objective-form-steps';
import { useImageDrafts } from '@/features/vision/use-image-picker';
import {
  type Objective,
  useCreateObjective,
  useObjective,
  useUpdateObjective,
  useVision,
  type Vision,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useOnline } from '@/shared/hooks/use-online';
import { type LocalDate, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The form of `/vision/objectives/new?year=` and `/vision/objectives/:id/edit`
 * (flow 27, step 3): what it is, how it is measured, where it starts, why it matters and by when, the
 * five questions of SMART. A step opens once the earlier ones are complete. Online only (R30).
 */
export function ObjectiveFormDialog({ id, params, ...dialog }: FormDialogProps) {
  const me = useMe();
  const online = useOnline();
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const editing = useObjective(id, today, online);
  const year = editing.data?.year ?? (Number(params.get('year')) || Number(today.slice(0, 4)));
  const vision = useVision(year, today, online);
  if (!me.data || vision.data === undefined || (id && !editing.data)) return null;
  return (
    <ObjectiveForm
      {...dialog}
      today={today}
      year={year}
      online={online}
      vision={vision.data}
      objective={editing.data}
    />
  );
}

function ObjectiveForm({
  today,
  year,
  online,
  vision,
  objective: given,
  onClose,
  onDirtyChange,
  onSaved,
}: Omit<FormDialogProps, 'id' | 'params'> & {
  today: LocalDate;
  year: number;
  online: boolean;
  vision: Vision | null;
  objective: Objective | undefined;
}) {
  const { t } = useTranslation(['vision', 'goals']);
  const explain = useVisionError();
  const create = useCreateObjective();
  const update = useUpdateObjective();
  const images = useImageDrafts();
  // A refetch while the form is open never replaces what it started from.
  const [objective] = useState(given);
  const [start] = useState<ObjectiveDraft>(() =>
    given ? objectiveDraftOf(given) : newObjective(year),
  );
  const [draft, setDraft] = useState(start);
  const [step, setStep] = useState<ObjectiveStep>('specific');
  const habits =
    useLiveQuery(
      async () => (await db.habits.toArray()).filter((habit) => habit.status === 'active'),
      [],
    ) ?? [];

  const change = (patch: Partial<ObjectiveDraft>) => setDraft((value) => ({ ...value, ...patch }));
  const dirty = images.drafts.length > 0 || JSON.stringify(draft) !== JSON.stringify(start);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const rules = { year, today };
  const steps = OBJECTIVE_STEPS;
  const problems = objectiveProblems(draft, rules);
  const inArea = (vision?.objectives ?? []).filter(
    (item) => isOpen(item.status) && item.area === draft.area && item.id !== objective?.id,
  ).length;
  const blocked = !online
    ? t('offlineReason')
    : !vision
      ? t('form.noVision')
      : inArea >= MAX_PER_AREA
        ? t('errors.objective_limit_reached')
        : undefined;

  /** The first thing a step still needs, in words. */
  const missing = (item: ObjectiveStep): string | undefined => {
    if (item === 'specific' && blocked) return blocked;
    const problem = problems.find((value) => PROBLEM_STEPS[value] === item);
    if (!problem) return undefined;
    if (problem !== 'measure' && problem !== 'target') return t(`form.problems.${problem}`);
    const measure = measureOf(draft);
    const [first] =
      problem === 'measure'
        ? measureLeft(draft)
        : metricProblems(measure).filter((wrong) => MEASURE_FIRST.has(wrong));
    if (!first) return undefined;
    if (first === 'order')
      return draft.type === 'material'
        ? t('form.priceOrder')
        : t(`goals:${ORDER_COPY[measure.direction]}`);
    return t(`goals:${METRIC_COPY[first]}`);
  };
  const position = steps.indexOf(step);
  const next = steps[position + 1];
  const previous = steps[position - 1];
  const here = missing(step);
  const pending = create.isPending || update.isPending;
  const failure = create.error ?? update.error;

  const save = () => {
    if (blocked || images.reading || steps.some((item) => missing(item))) return;
    const saved = (failedImages = 0) => {
      if (failedImages > 0)
        toast(t('form.savedWithoutImages', { count: failedImages }), { tone: 'info' });
      else toast(t('form.saved'), { tone: 'success' });
      onSaved();
    };
    if (objective)
      update.mutate(
        { id: objective.id, body: toObjectiveUpdate(draft, objective) },
        { onSuccess: () => saved() },
      );
    else
      create.mutate(
        {
          year,
          body: toObjectiveCreate(draft, rules),
          images: images.drafts.map(({ blob }) => blob),
        },
        { onSuccess: ({ failedImages }) => saved(failedImages) },
      );
  };

  const pictures = objective ? null : (
    <ImagesField
      label={t('images.label')}
      addLabel={t('images.add')}
      help={t('images.formHelp')}
      max={MAX_IMAGES}
      maxReason={t('images.max')}
      images={images.drafts.map(({ url }, index) => ({
        id: url,
        src: url,
        removeLabel: t('images.remove', { number: index + 1 }),
      }))}
      onAdd={images.pick}
      onRemove={images.remove}
      {...(images.unreadable ? { error: t('images.unreadable') } : {})}
      {...(images.reading
        ? { loading: true as const, loadingReason: t('images.reading') }
        : { loading: false as const })}
    />
  );
  const common = { draft, change };
  const fields: Record<ObjectiveStep, () => ReactNode> = {
    specific: () => (
      <SpecificStep {...common} problems={problems} editing={Boolean(objective)}>
        {pictures}
      </SpecificStep>
    ),
    measurable: () => <MeasurableStep {...common} habits={habits} />,
    achievable: () => <AchievableStep {...common} rules={rules} />,
    relevant: () => <RelevantStep {...common} />,
    timebound: () => <TimeboundStep {...common} rules={rules} editing={Boolean(objective)} />,
  };

  return (
    <StepDialog
      open
      title={t(objective ? 'form.editTitle' : 'form.newTitle')}
      closeLabel={t('dismiss')}
      onClose={onClose}
      closeDisabledReason={pending ? t('saving') : undefined}
      busy={pending}
      progress={{
        name: t('form.steps.name'),
        label: t('form.steps.progress', {
          step: position + 1,
          total: steps.length,
          name: t(`form.steps.${step}`),
        }),
      }}
      step={step}
      onStepChange={(value) => {
        const chosen = steps.find((item) => item === value);
        if (chosen) setStep(chosen);
      }}
      steps={steps.map((item, index) => {
        const locked = steps.slice(0, index).some((earlier) => missing(earlier));
        return {
          value: item,
          label: t(`form.steps.${item}`),
          doneLabel: locked || missing(item) ? undefined : t('goals:form.steps.done'),
          ...blockedBy(locked ? t('goals:form.steps.locked') : undefined),
        };
      })}
      {...(previous
        ? { back: { label: t('goals:form.steps.back'), onBack: () => setStep(previous) } }
        : {})}
      banner={
        failure && !pending ? (
          <Banner tone="error" title={t('saveFailed')} dismissLabel={t('dismiss')} action={null}>
            {explain(failure)}
          </Banner>
        ) : undefined
      }
      onSubmit={(event) => {
        event.preventDefault();
        if (here) return;
        if (next) setStep(next);
        else save();
      }}
      actions={
        next ? (
          <Button type="submit" icon={ArrowRight} {...blockedBy(here)}>
            {t('goals:form.steps.next')}
          </Button>
        ) : (
          <Button
            type="submit"
            icon={Check}
            {...(pending
              ? busy(pending, t('saving'))
              : blockedBy(blocked ?? (images.reading ? t('images.reading') : here)))}
          >
            {t('form.save')}
          </Button>
        )
      }
    >
      <Text variant="heading3">{t(`form.questions.${step}`)}</Text>
      {fields[step]()}
    </StepDialog>
  );
}
