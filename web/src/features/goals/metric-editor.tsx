import {
  FieldMessage,
  FormField,
  Label,
  SegmentedControl,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type Currency,
  METRIC_UNITS,
  type MetricDraft,
  ORDER_COPY,
  measureOfMetric,
  metricProblems,
  OWN_SOURCES,
  PROCESS_SOURCES,
} from '@/features/goals/goal-draft';

/** A habit of the goal that a process can follow, with the currency of one that counts money. */
export interface LinkedHabit {
  id: string;
  title: string;
  currency: Currency | null;
}

/** A library control named by a visible label above it. */
export function Labeled({
  id,
  label,
  required = false,
  children,
}: {
  id: string;
  label: string;
  /** Marks the label with the asterisk, in a form that marks every field. */
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <Stack gap={2}>
      {required ? (
        <Label id={id} required>
          {label}
        </Label>
      ) : (
        <Text as="p" id={id} variant="label">
          {label}
        </Text>
      )}
      {children}
    </Stack>
  );
}

/** The currency of the price of an objective that is bought. */
export function CurrencyField({
  value,
  required = false,
  onChange,
}: {
  value: Currency;
  required?: boolean;
  onChange: (currency: Currency) => void;
}) {
  const { t } = useTranslation('goals');
  const id = useId();
  return (
    <Labeled id={id} label={t('form.currency')} required={required}>
      <SegmentedControl
        aria-labelledby={id}
        value={value}
        onValueChange={(next) => onChange(next === 'usd' ? 'usd' : 'cop')}
        options={[
          { value: 'cop', label: 'COP' },
          { value: 'usd', label: 'USD' },
        ]}
      />
    </Labeled>
  );
}

type NumberName = 'start' | 'minimum' | 'target';

/** The numbers of a metric in a row, with what is wrong between them under it. */
export function MetricNumbers({
  metric,
  names,
  labels = {},
  onChange,
}: {
  metric: MetricDraft;
  names: readonly NumberName[];
  /** Other words for a number, such as "Price" for the target of an objective that is bought. */
  labels?: Partial<Record<NumberName, string>>;
  onChange: (patch: Partial<MetricDraft>) => void;
}) {
  const { t } = useTranslation('goals');
  const problems = metricProblems(metric);
  // A process has no currency to choose: its amounts say the one they are in.
  const currency = metric.kind === 'process' ? measureOfMetric(metric).currency : null;
  // Both compare the numbers, so they show at once, only after every number is in.
  const order = problems.includes('order')
    ? t(ORDER_COPY[metric.kind === 'outcome' ? metric.direction : 'process'])
    : problems.includes('percent')
      ? t('form.percentMax')
      : undefined;
  const fields = names.map((name) => (
    <FormField
      key={name}
      type="number"
      min={0}
      step={1}
      label={`${labels[name] ?? t(`form.${name}`)}${currency ? ` (${currency.toUpperCase()})` : ''}`}
      placeholder={t('form.numberPlaceholder')}
      required
      errorMessages={{
        valueMissing: t('form.numberMissing'),
        rangeUnderflow: t('form.numberInvalid'),
        stepMismatch: t('form.numberInvalid'),
        badInput: t('form.numberInvalid'),
      }}
      value={metric[name]}
      onChange={(event) => onChange({ [name]: event.target.value })}
    />
  ));
  return (
    <Stack gap={1}>
      {/* A number alone takes the width it is given; the caller pairs it with another field. */}
      {fields.length === 1 ? (
        fields
      ) : (
        <StepDialogFields columns={fields.length === 3 ? 3 : 2} keepColumns>
          {fields}
        </StepDialogFields>
      )}
      {order ? <FieldMessage tone="error">{order}</FieldMessage> : null}
    </Stack>
  );
}

/** Each currency is one more unit in the list, which keeps the form in one screen. */
const MONEY_USD = 'money-usd';

/** The unit of an outcome and whether it goes up or down, both or the one of `only`. */
export function OutcomeUnit({
  metric,
  only,
  required = false,
  onChange,
}: {
  metric: MetricDraft;
  only?: 'unit' | 'direction';
  /** Marks the direction too, in a form that marks every field. */
  required?: boolean;
  onChange: (patch: Partial<MetricDraft>) => void;
}) {
  const { t } = useTranslation('goals');
  const ids = useId();
  return (
    <>
      {only === 'direction' ? null : (
        <SelectField
          label={t('form.unit')}
          placeholder={t('form.unitPlaceholder')}
          labels={{ empty: t('form.selectEmpty') }}
          required
          value={
            metric.unit === 'money' && metric.currency === 'usd'
              ? MONEY_USD
              : metric.unit || undefined
          }
          onValueChange={(value) =>
            onChange(
              value === MONEY_USD
                ? { unit: 'money', currency: 'usd' }
                : { unit: METRIC_UNITS.find((unit) => unit === value) ?? '', currency: 'cop' },
            )
          }
          options={METRIC_UNITS.flatMap((unit) => {
            const label = t(`form.units.${unit}`);
            return unit === 'money'
              ? [
                  { value: unit, label: `${label} (COP)` },
                  { value: MONEY_USD, label: `${label} (USD)` },
                ]
              : [{ value: unit, label }];
          })}
        />
      )}
      {only === 'unit' ? null : (
        <Labeled id={`${ids}-direction`} label={t('form.direction')} required={required}>
          <SegmentedControl
            aria-labelledby={`${ids}-direction`}
            value={metric.direction}
            onValueChange={(value) => onChange({ direction: value === 'down' ? 'down' : 'up' })}
            options={[
              { value: 'up', label: t('form.up') },
              { value: 'down', label: t('form.down') },
            ]}
          />
        </Labeled>
      )}
    </>
  );
}

/**
 * One metric of a goal (flow 13, step 5): an outcome the person reads (title, unit, direction,
 * start, minimum, target) or a process the app computes from a linked habit or the calendar plan.
 */
export function MetricEditor({
  metric,
  habits,
  planAvailable,
  tasksAvailable,
  savingsAvailable,
  savingsCurrency,
  onChange,
}: {
  metric: MetricDraft;
  /** The habits linked in the form, the only ones a process metric can follow (decision 4). */
  habits: readonly LinkedHabit[];
  /** Whether a calendar habit is linked, so the plan progress source is offered (flow 15, decision 5). */
  planAvailable: boolean;
  /** Whether the goal has a task list; a sub-goal has none (flow 22, decision 2). */
  tasksAvailable: boolean;
  /** Whether the goal comes from an objective with savings plans (flow 24, decision 9). */
  savingsAvailable: boolean;
  /** The currency those savings are in. */
  savingsCurrency: Currency;
  onChange: (patch: Partial<MetricDraft>) => void;
}) {
  const { t } = useTranslation('goals');
  const ids = useId();
  const outcome = metric.kind === 'outcome';
  const currencyOf = (id: string) => habits.find((habit) => habit.id === id)?.currency ?? 'cop';
  const selectLabels = { empty: t('form.selectEmpty') };

  return (
    <Stack gap={4}>
      <StepDialogFields>
        <Labeled id={`${ids}-kind`} label={t('form.kind')} required>
          <SegmentedControl
            aria-labelledby={`${ids}-kind`}
            value={metric.kind}
            onValueChange={(value) =>
              onChange({ kind: value === 'process' ? 'process' : 'outcome' })
            }
            options={[
              { value: 'outcome', label: t('form.kindOutcome') },
              { value: 'process', label: t('form.kindProcess') },
            ]}
          />
        </Labeled>
        <FormField
          label={t('form.metricTitle')}
          placeholder={t('form.metricTitlePlaceholder')}
          required
          maxLength={80}
          counterLabel={(count, max) => t('form.counter', { count, max })}
          errorMessages={{ valueMissing: t('form.metricTitleRequired') }}
          value={metric.title}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </StepDialogFields>
      <StepDialogFields keepColumns>
        {outcome ? (
          <OutcomeUnit metric={metric} required onChange={onChange} />
        ) : (
          <>
            <SelectField
              label={t('form.source')}
              placeholder={t('form.sourcePlaceholder')}
              labels={selectLabels}
              required
              value={metric.source || undefined}
              onValueChange={(value) =>
                onChange({
                  source: PROCESS_SOURCES.find((source) => source === value) ?? '',
                  currency: value === 'savings_total' ? savingsCurrency : currencyOf(metric.habit),
                })
              }
              options={PROCESS_SOURCES.filter(
                (source) =>
                  (planAvailable || source !== 'plan_progress') &&
                  (tasksAvailable || source !== 'task_progress') &&
                  (savingsAvailable || source !== 'savings_total'),
              ).map((source) => ({
                value: source,
                label: t(`form.sources.${source}`),
              }))}
            />
            {metric.source && !OWN_SOURCES.includes(metric.source) ? (
              <SelectField
                label={t('form.habit')}
                placeholder={t('form.habitPlaceholder')}
                labels={selectLabels}
                required
                value={metric.habit || undefined}
                onValueChange={(value) => onChange({ habit: value, currency: currencyOf(value) })}
                options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
              />
            ) : null}
          </>
        )}
      </StepDialogFields>
      <MetricNumbers
        metric={metric}
        names={outcome ? ['start', 'minimum', 'target'] : ['minimum', 'target']}
        onChange={onChange}
      />
    </Stack>
  );
}
