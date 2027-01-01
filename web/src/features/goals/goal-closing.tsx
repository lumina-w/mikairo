import {
  Banner,
  Button,
  CheckboxGroup,
  CoinAmount,
  GoalPaceRow,
  Link,
  MetricRow,
  Stack,
  Text,
} from '@mikairo/ui';
import { ShoppingBag } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router';
import { GoalLevels } from '@/features/goals/goal-measure-info';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import { GoalFigures } from '@/features/goals/goal-overview';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { archivableHabits, minimumReached } from '@/features/goals/goal-standing';
import { type Goal, type Subgoal, useGoalLocks } from '@/features/goals/use-goals';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

const longDate = { day: 'numeric', month: 'long' } as const;

/** The final value of each metric of a closed goal or part against its minimum and target. */
function Results({
  owner,
  habitTitles,
}: {
  owner: Goal | Subgoal;
  habitTitles: ReadonlyMap<string, string>;
}) {
  const rowProps = useMetricRowProps();
  return (
    <Stack as="ul" gap={4} columns={2}>
      {owner.metrics.map((metric) => (
        <MetricRow
          key={metric.id}
          as="li"
          closed
          {...rowProps(metric, metric.habit ? habitTitles.get(metric.habit) : undefined)}
        />
      ))}
    </Stack>
  );
}

/** What each metric has now against its minimum: how the goal would end if it closed today. */
function IfClosedToday({ goal }: { goal: Goal }) {
  const { t } = useTranslation('goals');
  return (
    <>
      <GoalLevels
        owner={goal}
        started
        headingLevel="h2"
        title={t('detail.ifClosed')}
        footer={t('measure.rule', { count: goal.metrics.length })}
      />
      {goal.subgoals.map((sub) => (
        <GoalLevels key={sub.id} owner={sub} started title={sub.title} />
      ))}
    </>
  );
}

function PartResults({
  goal,
  habitTitles,
}: {
  goal: Goal;
  habitTitles: ReadonlyMap<string, string>;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  if (goal.subgoals.length === 0) return null;
  return (
    <Stack as="section" gap={4} aria-labelledby="goal-part-results">
      <Text as="h2" id="goal-part-results" variant="heading3">
        {t('detail.subgoals')}
      </Text>
      {goal.subgoals.map((sub) => (
        <Stack key={sub.id} gap={3}>
          <GoalPaceRow
            title={sub.title}
            horizonLabel={t(`horizonGoal.${goal.horizon}`)}
            progress={sub.progress_pct}
            expected={sub.expected_pct}
            minimumReached={minimumReached(sub)}
            status={sub.status}
            statusLabel={t(`status.${sub.status}`)}
            labels={{ progress: t('pace.progress'), expected: t('pace.expected') }}
            progressText={(progress, expected) => t('pace.text', { progress, expected })}
            locale={locale}
          />
          {sub.coins !== null ? (
            <CoinAmount
              amount={sub.coins}
              locale={locale}
              label={t(sub.coins >= 0 ? 'detail.coinsWon' : 'detail.coinsLost', {
                count: Math.abs(sub.coins),
              })}
            />
          ) : null}
          <Results owner={sub} habitTitles={habitTitles} />
        </Stack>
      ))}
    </Stack>
  );
}

/** What comes after the close; its button is in the title line of the page. */
function NextStep({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Stack as="section" gap={3} aria-labelledby={id}>
      <Text as="h2" id={id} variant="heading3">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/**
 * The Closing tab (flow 14, steps 4 to 7): how the goal would end today while it is open, its
 * result with its coins once it is closed and what comes next. Closing, archiving, rescheduling and
 * restoring are in the title line of the page.
 */
export function GoalClosing({
  goal,
  today,
  online,
  habitTitles,
  chosen,
  onChoose,
}: {
  goal: Goal;
  today: LocalDate;
  online: boolean;
  habitTitles: ReadonlyMap<string, string>;
  /** The habits to archive with the goal. */
  chosen: string[];
  onChoose: (habits: string[]) => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const navigate = useNavigate();
  const ids = useId();
  const locks = useGoalLocks(online);
  const date = (value: string) => formatLocalDate(value, i18n.language, longDate);

  if (goal.status === 'active')
    return (
      <Stack gap={6}>
        {inClosingWindow(goal, today) ? (
          <Banner
            tone="warning"
            title={t('detail.windowTitle')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {t('detail.windowBody', { ends: date(goal.closing_ends_on) })}
          </Banner>
        ) : (
          <Text>
            {t('detail.closingSoon', {
              deadline: date(goal.deadline),
              ends: date(goal.closing_ends_on),
            })}
          </Text>
        )}
        {goal.first_day <= today ? <IfClosedToday goal={goal} /> : null}
      </Stack>
    );

  const approved = goal.status === 'approved';
  const failed = goal.status === 'failed';
  const locked = locks.data?.some((lock) => lock.horizon === goal.horizon) ?? false;
  const linked = archivableHabits(goal);

  return (
    <Stack gap={6}>
      {approved || failed ? (
        <Banner
          tone={approved ? 'success' : 'error'}
          title={t(approved ? 'detail.approvedTitle' : 'detail.failedTitle')}
          dismissLabel={t('dismiss')}
          action={
            failed && locked ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={ShoppingBag}
                onClick={() => void navigate('/shop')}
              >
                {t('locked.shop')}
              </Button>
            ) : null
          }
        >
          {failed && locked
            ? t('detail.lockedBody', { goals: t(`locked.goals.${goal.horizon}`) })
            : t(approved ? 'detail.approvedBody' : 'detail.failedBody')}
        </Banner>
      ) : null}
      <GoalFigures goal={goal} today={today} />
      <Stack as="section" gap={4} aria-labelledby={`${ids}-results`}>
        <Text as="h2" id={`${ids}-results`} variant="heading3">
          {t('detail.results')}
        </Text>
        <Results owner={goal} habitTitles={habitTitles} />
      </Stack>
      <PartResults goal={goal} habitTitles={habitTitles} />

      {approved ? (
        <NextStep title={t('detail.archiveTitle')}>
          <Text tone="muted">
            {t(linked.length > 0 ? 'detail.archiveHint' : 'detail.archiveAlone')}
          </Text>
          {linked.length > 0 ? (
            <CheckboxGroup
              name={`${ids}-habits`}
              legend={t('detail.habitsTitle')}
              legendHidden
              labels={{
                counter: (count, max) => t('form.counter', { count, max }),
                maxReached: t('form.habitsMax'),
              }}
              value={chosen}
              onValueChange={onChoose}
              options={linked.map((id) => ({ value: id, label: habitTitles.get(id) ?? id }))}
            />
          ) : null}
        </NextStep>
      ) : null}
      {failed && !goal.rescheduled_to ? (
        <NextStep title={t('detail.next')}>
          <Text tone="muted">{t('detail.rescheduleHint')}</Text>
        </NextStep>
      ) : null}
      {goal.status === 'archived' ? (
        <NextStep title={t('detail.next')}>
          <Text tone="muted">{t('detail.archivedBody')}</Text>
        </NextStep>
      ) : null}
      {goal.rescheduled_to ? (
        <NextStep title={t('detail.next')}>
          <Text tone="muted">{t('detail.rescheduled')}</Text>
          <Link asChild variant="standalone">
            <RouterLink to={`/goals/${goal.rescheduled_to}`}>{t('detail.openNew')}</RouterLink>
          </Link>
        </NextStep>
      ) : null}
    </Stack>
  );
}
