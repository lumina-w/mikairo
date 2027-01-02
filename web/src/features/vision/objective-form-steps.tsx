import {
  FormField,
  Label,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  Stack,
  StepDialogFields,
  SummaryCard,
  Text,
} from '@mikairo/ui';
import { CalendarClock, Dumbbell, Flag, Gift, type LucideIcon, TrendingUp } from 'lucide-react';
import { Children, type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { type Currency, type MetricDraft, newMetric } from '@/features/goals/goal-draft';
import { CurrencyField, MetricNumbers, OutcomeUnit } from '@/features/goals/metric-editor';
import {
  EXPECTED_TEXT_MAX,
  expectedOf,
  draftUnit,
  daysTo,
  isExpectedValid,
  measureOf,
  OBJECTIVE_TYPES,
  type ObjectiveDraft,
  type ObjectivePriority,
  type ObjectiveProblem,
  type ObjectiveRules,
  type ObjectiveType,
  paceOf,
  periodsFor,
  PRIORITIES,
} from '@/features/vision/objective-draft';
import { unitScale } from '@/features/goals/goal-metric-format';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';

interface StepProps {
  draft: ObjectiveDraft;
  change: (patch: Partial<ObjectiveDraft>) => void;
}

const typeIcons: Record<ObjectiveType, LucideIcon> = {
  material: Gift,
  physical: Dumbbell,
  measurable: TrendingUp,
  achievement: Flag,
};

const useCounter = () => {
  const { t } = useTranslation('vision');
  return (count: number, max: number) => t('counter', { count, max });
};

/**
 * A row of short fields, in two equal columns: one with no pair takes half of it, and all of it on a
 * phone.
 */
function FieldRow({ children, keepColumns }: { children: ReactNode; keepColumns?: boolean }) {
  const count = Children.toArray(children).length;
  if (count === 0) return null;
  return (
    <StepDialogFields {...(keepColumns && count > 1 ? { keepColumns } : {})}>
      {children}
    </StepDialogFields>
  );
}

/** The parts of the first step (title and area, type, model, image and its words) and of the last one. */
export type FormPart =
  | 'what'
  | 'type'
  | 'model'
  | 'image'
  | 'words'
  | 'deadline'
  | 'priority'
  | 'halves'
  | 'firstQuarters'
  | 'lastQuarters';

/** What exactly the person wants: its title, area and type, the model of something bought, its image. */
export function SpecificStep({
  draft,
  change,
  problems,
  editing,
  only,
  children,
}: StepProps & {
  /** What is on screen: a phone asks a few things at a time. */
  only: readonly FormPart[];
  problems: readonly ObjectiveProblem[];
  editing: boolean;
  /** The image, while it is created; later they are in its page. */
  children: ReactNode;
}) {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const counterLabel = useCounter();
  // Under the types while it is created, and beside the area once the type is fixed.
  const model = (
    <FormField
      label={t('form.itemModel')}
      optionalLabel={t('optionalMark')}
      placeholder={t('form.itemModelPlaceholder')}
      maxLength={120}
      counterLabel={counterLabel}
      errorMessages={{}}
      value={draft.itemModel}
      onChange={(event) => change({ itemModel: event.target.value })}
    />
  );
  return (
    <>
      {only.includes('what') ? (
        <>
          <FormField
            label={t('form.title')}
            placeholder={t('form.titlePlaceholder')}
            helper={t('form.titleHelper')}
            required
            maxLength={80}
            counterLabel={counterLabel}
            errorMessages={{ valueMissing: t('form.titleShort') }}
            error={problems.includes('titleDigits') ? t('form.titleDigits') : undefined}
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <FieldRow>
            <SelectField
              label={t('form.area')}
              placeholder={t('form.areaPlaceholder')}
              labels={{ empty: t('form.areaEmpty') }}
              required
              value={draft.area || undefined}
              onValueChange={(area) => change({ area })}
              options={areas.map(({ key, name }) => ({ value: key, label: name }))}
            />
            {only.includes('model') ? model : null}
          </FieldRow>
        </>
      ) : null}
      {!only.includes('type') ? null : editing ? (
        <Text tone="muted">
          {t('form.typeFixed', { type: draft.type ? t(`type.${draft.type}`) : '' })}
        </Text>
      ) : (
        <RadioCardGroup
          legend={t('form.type')}
          required
          columns={2}
          size="sm"
          value={draft.type || undefined}
          onValueChange={(value) => {
            const type = OBJECTIVE_TYPES.find((item) => item === value);
            // The even split belongs to the measure, which another type asks again.
            if (type)
              change({
                type,
                expected: null,
                measure: { ...newMetric(), start: type === 'material' ? '0' : '' },
              });
          }}
          options={OBJECTIVE_TYPES.map((value) => ({
            value,
            label: t(`type.${value}`),
            description: t(`typeHelp.${value}`),
            icon: typeIcons[value],
          }))}
        />
      )}
      {only.includes('model') && !only.includes('what') ? <FieldRow>{model}</FieldRow> : null}
      {only.includes('image') || only.includes('words') ? children : null}
    </>
  );
}

/** How it is measured: its price or its unit and target, who counts it and how it is verified. */
export function MeasurableStep({
  draft,
  change,
  habits,
}: StepProps & {
  /** The active habits, of which those that count the same unit can feed the objective. */
  habits: readonly { id: string; title: string; unit: string; currency: Currency | null }[];
}) {
  const { t } = useTranslation('vision');
  const counterLabel = useCounter();
  const material = draft.type === 'material';
  const measure = (patch: Partial<MetricDraft>) =>
    change({ measure: { ...draft.measure, ...patch }, expected: null });
  const { unit, currency } = draftUnit(draft);
  const counting = habits.filter(
    (habit) => habit.unit === unit && (unit !== 'money' || habit.currency === currency),
  );
  const target = (
    <MetricNumbers
      metric={measureOf(draft)}
      names={['target']}
      labels={material ? { target: t('form.price') } : {}}
      onChange={measure}
    />
  );
  // A habit counts one unit, upwards: another measure lets it go.
  const unitField = (only: 'unit' | 'direction') => (
    <OutcomeUnit
      metric={draft.measure}
      only={only}
      required
      onChange={(patch) => measure({ ...patch, habit: '' })}
    />
  );
  return (
    <>
      {draft.type === 'achievement' ? null : (
        <>
          <FieldRow keepColumns>
            {material ? (
              <CurrencyField
                value={draft.measure.currency}
                required
                onChange={(next) => measure({ currency: next, habit: '' })}
              />
            ) : (
              unitField('unit')
            )}
            {target}
          </FieldRow>
          <FieldRow>
            {material ? null : unitField('direction')}
            {measureOf(draft).direction === 'up' && counting.length > 0 ? (
              <SelectField
                label={t('form.habit')}
                optionalLabel={t('optionalMark')}
                placeholder={t('form.habitPlaceholder')}
                hint={t('form.habitHelp')}
                labels={{ empty: t('form.habitNone') }}
                value={draft.measure.habit || 'none'}
                onValueChange={(value) => measure({ habit: value === 'none' ? '' : value })}
                options={[
                  { value: 'none', label: t('form.habitNone') },
                  ...counting.map((habit) => ({ value: habit.id, label: habit.title })),
                ]}
              />
            ) : null}
          </FieldRow>
        </>
      )}
      <FormField
        type="multiline"
        rows={2}
        label={t('form.verification')}
        optionalLabel={t('optionalMark')}
        placeholder={t('form.verificationPlaceholder')}
        maxLength={500}
        counterLabel={counterLabel}
        errorMessages={{}}
        value={draft.verification}
        onChange={(event) => change({ verification: event.target.value })}
      />
    </>
  );
}

/** Where it starts and what the person counts on. */
export function AchievableStep({ draft, change }: StepProps) {
  const { t } = useTranslation('vision');
  const counterLabel = useCounter();
  const material = draft.type === 'material';
  const numbers = (
    <MetricNumbers
      metric={measureOf(draft)}
      names={material ? ['start'] : ['start', 'minimum']}
      labels={material ? { start: t('form.savedSoFar') } : {}}
      onChange={(patch) => change({ measure: { ...draft.measure, ...patch }, expected: null })}
    />
  );
  return (
    <>
      {draft.type === 'achievement' ? null : material ? <FieldRow>{numbers}</FieldRow> : numbers}
      <FormField
        type="multiline"
        rows={3}
        label={t('form.resources')}
        optionalLabel={t('optionalMark')}
        placeholder={t('form.resourcesPlaceholder')}
        maxLength={500}
        counterLabel={counterLabel}
        errorMessages={{}}
        value={draft.resources}
        onChange={(event) => change({ resources: event.target.value })}
      />
    </>
  );
}

/** How much it matters next to the others, which its card marks. */
function PriorityField({ draft, change }: StepProps) {
  const { t } = useTranslation('vision');
  const ids = useId();
  const option = (value: ObjectivePriority) => ({ value, label: t(`priority.${value}`) });
  return (
    <Stack gap={2}>
      <Label id={`${ids}-priority`} required>
        {t('form.priority')}
      </Label>
      <SegmentedControl
        aria-labelledby={`${ids}-priority`}
        value={draft.priority}
        onValueChange={(value) => {
          const priority = PRIORITIES.find((item) => item === value);
          if (priority) change({ priority });
        }}
        options={[option('high'), option('normal'), option('low')]}
      />
      <Text variant="caption" tone="muted">
        {t('form.priorityHelp')}
      </Text>
    </Stack>
  );
}

/** Why it matters and how much; a form that edits asks how much next to the deadline. */
export function RelevantStep({ draft, change, editing }: StepProps & { editing: boolean }) {
  const { t } = useTranslation('vision');
  const counterLabel = useCounter();
  return (
    <>
      <FormField
        type="multiline"
        rows={3}
        label={t('form.why')}
        placeholder={t('form.whyPlaceholder')}
        required
        maxLength={500}
        counterLabel={counterLabel}
        errorMessages={{ valueMissing: t('form.whyRequired') }}
        value={draft.why}
        onChange={(event) => change({ why: event.target.value })}
      />
      {editing ? null : <PriorityField draft={draft} change={change} />}
    </>
  );
}

/** The rows of the periods, each one a part or a piece of one. */
const CHECKPOINT_ROWS = ['halves', 'firstQuarters', 'lastQuarters'] as const;

/** By when, and what each half-year and quarter should have reached, already split. */
export function TimeboundStep({
  draft,
  change,
  rules,
  only,
  current,
}: StepProps & {
  rules: ObjectiveRules;
  only: readonly FormPart[];
  /** How much it has now, in whole units, once it exists. */
  current: number | undefined;
}) {
  const { t, i18n } = useTranslation(['vision', 'habitForm']);
  const firstDay = rules.today > `${rules.year}-01-01` ? rules.today : `${rules.year}-01-01`;
  return (
    <>
      {only.includes('deadline') ? (
        <StepDialogFields>
          <FormField
            type="date"
            calendar={{
              labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
              locale: i18n.language,
              today: rules.today,
            }}
            label={t('form.deadline')}
            helper={t('form.deadlineHelper')}
            placeholder={t('form.deadlinePlaceholder')}
            min={firstDay}
            max={`${rules.year}-12-31`}
            outOfRangeReason={t('form.deadlineInvalid')}
            required
            errorMessages={{
              valueMissing: t('form.deadlineInvalid'),
              rangeUnderflow: t('form.deadlineInvalid'),
              rangeOverflow: t('form.deadlineInvalid'),
            }}
            value={draft.deadline}
            onChange={(event) => change({ deadline: event.target.value })}
          />
          <DeadlineCard draft={draft} rules={rules} current={current} />
        </StepDialogFields>
      ) : null}
      {only.includes('priority') ? <PriorityField draft={draft} change={change} /> : null}
      {CHECKPOINT_ROWS.some((row) => only.includes(row)) ? (
        <CheckpointFields draft={draft} change={change} rules={rules} only={only} />
      ) : null}
    </>
  );
}

/** What the deadline means: the days left and, for a measure, how much to do in each period. */
function DeadlineCard({
  draft,
  rules,
  current,
}: {
  draft: ObjectiveDraft;
  rules: ObjectiveRules;
  current: number | undefined;
}) {
  const { t } = useTranslation('vision');
  const { amount } = useVisionText();
  const days = daysTo(draft.deadline, rules);
  const pace = paceOf(draft, rules, current);
  const stored = draftUnit(draft);
  return (
    <Stack role="status">
      <SummaryCard
        icon={CalendarClock}
        tone="sunken"
        title={t('form.deadlineCard.title')}
        value={
          days === undefined
            ? t('form.deadlineCard.none')
            : days === 0
              ? t('form.deadlineCard.today')
              : t('form.deadlineCard.days', { count: days })
        }
        {...(pace
          ? {
              detail: t(`form.pace.${pace.every}`, {
                amount: amount(stored, pace.amount * unitScale(stored)),
              }),
            }
          : {})}
      />
    </Stack>
  );
}

/** Optional: what each half-year and quarter should have reached. */
function CheckpointFields({
  draft,
  change,
  rules,
  only,
}: StepProps & { rules: ObjectiveRules; only: readonly FormPart[] }) {
  const { t } = useTranslation('vision');
  const { amount, periodName } = useVisionText();
  const achievement = draft.type === 'achievement';
  const measure = measureOf(draft);
  const expected = expectedOf(draft, rules);
  const stored = draftUnit(draft);
  // The half-years in the first row and the quarters under them, two by two.
  const rows = CHECKPOINT_ROWS.filter((row) => only.includes(row))
    .map((row) => ({
      row,
      periods: periodsFor(draft, rules).filter(({ number, span }) =>
        span === 'quarter'
          ? row === (number <= 2 ? 'firstQuarters' : 'lastQuarters')
          : row === 'halves',
      ),
    }))
    .filter(({ periods }) => periods.length > 0);
  // Without a date no period is open yet.
  if (rows.length === 0) return null;
  const write = (key: string, value: string) => change({ expected: { ...expected, [key]: value } });
  return (
    <>
      <Text tone="muted">
        {achievement
          ? t('form.checkpointsText')
          : t('form.checkpointsHelp', {
              target: amount(stored, Number(measure.target) * unitScale(stored)),
            })}
      </Text>
      {rows.map(({ row, periods }) => (
        <FieldRow key={row} keepColumns={!achievement}>
          {periods.map((period) => {
            const value = expected[period.key] ?? '';
            const common = {
              label: periodName(period),
              optionalLabel: t('optionalMark'),
              value,
              onChange: (event: { target: { value: string } }) =>
                write(period.key, event.target.value),
            };
            return achievement ? (
              <FormField
                key={period.key}
                {...common}
                placeholder={t('form.expectedTextPlaceholder')}
                maxLength={EXPECTED_TEXT_MAX}
                counterLabel={(count, max) => t('counter', { count, max })}
                errorMessages={{}}
              />
            ) : (
              <FormField
                key={period.key}
                {...common}
                type="number"
                min={0}
                step={1}
                placeholder={t('form.expectedPlaceholder')}
                errorMessages={{ badInput: t('form.expectedInvalid') }}
                error={
                  value.trim() && !isExpectedValid(measure, value)
                    ? t('form.expectedInvalid')
                    : undefined
                }
              />
            );
          })}
        </FieldRow>
      ))}
    </>
  );
}
