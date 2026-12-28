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
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { type MetricDraft, newMetric } from '@/features/goals/goal-draft';
import { MetricNumbers, OutcomeUnit } from '@/features/goals/metric-editor';
import {
  EXPECTED_TEXT_MAX,
  expectedOf,
  isExpectedValid,
  measureOf,
  OBJECTIVE_TYPES,
  type ObjectiveDraft,
  type ObjectivePriority,
  type ObjectiveProblem,
  type ObjectiveRules,
  type ObjectiveType,
  periodsFor,
  PRIORITIES,
} from '@/features/vision/objective-draft';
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

/** Step 1: the area and, while it is created, the type, which decides how it is measured. */
export function PlaceStep({ draft, change, editing }: StepProps & { editing: boolean }) {
  const { t } = useTranslation('vision');
  const { areas } = useVisionAreas();
  return (
    <>
      <StepDialogFields>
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
      {editing ? (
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
    </>
  );
}

/** Step 2: what it is, by when and how much it matters. */
export function ObjectiveStepFields({
  draft,
  change,
  problems,
  rules,
}: StepProps & { problems: readonly ObjectiveProblem[]; rules: ObjectiveRules }) {
  const { t, i18n } = useTranslation(['vision', 'habitForm']);
  const ids = useId();
  const option = (value: ObjectivePriority) => ({ value, label: t(`priority.${value}`) });
  const counterLabel = (count: number, max: number) => t('counter', { count, max });
  const lastDay = `${rules.year}-12-31`;
  const firstDay = rules.today > `${rules.year}-01-01` ? rules.today : `${rules.year}-01-01`;
  return (
    <>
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
          max={lastDay}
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

/** Step 3: why it matters and, when it helps, how the person will know. */
export function ReasonStep({ draft, change }: StepProps) {
  const { t } = useTranslation('vision');
  const counterLabel = (count: number, max: number) => t('counter', { count, max });
  return (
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
      <FormField
        type="multiline"
        rows={3}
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
  );
}

/** Step 4: the price of something bought, or the unit and the numbers of anything else. */
export function MeasureStep({
  draft,
  change,
  habits,
}: StepProps & {
  /** The active habits, of which those that count the same unit can feed the objective. */
  habits: readonly { id: string; title: string; unit: string }[];
}) {
  const { t } = useTranslation('vision');
  const material = draft.type === 'material';
  const measure = (patch: Partial<MetricDraft>) =>
    change({ measure: { ...draft.measure, ...patch }, expected: null });
  const counting = habits.filter((habit) => habit.unit === measureOf(draft).unit);
  return (
    <>
      <StepDialogFields keepColumns={!material}>
        {material ? (
          <FormField
            label={t('form.itemModel')}
            placeholder={t('form.itemModelPlaceholder')}
            helper={t('optional')}
            maxLength={120}
            counterLabel={(count, max) => t('counter', { count, max })}
            errorMessages={{}}
            value={draft.itemModel}
            onChange={(event) => change({ itemModel: event.target.value })}
          />
        ) : (
          <OutcomeUnit
            metric={draft.measure}
            // A habit counts one unit, upwards: another measure lets it go.
            onChange={(patch) => measure({ ...patch, habit: '' })}
          />
        )}
      </StepDialogFields>
      <MetricNumbers
        metric={measureOf(draft)}
        names={material ? ['target', 'start'] : ['start', 'minimum', 'target']}
        {...(material ? { labels: { target: t('form.price'), start: t('form.savedSoFar') } } : {})}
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
  );
}

/** Step 5, optional: what each half-year and quarter should have reached. */
export function CheckpointsStep({ draft, change, rules }: StepProps & { rules: ObjectiveRules }) {
  const { t } = useTranslation('vision');
  const { amount, periodName } = useVisionText();
  const achievement = draft.type === 'achievement';
  const measure = measureOf(draft);
  const expected = expectedOf(draft, rules);
  // The half-years in the first row and the quarters under them.
  const periods = periodsFor(draft, rules).sort((a, b) => a.span.localeCompare(b.span));
  const write = (key: string, value: string) => change({ expected: { ...expected, [key]: value } });
  return (
    <>
      <Text tone="muted">
        {achievement
          ? t('form.checkpointsText')
          : t('form.checkpointsHelp', {
              target: amount(
                { unit: measure.unit || null, currency: 'cop' },
                Number(measure.target),
              ),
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
