import {
  CoinAmount,
  ListRow,
  ListSection,
  type ListSectionHeadingLevel,
  Stack,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { useWallet } from '@/features/gamification/use-wallet';
import { useMetricAmount } from '@/features/goals/goal-metric-format';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { BEHIND_POINTS, isBehind, minimumReached } from '@/features/goals/goal-standing';
import type { Goal, GoalMetric, Subgoal } from '@/features/goals/use-goals';
import { useHabit } from '@/features/habits/use-habits';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';
import { capitalizeFirst } from '@/shared/lib/format';
import { db } from '@/shared/offline/db';

const longDate = { day: 'numeric', month: 'long' } as const;

/** Where the value of a metric comes from; the name of its habit is also read from the device. */
function MetricSource({ metric, divider }: { metric: GoalMetric; divider: boolean }) {
  const { t } = useTranslation('goals');
  const { habit: id, process_source: source } = metric;
  const server = useHabit(id ?? undefined);
  const local = useLiveQuery(async () => (id ? ((await db.habits.get(id)) ?? null) : null), [id]);
  const habit = server.data?.title ?? local?.title;
  const words = () => {
    if (!source) return t('measure.source.manual');
    if (source !== 'habit_compliance' && source !== 'habit_total')
      return t(`measure.source.${source}`);
    return habit ? t(`measure.source.${source}`, { habit }) : t('measure.source.habit');
  };
  return <ListRow as="li" divider={divider} title={metric.title} description={words()} />;
}

/**
 * The metrics of a goal or of one of its parts: the value of each, what it has to reach (one that
 * goes down has to come down to it) and whether it reached its minimum.
 */
export function GoalLevels({
  owner,
  started,
  title,
  footer,
  headingLevel = 'h3',
}: {
  owner: Goal | Subgoal;
  /** Before its first day there is nothing to read yet. */
  started: boolean;
  title: string;
  footer?: string;
  headingLevel?: ListSectionHeadingLevel;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const amountOf = useMetricAmount();
  const active = owner.status === 'active';
  const read = !active || started;
  const levels = (metric: GoalMetric) => {
    const way = metric.direction === 'down' ? 'down' : 'up';
    const value = !read
      ? undefined
      : metric.current_value === null
        ? t('measure.noValue')
        : t(active ? 'measure.current' : 'measure.final', {
            value: amountOf(metric, metric.current_value),
          });
    const words = [
      value,
      t(`measure.minimum.${way}`, { value: amountOf(metric, metric.minimum) }),
      t(`measure.target.${way}`, { value: amountOf(metric, metric.target) }),
    ];
    return capitalizeFirst(words.filter(Boolean).join(' · '), locale);
  };
  return (
    <ListSection title={title} headingLevel={headingLevel} {...(footer ? { footer } : {})}>
      {owner.metrics.map((metric, index) => (
        <ListRow
          key={metric.id}
          as="li"
          divider={index < owner.metrics.length - 1}
          title={metric.title}
          description={levels(metric)}
          {...(read
            ? {
                value: t(
                  `measure.${active ? 'now' : 'ended'}.${metric.reached_minimum ? 'met' : 'missing'}`,
                ),
              }
            : {})}
        />
      ))}
    </ListSection>
  );
}

/**
 * What the info button of a goal explains (flow 14, decisions 1 to 5): what approves it, how its
 * progress is worked out, where each value comes from and what closing it means. Once it is closed,
 * how each metric ended and its coins.
 */
export function GoalMeasureInfo({ goal, today }: { goal: Goal; today: LocalDate }) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const active = goal.status === 'active';
  const wallet = useWallet({ enabled: active });
  const { metrics } = goal;
  const started = goal.period_start <= today;
  const running = active && started && !inClosingWindow(goal, today);
  const count = metrics.length;
  const context = goal.horizon === 'quarterly' ? 'objective' : undefined;
  const date = (value: LocalDate) => formatLocalDate(value, locale, longDate);
  const percent = (value: number) => t('card.percent', { progress: Math.round(value) });

  if (!active)
    return (
      <Stack gap={3}>
        <GoalLevels owner={goal} started={started} title={t('measure.result', { context })} />
        <Text variant="bodySm" tone="muted">
          {t(minimumReached(goal) ? 'detail.approvedBody' : 'detail.failedBody')}
        </Text>
        {goal.coins !== null ? (
          <ListRow
            title={t('detail.coins')}
            trailing={
              <CoinAmount
                amount={goal.coins}
                locale={locale}
                label={t(goal.coins >= 0 ? 'detail.coinsWon' : 'detail.coinsLost', {
                  count: Math.abs(goal.coins),
                })}
              />
            }
          />
        ) : null}
      </Stack>
    );

  // The coins are the server's; without them the rest still explains the goal.
  const coins = wallet.data?.goal_coins[goal.horizon];
  return (
    <Stack gap={3}>
      <GoalLevels owner={goal} started={started} title={t('measure.approval', { context })} />
      <Text variant="bodySm" tone="muted">
        {t('measure.rule', { count })}
      </Text>
      {started ? (
        <ListSection title={t('measure.progress.title')} headingLevel="h3">
          <ListRow
            as="li"
            divider={running}
            title={t('pace.progress')}
            description={t('measure.progress.average', { count })}
            value={percent(goal.progress_pct)}
          />
          {running ? (
            <ListRow
              as="li"
              title={t('pace.expected')}
              description={t('measure.progress.expected')}
              value={percent(goal.expected_pct)}
            />
          ) : null}
        </ListSection>
      ) : null}
      {isBehind(goal, today) ? (
        <Text variant="bodySm" tone="muted">
          {t('measure.progress.behind', { points: BEHIND_POINTS })}
        </Text>
      ) : null}
      <ListSection title={t('measure.source.title')} headingLevel="h3">
        {metrics.map((metric, index) => (
          <MetricSource key={metric.id} metric={metric} divider={index < count - 1} />
        ))}
      </ListSection>
      <ListSection title={t('measure.closing.title')} headingLevel="h3">
        <ListRow as="li" divider title={t('detail.deadline')} value={date(goal.deadline)} />
        <ListRow
          as="li"
          divider={coins !== undefined}
          title={t('measure.closing.window')}
          description={t('measure.closing.windowBody', { date: date(goal.closing_ends_on) })}
        />
        {coins
          ? (['approved', 'failed'] as const).map((result) => (
              <ListRow
                key={result}
                as="li"
                divider={result === 'approved'}
                title={t(`measure.closing.${result}`)}
                trailing={
                  <CoinAmount
                    amount={coins[result]}
                    locale={locale}
                    label={t(`measure.closing.${result}Coins`, { count: Math.abs(coins[result]) })}
                  />
                }
              />
            ))
          : null}
      </ListSection>
    </Stack>
  );
}
