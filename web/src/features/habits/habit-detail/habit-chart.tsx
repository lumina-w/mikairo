import { TrendLine, type TrendLineGuide } from '@mikairo/ui';
import { useTranslation } from 'react-i18next';
import { type HabitPeriod, roundScale } from '@/features/habits/habit-detail/habit-periods';
import { type Measured, usePeriodText } from '@/features/habits/habit-detail/use-period-text';
import type { Habit } from '@/features/habits/use-habits';
import { moneyFactor } from '@/features/onboarding/first-habit';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import type { LocalDate } from '@/shared/lib/dates';

/** The period names that fit under the chart, on a phone and from a tablet on. */
const LABELS = { phone: 4, wide: 10 } as const;
/** From here the axis says "200 mil" instead of "200.000", which takes the width of a phone. */
const COMPACT_FROM = 100_000;

export type Charted = Measured & Pick<Habit, 'frequency' | 'minimum' | 'target'>;

/** What was logged in each period, with its rules on the axis when they are for one period. */
export function HabitChart({
  habit,
  periods,
  today,
}: {
  habit: Charted;
  /** The oldest first. */
  periods: readonly HabitPeriod[];
  today: LocalDate;
}) {
  const { t, i18n } = useTranslation(['habitDetail', 'habitForm']);
  const phone = useMediaQuery(PHONE_QUERY);
  const text = usePeriodText(habit, today);
  const factor = habit.unit === 'money' ? moneyFactor(habit.unit, habit.currency ?? 'cop') : 1;
  const quit = habit.kind === 'negative';

  type Rule = 'minimum' | 'limit' | 'target' | 'ideal';
  const guide = (rule: Rule, value: number): TrendLineGuide => ({
    label: t(`habitForm:create.measure.${rule}`),
    text: text.amount(value),
    value: value / factor,
    onAxis: true,
  });
  const guides =
    habit.frequency === 'daily' && habit.unit !== 'yes_no'
      ? [
          guide(quit ? 'limit' : 'minimum', habit.minimum),
          ...(habit.target === habit.minimum
            ? []
            : [guide(quit ? 'ideal' : 'target', habit.target)]),
        ]
      : [];
  const marks = roundScale(
    Math.max(...periods.map(({ total }) => total / factor), ...guides.map(({ value }) => value), 0),
  );
  const top = marks.at(-1) ?? 1;
  const axis = new Intl.NumberFormat(
    i18n.language,
    top >= COMPACT_FROM ? { notation: 'compact', maximumFractionDigits: 1 } : {},
  );

  return (
    <TrendLine
      label={t('progress.chart.title')}
      tableHeaders={{ period: t('page.trendPeriod'), value: t('page.trendValue') }}
      labelEvery={Math.max(1, Math.ceil(periods.length / (phone ? LABELS.phone : LABELS.wide)))}
      max={top}
      scale={marks.map((value) => ({ value, label: axis.format(value) }))}
      guides={guides}
      points={periods.map((period, index) => {
        const before = periods[index - 1];
        const amount = [
          text.amount(period.total),
          ...(period.extra !== null && habit.extra_unit
            ? [text.amount(period.extra, habit.extra_unit)]
            : []),
        ].join(' · ');
        const result = text.mark(period).label;
        return {
          label: text.shortName(period),
          value: period.total / factor,
          open: period.open,
          text: `${amount}, ${result}`,
          detail: {
            title: text.name(period),
            lines: [
              amount,
              period.open ? t('progress.chart.running') : result,
              ...(period.frozen ? [t('page.freeze')] : []),
              // A period that still runs is not comparable with a whole one.
              ...(before && !period.open ? [text.change(period.total - before.total)] : []),
            ],
          },
        };
      })}
    />
  );
}
