import {
  Banner,
  Button,
  CheckboxGroup,
  CoinAmount,
  ConfirmDialog,
  GoalPaceRow,
  Link,
  MetricRow,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { Archive, CalendarClock, CircleCheck, RotateCcw, ShoppingBag } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router';
import { busy } from '@/features/auth/field-copy';
import { useMetricRowProps } from '@/features/goals/goal-metric-format';
import { inClosingWindow } from '@/features/goals/goal-periods';
import { minimumReached } from '@/features/goals/goal-standing';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import {
  type Goal,
  type Subgoal,
  useArchiveGoal,
  useCloseGoal,
  useGoalLocks,
} from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { describeError } from '@/shared/api/describe-error';
import { formatLocalDate } from '@/shared/lib/dates';

const longDate = { day: 'numeric', month: 'long' } as const;

/** The final value of each metric of a closed goal or sub-goal against its minimum and target. */
function Results({ owner, heading }: { owner: Goal | Subgoal; heading?: string }) {
  const { t, i18n } = useTranslation('goals');
  const rowProps = useMetricRowProps();
  return (
    <Stack as="section" gap={3}>
      {heading ? (
        <Text as="h3" variant="heading3">
          {heading}
        </Text>
      ) : null}
      {owner.coins !== null ? (
        <CoinAmount
          amount={owner.coins}
          locale={i18n.language}
          label={
            owner.coins >= 0
              ? t('detail.coinsWon', { count: owner.coins })
              : t('detail.coinsLost', { count: Math.abs(owner.coins) })
          }
        />
      ) : null}
      <Stack as="ul" gap={4}>
        {owner.metrics.map((metric) => (
          <MetricRow key={metric.id} as="li" closed {...rowProps(metric)} />
        ))}
      </Stack>
    </Stack>
  );
}

/**
 * The Closing tab (flow 14, steps 4 to 7): when the goal closes, "Close now" in its window, the
 * result with its coins, then the archive offer (approved) or Reschedule (failed).
 */
export function GoalClosing({
  goal,
  today,
  online,
  habitTitles,
}: {
  goal: Goal;
  today: string;
  online: boolean;
  habitTitles: ReadonlyMap<string, string>;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const ids = useId();
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const close = useCloseGoal();
  const archive = useArchiveGoal();
  const locks = useGoalLocks(online);
  const [confirming, setConfirming] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const offline = online ? undefined : t('detail.offlineReason');
  const date = (value: string) => formatLocalDate(value, locale, longDate);
  // Closing unlinks the free habits, so the offer reads the ones each approved goal had.
  const linked = [
    ...new Set(
      [goal, ...goal.subgoals.filter((sub) => sub.status === 'approved')].flatMap(
        (item) => item.period_habits,
      ),
    ),
  ];
  const locked = locks.data?.some((lock) => lock.horizon === goal.horizon) ?? false;

  const errorBanner = error ? (
    <Banner tone="error" title={t('form.failedTitle')} dismissLabel={t('dismiss')} action={null}>
      {error}
    </Banner>
  ) : null;

  if (goal.status === 'active' && !inClosingWindow(goal, today))
    return (
      <Text>
        {t('detail.closingSoon', {
          deadline: date(goal.deadline),
          ends: date(goal.closing_ends_on),
        })}
      </Text>
    );

  if (goal.status === 'active')
    return (
      <Stack gap={4}>
        {errorBanner}
        <Banner
          tone="warning"
          title={t('detail.windowTitle')}
          dismissLabel={t('dismiss')}
          action={
            <Button
              type="button"
              size="sm"
              icon={CircleCheck}
              onClick={() => setConfirming(true)}
              {...blockedBy(offline)}
            >
              {t('detail.closeNow')}
            </Button>
          }
        >
          {t('detail.windowBody', { ends: date(goal.closing_ends_on) })}
        </Banner>
        <ConfirmDialog
          open={confirming}
          icon={CalendarClock}
          title={t('detail.closeTitle')}
          confirmIcon={CircleCheck}
          confirmLabel={t('detail.closeNow')}
          cancelLabel={t('form.close')}
          closeLabel={t('detail.sheet.close')}
          {...busy(close.isPending, t('detail.closing'))}
          onCancel={() => setConfirming(false)}
          onConfirm={() =>
            void close.mutateAsync(goal.id).then(
              () => {
                setConfirming(false);
                toast(t('detail.closed'), { tone: 'success' });
              },
              (reason: unknown) => {
                setConfirming(false);
                setError(describeError(reason));
              },
            )
          }
        >
          {t('detail.closeBody')}
        </ConfirmDialog>
      </Stack>
    );

  const approved = goal.status === 'approved';
  const failed = goal.status === 'failed';
  const subResults = goal.subgoals.map((sub) => (
    <Results key={sub.id} owner={sub} heading={sub.title} />
  ));

  return (
    <Stack gap={6}>
      {errorBanner}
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
            ? t('detail.lockedBody')
            : t(approved ? 'detail.approvedBody' : 'detail.failedBody')}
        </Banner>
      ) : null}
      {goal.status === 'archived' ? (
        <Stack gap={3}>
          <Text>{t('detail.archivedBody')}</Text>
          <Stack direction="horizontal">
            <RestoreGoalButton goal={goal} online={online} onError={setError} />
          </Stack>
        </Stack>
      ) : null}
      {goal.status === 'rescheduled' && goal.rescheduled_to ? (
        <Stack gap={2}>
          <Text>{t('detail.rescheduled')}</Text>
          <Link asChild variant="standalone">
            <RouterLink to={`/goals/${goal.rescheduled_to}`}>{t('detail.openNew')}</RouterLink>
          </Link>
        </Stack>
      ) : null}

      <Stack as="section" gap={4}>
        <Text as="h2" variant="heading2">
          {t('detail.results')}
        </Text>
        <Results owner={goal} />
      </Stack>
      {subResults.length > 0 ? (
        <Stack as="section" gap={4}>
          <Text as="h2" variant="heading2">
            {t('detail.subgoals')}
          </Text>
          {goal.subgoals.map((sub) => (
            <GoalPaceRow
              key={sub.id}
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
          ))}
          {subResults}
        </Stack>
      ) : null}

      {approved ? (
        <Stack as="section" gap={4} aria-labelledby={`${ids}-archive`}>
          <Stack gap={1}>
            <Text as="h2" id={`${ids}-archive`} variant="heading2">
              {t('detail.archiveTitle')}
            </Text>
            <Text tone="muted">{t('detail.archiveHint')}</Text>
          </Stack>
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
              onValueChange={setChosen}
              options={linked.map((id) => ({ value: id, label: habitTitles.get(id) ?? id }))}
            />
          ) : null}
          <Stack direction="horizontal">
            <Button
              type="button"
              variant="secondary"
              icon={Archive}
              {...(offline ? blockedBy(offline) : busy(archive.isPending, t('detail.archiving')))}
              onClick={() =>
                void archive.mutateAsync({ id: goal.id, habits: chosen }).then(
                  () => toast(t('detail.archived'), { tone: 'success' }),
                  (reason: unknown) => setError(describeError(reason)),
                )
              }
            >
              {t('detail.archive')}
            </Button>
          </Stack>
        </Stack>
      ) : null}

      {failed && !goal.rescheduled_to ? (
        <Stack as="section" gap={3}>
          <Text tone="muted">{t('detail.rescheduleHint')}</Text>
          <Stack direction="horizontal">
            <Button
              type="button"
              icon={RotateCcw}
              {...blockedBy(offline ?? (locked ? t('detail.lockedReason') : undefined))}
              onClick={() => openForm(`/goals/new?rescheduled_from=${goal.id}`)}
            >
              {t('detail.reschedule')}
            </Button>
          </Stack>
        </Stack>
      ) : null}
    </Stack>
  );
}
