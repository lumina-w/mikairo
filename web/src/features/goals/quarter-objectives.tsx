import { Banner, Button, Stack, Text } from '@mikairo/ui';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { GoalCard } from '@/features/goals/goal-card';
import {
  MAX_GOALS_PER_PERIOD,
  quarterClosesOn,
  quarterCreatable,
} from '@/features/goals/goal-periods';
import { GoalSummaryDialog } from '@/features/goals/goal-summary-dialog';
import type { Goal } from '@/features/goals/use-goals';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/**
 * The objectives of a quarter, up to three, in the Quarter view of Vision: how far each one is and
 * the objective of the year it is for. Only they give or take coins. One can be created here
 * without an objective of the year, until 48 hours before the quarter starts (R34); the others come
 * from a checkpoint.
 */
export function QuarterObjectives({
  goals,
  periodStart,
  today,
  online,
  lateTasks,
}: {
  goals: readonly Goal[];
  periodStart: LocalDate;
  today: LocalDate;
  online: boolean;
  /** The late tasks of each goal that came from a checkpoint, by its id. */
  lateTasks: ReadonlyMap<string, number>;
}) {
  const { t, i18n } = useTranslation('goals');
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const [opened, setOpened] = useState<{ id: string; record: boolean }>();
  const [failure, setFailure] = useState<string>();
  const creatable = quarterCreatable(periodStart, today);
  const closesOn = quarterClosesOn(periodStart);
  const full = goals.length >= MAX_GOALS_PER_PERIOD;
  return (
    <Stack as="section" gap={3} aria-labelledby="quarter-objectives">
      <Stack direction="horizontal" gap={3} wrap justify="between" align="center">
        <Stack gap={1}>
          <Text as="h2" id="quarter-objectives" variant="heading3">
            {t('quarter.title')}
          </Text>
          <Text as="p" variant="bodySm" tone="muted">
            {t('quarter.hint')}
          </Text>
          <Text variant="caption" tone="muted">
            {t('quarter.count', { count: goals.length, limit: MAX_GOALS_PER_PERIOD })}
          </Text>
          {today > closesOn && !full ? (
            <Text variant="caption" tone="muted">
              {t('quarter.closed', {
                date: formatLocalDate(closesOn, i18n.language, { day: 'numeric', month: 'long' }),
              })}
            </Text>
          ) : null}
        </Stack>
        {creatable ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => openForm(`/goals/new?horizon=quarterly&period_start=${periodStart}`)}
            {...blockedBy(!online ? t('offline') : full ? t('quarter.full') : undefined)}
          >
            {t('quarter.create')}
          </Button>
        ) : null}
      </Stack>
      {failure ? (
        <Banner
          tone="error"
          title={t('archived.restoreFailed')}
          dismissLabel={t('dismiss')}
          onDismiss={() => setFailure(undefined)}
          action={null}
        >
          {failure}
        </Banner>
      ) : null}
      {goals.length > 0 ? (
        <Stack as="ul" columns={2} gap={4} aria-labelledby="quarter-objectives">
          {goals.map((goal) => {
            const late = lateTasks.get(goal.id) ?? 0;
            return (
              <GoalCard
                key={goal.id}
                goal={goal}
                parentTitle={undefined}
                {...(late > 0 ? { note: t('quarter.late', { count: late }) } : {})}
                today={today}
                online={online}
                headingLevel={3}
                onOpen={() => setOpened({ id: goal.id, record: false })}
                onRecord={() => setOpened({ id: goal.id, record: true })}
                onClose={() => void navigate(`/goals/${goal.id}?tab=closing`)}
                onError={setFailure}
              />
            );
          })}
        </Stack>
      ) : (
        <Text tone="muted">{t(creatable ? 'quarter.empty' : 'quarter.none')}</Text>
      )}
      {opened ? (
        <GoalSummaryDialog
          goalId={opened.id}
          record={opened.record}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </Stack>
  );
}
