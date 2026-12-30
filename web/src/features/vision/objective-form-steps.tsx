import {
  FormField,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { Dumbbell, Flag, Gift, type LucideIcon, TrendingUp } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { type Currency, type MetricDraft, newMetric } from '@/features/goals/goal-draft';
import { CurrencyField, MetricNumbers, OutcomeUnit } from '@/features/goals/metric-editor';
import {
  EXPECTED_TEXT_MAX,
  expectedOf,
  draftUnit,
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
import { formatLocalDate } from '@/shared/lib/dates';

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

/** The parts of the first step (title and area, type, model and images) and of the last one. */
export type FormPart =
  'what' | 'type' | 'extras' | 'deadline' | 'halves' | 'firstQuarters' | 'lastQuarters';

/** What exactly the person wants: its title, area and type, the model of something bought, images. */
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
  /** The images, while it is created; later they are in its page. */
  children: ReactNode;
}) {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  const counterLabel = useCounter();
  return (
    <>
      {only.includes('what') ? (
        <StepDialogFields>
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
          <SelectField
            label={t('form.area')}
            placeholder={t('form.areaPlaceholder')}
            labels={{ empty: t('form.areaEmpty') }}
            required
            value={draft.area || undefined}
            onValueChange={(area) => change({ area })}
            options={areas.map(({ key, name }) => ({ value: key, label: name }))}
          />
        </StepDialogFields>
      ) : null}
      {!only.includes('type') ? null : editing ? (
        <Text tone="muted">
          {t('form.typeFixed', { type: draft.type ? t(`type.${draft.type}`) : '' })}
        </Text>
      ) : (
        <RadioCardGroup
          legend={t('form.type')}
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
      {only.includes('extras') && draft.type === 'material' ? (
        <StepDialogFields>
          <FormField
            label={t('form.itemModel')}
            placeholder={t('form.itemModelPlaceholder')}
            helper={t('optional')}
            maxLength={120}
            counterLabel={counterLabel}
            errorMessages={{}}
            value={draft.itemModel}
            onChange={(event) => change({ itemModel: event.target.value })}
          />
        </StepDialogFields>
      ) : null}
      {only.includes('extras') ? children : null}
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
  return (
    <>
      {draft.type === 'achievement' ? null : (
        <>
          {material ? (
            <CurrencyField
              value={draft.measure.currency}
              onChange={(next) => measure({ currency: next, habit: '' })}
            />
          ) : (
            <StepDialogFields keepColumns>
              <OutcomeUnit
                metric={draft.measure}
                // A habit counts one unit, upwards: another measure lets it go.
                onChange={(patch) => measure({ ...patch, habit: '' })}
              />
            </StepDialogFields>
          )}
          <MetricNumbers
            metric={measureOf(draft)}
            names={['target']}
            labels={material ? { target: t('form.price') } : {}}
            onChange={measure}
          />
          {measureOf(draft).direction === 'up' && counting.length > 0 ? (
            <SelectField
              label={t('form.habit')}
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
        </>
      )}
      <StepDialogFields>
        <FormField
          type="multiline"
          rows={2}
          label={t('form.verification')}
          placeholder={t('form.verificationPlaceholder')}
          helper={t('optional')}
          maxLength={500}
          counterLabel={counterLabel}
          errorMessages={{}}
          value={draft.verification}
          onChange={(event) => change({ verification: event.target.value })}
        />
      </StepDialogFields>
    </>
  );
}

/** Where it starts, what the person counts on and the pace it takes from there. */
export function AchievableStep({ draft, change, rules }: StepProps & { rules: ObjectiveRules }) {
  const { t, i18n } = useTranslation('vision');
  const { amount } = useVisionText();
  const counterLabel = useCounter();
  const material = draft.type === 'material';
  const measure = measureOf(draft);
  const pace = paceOf(draft, rules);
  const stored = draftUnit(draft);
  return (
    <>
      {draft.type === 'achievement' ? null : (
        <MetricNumbers
          metric={measure}
          names={material ? ['start'] : ['start', 'minimum']}
          labels={material ? { start: t('form.savedSoFar') } : {}}
          onChange={(patch) => change({ measure: { ...draft.measure, ...patch }, expected: null })}
        />
      )}
      {pace ? (
        <Text role="status">
          {t(`form.pace.${pace.every}`, {
            amount: amount(stored, pace.amount * unitScale(stored)),
            date: formatLocalDate(draft.deadline, i18n.language, {
              day: 'numeric',
              month: 'long',
            }),
          })}
        </Text>
      ) : null}
      <StepDialogFields>
        <FormField
          type="multiline"
          rows={3}
          label={t('form.resources')}
          placeholder={t('form.resourcesPlaceholder')}
          helper={t('optional')}
          maxLength={500}
          counterLabel={counterLabel}
          errorMessages={{}}
          value={draft.resources}
          onChange={(event) => change({ resources: event.target.value })}
        />
      </StepDialogFields>
    </>
  );
}

/** Why it matters and how much, which sets the size of its card. */
export function RelevantStep({ draft, change }: StepProps) {
  const { t } = useTranslation('vision');
  const ids = useId();
  const counterLabel = useCounter();
  const option = (value: ObjectivePriority) => ({ value, label: t(`priority.${value}`) });
  return (
    <>
      <StepDialogFields>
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
      </StepDialogFields>
      <Stack gap={2}>
        <Text as="p" id={`${ids}-priority`} variant="label">
          {t('form.priority')}
        </Text>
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
    </>
  );
}

/** By when, and what each half-year and quarter should have reached, already split. */
export function TimeboundStep({
  draft,
  change,
  rules,
  only,
}: StepProps & { rules: ObjectiveRules; only: readonly FormPart[] }) {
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
        </StepDialogFields>
      ) : (
        <CheckpointFields draft={draft} change={change} rules={rules} only={only} />
      )}
    </>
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
  // The half-years in the first row and the quarters under them.
  const periods = periodsFor(draft, rules)
    .filter(({ number, span }) => {
      if (span !== 'quarter') return only.includes('halves');
      return only.includes(number <= 2 ? 'firstQuarters' : 'lastQuarters');
    })
    .sort((a, b) => a.span.localeCompare(b.span));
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
      <StepDialogFields keepColumns={!achievement}>
        {periods.map((period) => {
          const value = expected[period.key] ?? '';
          const common = {
            label: periodName(period),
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
      </StepDialogFields>
    </>
  );
}
