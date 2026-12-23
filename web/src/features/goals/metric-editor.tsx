import { Button, FormField, SegmentedControl, SelectField, Stack, Text } from '@mikairo/ui';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  METRIC_UNITS,
  type MetricDraft,
  type MetricProblem,
  PROCESS_SOURCES,
} from '@/features/goals/goal-draft';

/** A library control named by a visible label above it. */
function Labeled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <Stack gap={2}>
      <Text as="p" id={id} variant="label">
        {label}
      </Text>
      {children}
    </Stack>
  );
}

/**
 * One metric of a goal (flow 13, step 5): an outcome the person reads (title, unit, direction,
 * start, minimum, target) or a process the app computes from a linked habit or the calendar plan.
 */
export function MetricEditor({
  index,
  metric,
  habits,
  planAvailable,
  problems,
  removable,
  onChange,
  onRemove,
}: {
  index: number;
  metric: MetricDraft;
  /** The habits linked in the form, the only ones a process metric can follow (decision 4). */
  habits: readonly { id: string; title: string }[];
  /** Whether a calendar habit is linked, so the plan progress source is offered (flow 15, decision 5). */
  planAvailable: boolean;
  /** What to flag, once the person tried to save. */
  problems: readonly MetricProblem[];
  removable: boolean;
  onChange: (patch: Partial<MetricDraft>) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation('goals');
  const ids = useId();
  const outcome = metric.kind === 'outcome';
  const has = (problem: MetricProblem) => problems.includes(problem);
  const order = has('order')
    ? t(outcome && metric.direction === 'down' ? 'form.orderDown' : 'form.orderUp')
    : has('percent')
      ? t('form.percentMax')
      : undefined;
  const number = (field: 'start' | 'minimum' | 'target', error?: string) => (
    <FormField
      type="number"
      min={0}
      step={1}
      label={t(`form.${field}`)}
      placeholder={t('form.numberPlaceholder')}
      required
      errorMessages={{
        valueMissing: t('form.numberInvalid'),
        rangeUnderflow: t('form.numberInvalid'),
        stepMismatch: t('form.numberInvalid'),
        badInput: t('form.numberInvalid'),
      }}
      error={has(field) ? t('form.numberInvalid') : error}
      value={metric[field]}
      onChange={(event) => onChange({ [field]: event.target.value })}
    />
  );
  const selectLabels = { empty: t('form.selectEmpty') };

  return (
    <Stack as="section" gap={4}>
      <Stack direction="horizontal" gap={2} justify="between" align="center">
        <Text as="h3" variant="heading3">
          {t('form.metricN', { n: index + 1 })}
        </Text>
        {removable ? (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            {t('form.removeMetric')}
          </Button>
        ) : null}
      </Stack>
      <Labeled id={`${ids}-kind`} label={t('form.kind')}>
        <SegmentedControl
          aria-labelledby={`${ids}-kind`}
          value={metric.kind}
          onValueChange={(value) => onChange({ kind: value === 'process' ? 'process' : 'outcome' })}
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
        error={has('title') ? t('form.metricTitleRequired') : undefined}
        value={metric.title}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      {outcome ? (
        <>
          <SelectField
            label={t('form.unit')}
            placeholder={t('form.unitPlaceholder')}
            labels={selectLabels}
            required
            error={has('unit') ? t('form.unitPlaceholder') : undefined}
            value={metric.unit || undefined}
            onValueChange={(value) =>
              onChange({ unit: METRIC_UNITS.find((unit) => unit === value) ?? '' })
            }
            options={METRIC_UNITS.map((unit) => ({ value: unit, label: t(`form.units.${unit}`) }))}
          />
          <Labeled id={`${ids}-direction`} label={t('form.direction')}>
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
          {number('start')}
        </>
      ) : (
        <>
          <SelectField
            label={t('form.source')}
            placeholder={t('form.sourcePlaceholder')}
            labels={selectLabels}
            required
            error={has('source') ? t('form.sourceRequired') : undefined}
            value={metric.source || undefined}
            onValueChange={(value) =>
              onChange({ source: PROCESS_SOURCES.find((source) => source === value) ?? '' })
            }
            options={PROCESS_SOURCES.filter(
              (source) => planAvailable || source !== 'plan_progress',
            ).map((source) => ({
              value: source,
              label: t(`form.sources.${source}`),
            }))}
          />
          {metric.source && metric.source !== 'plan_progress' ? (
            <SelectField
              label={t('form.habit')}
              placeholder={t('form.habitPlaceholder')}
              labels={selectLabels}
              required
              error={has('habit') ? t('form.habitRequired') : undefined}
              value={metric.habit || undefined}
              onValueChange={(value) => onChange({ habit: value })}
              options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
            />
          ) : null}
        </>
      )}
      {number('minimum')}
      {number('target', order)}
    </Stack>
  );
}
