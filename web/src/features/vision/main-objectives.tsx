import {
  Banner,
  Button,
  MainObjectiveCard,
  type MainObjectiveCardMonth,
  type MainObjectiveCardNotice,
  MainObjectiveCards,
  Stack,
  Text,
} from '@mikairo/ui';
import { Check, Pencil, Plus, RefreshCw } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import {
  inClosingWindow,
  MAX_GOALS_PER_PERIOD,
  quarterClosesOn,
  quarterCreatable,
} from '@/features/goals/goal-periods';
import { isBehind, recordable, standingOf } from '@/features/goals/goal-standing';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import { goalsOfQuarter, startsWithin } from '@/features/goals/quarter-goals';
import { RestoreGoalButton } from '@/features/goals/restore-goal-button';
import type { Goal } from '@/features/goals/use-goals';
import type { useQuarterObjectives } from '@/features/goals/use-quarter-objectives';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { PlanItemLink } from '@/features/vision/objective-link';
import type { Objective } from '@/features/vision/use-vision';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { periodsOf, type VisionPeriod } from '@/features/vision/vision-periods';
import { shareOfCheckpoint } from '@/features/vision/year-shares';
import { describeError } from '@/shared/api/describe-error';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** The tone of what a card says of how it stands; nothing to say while it is just running. */
const NOTICE_TONES = {
  approved: 'success',
  archived: 'neutral',
  due: 'warning',
  failed: 'danger',
  minimum: 'success',
  notStarted: 'neutral',
  progress: undefined,
  rescheduled: 'neutral',
  target: 'success',
} as const satisfies Record<
  ReturnType<typeof standingOf>['key'],
  MainObjectiveCardNotice['tone'] | undefined
>;

/** What the plan of the quarter adds to a card: its late tasks and whether its savings are late. */
export interface MainObjectiveAlerts {
  tasks: number;
  savings: boolean;
}

interface ObjectivesProps {
  goals: readonly Goal[];
  /** Every goal of the person, to fill the months. */
  all: readonly Goal[];
  /** The objectives of the year, with their images. */
  objectives: readonly Objective[];
  /** The three months of the quarter. */
  months: readonly VisionPeriod[];
  today: LocalDate;
  online: boolean;
  /** By the id of each one that came from a checkpoint. */
  alerts: ReadonlyMap<string, MainObjectiveAlerts>;
}

/** How far each month of a main objective is: its goals, or what its objective expects in it. */
function useMonths({ all, months, objectives, today }: ObjectivesProps) {
  const { t, i18n } = useTranslation('vision');
  const { percent } = useVisionText();
  const shares = new Map(all.map((goal) => [goal.id, goal.progress_pct]));
  return (goal: Goal): MainObjectiveCardMonth[] => {
    const inside = goalsOfQuarter(all, {
      goal: goal.id,
      checkpoint: goal.checkpoint,
      objective: goal.objective?.id,
      from: goal.period_start,
      to: goal.period_end,
    }).filter(({ horizon }) => horizon === 'monthly');
    const objective = objectives.find(({ id }) => id === goal.objective?.id);
    return months.map(({ key, start, end }) => {
      const own = inside.filter((item) => startsWithin(item, start, end));
      const checkpoint = objective?.checkpoints.find(
        (row) => row.span === 'month' && row.period_start === start,
      );
      const value =
        start > today
          ? null
          : own.length > 0
            ? own.reduce((sum, item) => sum + item.progress_pct, 0) / own.length
            : objective && checkpoint
              ? shareOfCheckpoint(objective, checkpoint, shares)
              : null;
      return {
        key,
        label: formatLocalDate(start, i18n.language, { month: 'short' }),
        value,
        valueText:
          value !== null
            ? percent(value)
            : t(start > today ? 'plan.main.toCome' : 'plan.main.noGoal'),
      };
    });
  };
}

function ObjectiveCards(props: ObjectivesProps & { onFailure: (message: string) => void }) {
  const { goals, objectives, today, online, alerts, onFailure } = props;
  const { t } = useTranslation(['vision', 'goals']);
  const navigate = useNavigate();
  const { areaOf } = useVisionAreas();
  const { percent } = useVisionText();
  const monthsOf = useMonths(props);
  const [opened, setOpened] = useState<{ id: string; record: boolean }>();

  const actionOf = (goal: Goal): ReactNode => {
    const named = (action: string) => ({
      'aria-label': t('goals:card.actionOf', { action, goal: goal.title }),
    });
    if (inClosingWindow(goal, today))
      return (
        <Button
          type="button"
          size="sm"
          icon={Check}
          onClick={() => void navigate(`/goals/${goal.id}?tab=closing`)}
          {...named(t('plan.main.close'))}
        >
          {t('plan.main.close')}
        </Button>
      );
    if (recordable(goal, today).length > 0)
      return (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={Pencil}
          onClick={() => setOpened({ id: goal.id, record: true })}
          {...named(t('goals:actions.record'))}
        >
          {t('goals:actions.record')}
        </Button>
      );
    return goal.status === 'archived' ? (
      <RestoreGoalButton goal={goal} online={online} onError={onFailure} />
    ) : undefined;
  };

  const noticesOf = (goal: Goal): MainObjectiveCardNotice[] => {
    const { key } = standingOf(goal, today);
    const tone = NOTICE_TONES[key];
    const alert = alerts.get(goal.id);
    return [
      ...(tone ? [{ label: t(`plan.main.standing.${key}`), tone }] : []),
      ...(isBehind(goal, today)
        ? [{ label: t('plan.main.behind'), tone: 'warning' as const }]
        : []),
      ...(alert && alert.tasks > 0
        ? [{ label: t('goals:quarter.late', { count: alert.tasks }), tone: 'warning' as const }]
        : []),
      ...(alert?.savings ? [{ label: t('plan.savingsLate'), tone: 'warning' as const }] : []),
    ];
  };

  return (
    <>
      <MainObjectiveCards aria-labelledby="quarter-objectives">
        {goals.map((goal) => {
          const { key } = standingOf(goal, today);
          const running =
            goal.status === 'active' && goal.period_start <= today && !inClosingWindow(goal, today);
          const image = objectives.find(({ id }) => id === goal.objective?.id)?.images[0]?.url;
          return (
            <MainObjectiveCard
              key={goal.id}
              as="li"
              headingLevel={3}
              badge={t('plan.main.badge')}
              area={areaOf(goal.area)}
              image={image}
              title={goal.title}
              description={goal.why}
              yearObjective={
                goal.objective
                  ? t('goals:card.for', { objective: goal.objective.title })
                  : t('goals:card.noObjective')
              }
              link={
                <PlanItemLink
                  item={{ kind: 'goal', id: goal.id }}
                  onOpen={({ id }) => setOpened({ id, record: false })}
                />
              }
              progress={goal.progress_pct}
              progressText={percent(goal.progress_pct)}
              {...(running
                ? { expectedText: t('plan.main.expected', { value: percent(goal.expected_pct) }) }
                : {})}
              reached={key === 'approved' || key === 'target'}
              notices={noticesOf(goal)}
              monthsLabel={t('plan.main.months')}
              months={monthsOf(goal)}
              action={actionOf(goal)}
            />
          );
        })}
      </MainObjectiveCards>
      {opened ? (
        <GoalSummaryDialog
          goalId={opened.id}
          record={opened.record}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </>
  );
}

/**
 * The main objectives of a quarter, up to three (flow 26): only they give or take coins. One can be
 * created here without an objective of the year, until three days before the quarter starts (R34);
 * the others come from a row of the list below.
 */
export function MainObjectives({
  year,
  quarter,
  periodStart,
  main,
  objectives,
  today,
  online,
  alerts,
}: {
  year: number;
  quarter: number;
  periodStart: LocalDate;
  /** The main objectives as `useQuarterObjectives` reads them. */
  main: ReturnType<typeof useQuarterObjectives>;
  objectives: readonly Objective[];
  today: LocalDate;
  online: boolean;
  alerts: ReadonlyMap<string, MainObjectiveAlerts>;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const openForm = useOpenForm();
  const [failure, setFailure] = useState<string>();
  const { goals } = main;
  const creatable = quarterCreatable(periodStart, today);
  const closesOn = quarterClosesOn(periodStart);
  const full = goals !== undefined && goals.length >= MAX_GOALS_PER_PERIOD;
  const months = periodsOf(year).filter(
    ({ span, number }) => span === 'month' && Math.ceil(number / 3) === quarter,
  );
  let body;
  if (!goals && online)
    body = (
      <Banner
        tone="error"
        title={t('plan.main.failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void main.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(main.error)}
      </Banner>
    );
  else if (!goals) body = <Text tone="muted">{t('plan.main.offline')}</Text>;
  else if (goals.length === 0)
    body = <Text tone="muted">{t(creatable ? 'goals:quarter.empty' : 'goals:quarter.none')}</Text>;
  else
    body = (
      <ObjectiveCards
        goals={goals}
        all={main.all ?? []}
        objectives={objectives}
        months={months}
        today={today}
        online={online}
        alerts={alerts}
        onFailure={setFailure}
      />
    );
  return (
    <Stack as="section" gap={3} aria-labelledby="quarter-objectives">
      <Stack direction="horizontal" gap={3} wrap justify="between" align="center">
        <Stack gap={1}>
          <Text as="h2" id="quarter-objectives" variant="heading2">
            {t('goals:quarter.title')}
          </Text>
          <Text as="p" variant="bodySm" tone="muted">
            {t('goals:quarter.hint')}
          </Text>
          {goals ? (
            <Text variant="caption" tone="muted">
              {t('goals:quarter.count', { count: goals.length, limit: MAX_GOALS_PER_PERIOD })}
            </Text>
          ) : null}
          {today > closesOn && goals && !full ? (
            <Text variant="caption" tone="muted">
              {t('goals:quarter.closed', {
                date: formatLocalDate(closesOn, i18n.language, { day: 'numeric', month: 'long' }),
              })}
            </Text>
          ) : null}
        </Stack>
        {creatable ? (
          <Button
            type="button"
            icon={Plus}
            onClick={() => openForm(`/goals/new?horizon=quarterly&period_start=${periodStart}`)}
            {...blockedBy(
              !online
                ? t('offlineReason')
                : !goals
                  ? t('plan.main.failed')
                  : full
                    ? t('goals:quarter.full')
                    : undefined,
            )}
          >
            {t('goals:quarter.create')}
          </Button>
        ) : null}
      </Stack>
      {failure ? (
        <Banner
          tone="error"
          title={t('goals:archived.restoreFailed')}
          dismissLabel={t('dismiss')}
          onDismiss={() => setFailure(undefined)}
          action={null}
        >
          {failure}
        </Banner>
      ) : null}
      {body}
    </Stack>
  );
}
