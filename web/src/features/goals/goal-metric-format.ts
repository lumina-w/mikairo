import { useTranslation } from 'react-i18next';
import { moneyScale } from '@/features/savings/savings-text';
import type { GoalMetric } from '@/features/goals/use-goals';

/** What says how a number is written: the unit of a metric or of an objective of the vision. */
type Measured = { unit: GoalMetric['unit'] | null; currency: GoalMetric['currency'] };

/** What one unit is stored as: money in US dollars is stored in cents, the rest as it is written. */
export const unitScale = ({ currency, unit }: Measured) =>
  unit === 'money' ? moneyScale(currency ?? 'cop') : 1;

/** How a metric's numbers are written: a percentage, money or a plain number with its unit. */
export function metricFormat(metric: Measured): Intl.NumberFormatOptions | undefined {
  if (metric.unit === 'percent') return { style: 'unit', unit: 'percent' };
  if (metric.unit === 'money')
    return {
      style: 'currency',
      currency: (metric.currency ?? 'cop').toUpperCase(),
      // Pesos have no cents; dollars show them only when there are some.
      ...(metric.currency === 'usd'
        ? { trailingZeroDisplay: 'stripIfInteger' as const }
        : { maximumFractionDigits: 0 }),
    };
  return undefined;
}

export function useUnitLabel() {
  const { t } = useTranslation('goals');
  return (metric: Measured) =>
    metric.unit === null ||
    metric.unit === 'percent' ||
    metric.unit === 'money' ||
    metric.unit === 'yes_no'
      ? undefined
      : t(`form.units.${metric.unit}`).toLowerCase();
}

/** An amount of a metric with its unit, such as "12 pages", in the person's language. */
export function useMetricAmount() {
  const { i18n } = useTranslation('goals');
  const unitOf = useUnitLabel();
  return (metric: Measured, value: number) => {
    const unit = unitOf(metric);
    const number = new Intl.NumberFormat(i18n.language, metricFormat(metric));
    return `${number.format(value / unitScale(metric))}${unit ? ` ${unit}` : ''}`;
  };
}

/** The props of MetricRow every view of a metric shares: values, marks and words. */
export function useMetricRowProps() {
  const { t, i18n } = useTranslation('goals');
  const unitOf = useUnitLabel();
  const amountOf = useMetricAmount();
  return (metric: GoalMetric, habitTitle?: string) => {
    const locale = i18n.language;
    const unit = unitOf(metric);
    const scale = unitScale(metric);
    const format = (value: number) => amountOf(metric, value);
    const outcome = metric.kind === 'outcome';
    const source = metric.process_source ? t(`form.sources.${metric.process_source}`) : '';
    return {
      title: metric.title,
      locale,
      unit,
      numberFormat: metricFormat(metric),
      minimum: metric.minimum / scale,
      target: metric.target / scale,
      progress: metric.progress_pct,
      progressText: t('detail.metric.progress', {
        value:
          metric.current_value === null ? t('detail.metric.noValue') : format(metric.current_value),
        progress: Math.round(metric.progress_pct),
        target: format(metric.target),
      }),
      labels: {
        minimum: t('detail.metric.minimum'),
        target: t('detail.metric.target'),
        ...(outcome ? { start: t('detail.metric.start') } : {}),
      },
      ...(outcome && metric.start_value !== null ? { start: metric.start_value / scale } : {}),
      ...(outcome
        ? {}
        : {
            description: habitTitle
              ? t('detail.metric.processHabit', { source, habit: habitTitle })
              : t('detail.metric.process', { source }),
          }),
      ...(metric.reached_target
        ? { reached: 'target' as const, reachedLabel: t('detail.metric.reachedTarget') }
        : metric.reached_minimum
          ? { reached: 'minimum' as const, reachedLabel: t('detail.metric.reachedMinimum') }
          : { reached: 'none' as const }),
      ...(metric.current_value === null
        ? { value: null, noValueLabel: t('detail.metric.noValue') }
        : { value: metric.current_value / scale }),
    };
  };
}
