import {
  Banner,
  Button,
  ImagesField,
  Stack,
  StepDialog,
  StepDialogFields,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Check } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { METRIC_COPY, metricProblems, ORDER_COPY } from '@/features/goals/goal-draft';
import { unitScale } from '@/features/goals/goal-metric-format';
import { WIDE_DIALOG } from '@/features/habits/habit-form/habit-dialog-frame';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { type ImageWords, ImageWordsFields } from '@/features/vision/image-words-fields';
import {
  draftUnit,
  MAX_PER_AREA,
  MEASURE_FIRST,
  measureLeft,
  measureOf,
  newObjective,
  type ObjectiveDraft,
  objectiveDraftOf,
  OBJECTIVE_STEPS,
  type ObjectiveProblem,
  objectiveProblems,
  type ObjectiveStep,
  PROBLEM_STEPS,
  toObjectiveCreate,
  toObjectiveUpdate,
} from '@/features/vision/objective-draft';
import { isOpen } from '@/features/vision/objective-status';
import { type FormPart, partsWithPeriods } from '@/features/vision/objective-form-parts';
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
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import { type LocalDate, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** The part that holds the field of a problem, in the steps with parts. */
const PROBLEM_PARTS: Partial<Record<ObjectiveProblem, FormPart>> = {
  area: 'what',
  titleShort: 'what',
  titleDigits: 'what',
  type: 'type',
  deadline: 'deadline',
};

/**
 * The form of `/vision/objectives/new?year=&area=` and `/vision/objectives/:id/edit`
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
      area={params.get('area') ?? ''}
      online={online}
      vision={vision.data}
      objective={editing.data}
    />
  );
}

function ObjectiveForm({
  today,
  year,
  area,
  online,
  vision,
  objective: given,
  onClose,
  onDirtyChange,
  onSaved,
}: Omit<FormDialogProps, 'id' | 'params'> & {
  today: LocalDate;
  year: number;
  /** The area a new one starts with, when it is added from its area. */
  area: string;
  online: boolean;
  vision: Vision | null;
  objective: Objective | undefined;
}) {
  const { t } = useTranslation(['vision', 'goals', 'common']);
  const explain = useVisionError();
  const create = useCreateObjective();
  const update = useUpdateObjective();
  const images = useImageDrafts();
  // The last one chosen takes the place of the others.
  const image = images.drafts.at(-1);
  const [words, setWords] = useState<ImageWords>({ title: '', description: '' });
  // A refetch while the form is open never replaces what it started from.
  const [objective] = useState(given);
  const [start] = useState<ObjectiveDraft>(() =>
    given ? objectiveDraftOf(given) : { ...newObjective(year), area },
  );
  const [draft, setDraft] = useState(start);
  const [{ step, part }, setPlace] = useState<{ step: ObjectiveStep; part: number }>({
    step: 'specific',
    part: 0,
  });
  const wide = useMediaQuery(WIDE_DIALOG);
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
  const missing = (
    item: ObjectiveStep,
    counts: (problem: ObjectiveProblem) => boolean = () => true,
    asksImage = true,
  ): string | undefined => {
    if (item === 'specific' && blocked) return blocked;
    if (item === 'specific' && image && asksImage) {
      if (!words.title.trim()) return t('images.titleMissing');
      if (!words.description.trim()) return t('images.descriptionMissing');
    }
    const problem = problems.find((value) => PROBLEM_STEPS[value] === item && counts(value));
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
  // The parts of each step, so nothing scrolls; the wide card joins the short ones.
  const material = draft.type === 'material';
  const partsOf = (item: ObjectiveStep): readonly (readonly FormPart[])[] =>
    item === 'specific'
      ? objective
        ? [['what', 'type', ...(material ? (['model'] as const) : [])]]
        : [
            ['what'],
            ...(material && wide
              ? [['type', 'model'] as const]
              : [['type'] as const, ...(material ? [['model'] as const] : [])]),
            ...(wide
              ? [['image', 'words'] as const]
              : // Its words are asked on a phone once it is chosen.
                [['image'] as const, ...(image ? [['words'] as const] : [])]),
          ]
      : item === 'timebound' && !objective
        ? // A phone shows less at once, and the long answers of an achievement even less.
          partsWithPeriods(
            wide
              ? [
                  ['deadline', 'halves'],
                  ['firstQuarters', 'lastQuarters'],
                  ['months1', 'months2'],
                  ['months3', 'months4'],
                ]
              : [
                  ['deadline'],
                  ['halves'],
                  ...(draft.type === 'achievement'
                    ? ([['firstQuarters'], ['lastQuarters']] as const)
                    : ([['firstQuarters', 'lastQuarters']] as const)),
                  ['months1'],
                  ['months2'],
                  ['months3'],
                  ['months4'],
                ],
            draft,
            rules,
          )
        : // Without checkpoints the date would be alone, so the priority goes with it.
          [['deadline', 'priority']];
  const parts = partsOf(step);
  const only = parts[part] ?? [];
  const position = steps.indexOf(step);
  const next = steps[position + 1];
  const previous = steps[position - 1];
  // A part before the last one asks only for what it holds, and the last one for the whole step.
  const asked = (problem: ObjectiveProblem) =>
    part === parts.length - 1 || !PROBLEM_PARTS[problem] || only.includes(PROBLEM_PARTS[problem]);
  const here = missing(step, asked, only.includes('words'));
  const goBack = () => {
    if (part > 0) setPlace({ step, part: part - 1 });
    else if (previous) setPlace({ step: previous, part: partsOf(previous).length - 1 });
  };
  const pending = create.isPending || update.isPending;
  const failure = create.error ?? update.error;

  const save = () => {
    if (blocked || images.reading || steps.some((item) => missing(item))) return;
    const saved = (imageFailed = false) => {
      if (imageFailed) toast(t('form.savedWithoutImage'), { tone: 'info' });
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
          image: image && {
            blob: image.blob,
            title: words.title.trim(),
            description: words.description.trim(),
          },
        },
        { onSuccess: ({ imageFailed }) => saved(imageFailed) },
      );
  };

  const picture = (
    <ImagesField
      layout="single"
      label={t('images.preview')}
      optionalLabel={t('optionalMark')}
      addLabel={t('images.add')}
      changeLabel={t('cover.changeImage')}
      images={image ? [{ id: image.url, src: image.url, removeLabel: t('cover.removeImage') }] : []}
      onAdd={images.pick}
      onRemove={() => images.drafts.forEach((draft) => images.remove(draft.url))}
      {...(image ? {} : { help: t('images.formHelp') })}
      {...(images.unreadable ? { error: t('images.unreadable') } : {})}
      {...(images.reading
        ? { loading: true as const, loadingReason: t('images.reading') }
        : { loading: false as const })}
    />
  );
  const imageWords = image ? (
    <Stack gap={4}>
      <ImageWordsFields words={words} onChange={setWords} rows={2} />
    </Stack>
  ) : null;
  const pictures = (
    <StepDialogFields>
      {only.includes('image') ? picture : null}
      {only.includes('words') ? imageWords : null}
    </StepDialogFields>
  );
  // What it has now only says how much is left while it is counted in the same unit.
  const same = objective && draftUnit(draft).unit === objective.unit;
  const current =
    same && objective.current_value !== null
      ? objective.current_value / unitScale(objective)
      : undefined;
  const common = { draft, change };
  const fields: Record<ObjectiveStep, () => ReactNode> = {
    specific: () => (
      <SpecificStep {...common} only={only} problems={problems} editing={Boolean(objective)}>
        {pictures}
      </SpecificStep>
    ),
    measurable: () => <MeasurableStep {...common} habits={habits} />,
    achievable: () => <AchievableStep {...common} />,
    relevant: () => <RelevantStep {...common} editing={Boolean(objective)} />,
    timebound: () => <TimeboundStep {...common} only={only} rules={rules} current={current} />,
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
        label: [
          t('form.steps.progress', {
            step: position + 1,
            total: steps.length,
            name: t(`form.steps.${step}`),
          }),
          ...(parts.length > 1
            ? [t('common:parts.status', { part: part + 1, parts: parts.length })]
            : []),
        ].join(' · '),
        step: position + 1,
        total: steps.length,
      }}
      {...(previous || part > 0
        ? { back: { label: t('goals:form.steps.back'), onBack: goBack } }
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
        if (part < parts.length - 1) setPlace({ step, part: part + 1 });
        else if (next) setPlace({ step: next, part: 0 });
        else save();
      }}
      actions={
        next || part < parts.length - 1 ? (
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
      {/* The types ask a question of their own, and with both the model would not fit under them. */}
      {only.includes('type') && !objective ? null : (
        <Text variant="heading3">{t(`form.questions.${step}`)}</Text>
      )}
      {fields[step]()}
    </StepDialog>
  );
}
