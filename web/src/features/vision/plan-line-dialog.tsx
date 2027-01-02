import { ListRow, ProgressBar, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarDays,
  CalendarRange,
  CircleDot,
  Flag,
  Repeat,
  Ruler,
  Target,
  Telescope,
  Wallet,
} from 'lucide-react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useGoalPeriod } from '@/features/goals/use-goal-period';
import type { Goal } from '@/features/goals/use-goals';
import { useTaskList } from '@/features/tasks/use-tasks';
import { DetailDialog, DetailPanel } from '@/features/today/detail/detail-dialog';
import { TaskRows } from '@/features/vision/checkpoint-tasks-dialog';
import { type PlanItem, PlanItemLink } from '@/features/vision/objective-link';
import {
  checkpointOf,
  goalsOfLine,
  type PlanLine,
  planLinePage,
  type PlanRow,
} from '@/features/vision/plan-rows';
import { usePlanText } from '@/features/vision/use-plan-text';
import { visionAreaPath } from '@/features/vision/vision-area-path';
import { useVisionAreas, useVisionText } from '@/features/vision/vision-format';
import { periodOf } from '@/features/vision/vision-periods';
import { shareOfCheckpoint } from '@/features/vision/year-shares';
import { deviceTimeZone, type LocalDate } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/**
 * The plan of what an objective expects in a quarter or a month, over the page: how far it is, its
 * half-year, its routine and its savings, and then its tasks, its habits and the goals of its months
 * and weeks. It only reads: each thing is changed in its own page.
 */
export function PlanLineDialog({
  row,
  line,
  today,
  online,
  goals,
  shares,
  onOpen,
  onClose,
}: {
  row: PlanRow;
  line: PlanLine;
  today: LocalDate;
  online: boolean;
  goals: readonly Goal[];
  shares: ReadonlyMap<string, number>;
  /** Shows the summary of a goal or a habit, once this is closed. */
  onOpen: (item: PlanItem) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation(['vision', 'goals', 'tasks']);
  const me = useMe();
  const { areaOf } = useVisionAreas();
  const { percent } = useVisionText();
  const text = usePlanText(today);
  const goalPeriod = useGoalPeriod(today);
  const { entry, objective, half } = row;
  const { checkpoint, goal, state, routine_lists: lists } = line;
  const whole = checkpointOf(objective, line);
  const list = useTaskList(
    goal ? { kind: 'goal', id: goal.id } : { kind: 'checkpoint', id: checkpoint.id },
    today,
    online,
  );
  const titles = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((habit) => [habit.id, habit.title])),
    [],
  );
  const page = planLinePage(row, line);
  const objectivePage = `/vision/objectives/${entry.objective.id}`;
  const period = periodOf(checkpoint);
  const share =
    objective && whole && checkpoint.period_start <= today
      ? shareOfCheckpoint(objective, whole, shares)
      : undefined;
  const expected = text.expected(entry.objective, line);
  const current = text.current(entry.objective, line);
  const opens = text.opens(line, whole);
  // The savings belong to the objective, so they are told once: in its quarter.
  const savings =
    checkpoint.span === 'quarter' && entry.savings
      ? text.savingsOf(entry.objective, entry.savings)
      : undefined;
  const own = goalsOfLine(goals, row, line);
  const habits = whole?.habits ?? [];
  const tasks = list.data?.tasks ?? [];
  const done = tasks.filter((task) => task.done_at);
  const pending = tasks.filter((task) => !task.done_at);

  /** A dialog never opens over another: this one closes and gives the focus back first. */
  const leaveFor = (item: PlanItem) => {
    flushSync(onClose);
    setTimeout(() => onOpen(item));
  };

  return (
    <DetailDialog
      title={text.title(entry.objective, line)}
      path={[
        { label: t('title'), to: '/vision' },
        {
          label: areaOf(entry.objective.area).name,
          to: visionAreaPath(entry.objective.area),
        },
        { label: entry.objective.title, to: objectivePage },
      ]}
      detailTo={page}
      onClose={onClose}
      tabs={[
        {
          value: 'summary',
          label: t('plan.detail.summary'),
          panel: (
            <Stack gap={3}>
              {opens ? <Text tone="muted">{opens}</Text> : null}
              {share === undefined ? null : (
                <ProgressBar
                  label={t('plan.detail.progress')}
                  value={share}
                  max={100}
                  tone={state === 'reached' ? 'success' : row.late ? 'warning' : 'action'}
                  valueText={percent(share)}
                />
              )}
              <Stack as="ul" gap={1} aria-label={t('plan.detail.summary')}>
                {expected ? (
                  <ListRow
                    as="li"
                    icon={Target}
                    title={t('plan.detail.expected')}
                    description={expected}
                  />
                ) : null}
                {current ? (
                  <ListRow
                    as="li"
                    icon={Ruler}
                    title={t('plan.detail.current')}
                    description={current}
                  />
                ) : null}
                <ListRow
                  as="li"
                  icon={CircleDot}
                  title={t('plan.detail.state')}
                  description={t(`checkpoint.state.${state}`)}
                />
                {period ? (
                  <ListRow
                    as="li"
                    icon={CalendarDays}
                    title={t('plan.detail.dates')}
                    description={t('plan.detail.range', {
                      from: text.day(period.start),
                      to: text.day(period.end),
                    })}
                  />
                ) : null}
                {half ? (
                  <ListRow
                    as="li"
                    icon={Telescope}
                    title={t('plan.detail.half')}
                    description={text.title(entry.objective, half)}
                  />
                ) : null}
                {lists > 0 ? (
                  <ListRow
                    as="li"
                    asChild
                    control="chevron"
                    icon={CalendarRange}
                    title={t('checkpoint.routine')}
                    description={t('checkpoint.routineLists', { count: lists })}
                  >
                    <Link to={goal ? `${page}?tab=plan` : `${page}/routine`} onClick={onClose} />
                  </ListRow>
                ) : null}
                {savings ? (
                  <ListRow
                    as="li"
                    asChild
                    control="chevron"
                    icon={Wallet}
                    title={t('plan.savings')}
                    description={[savings.detail, savings.alert].filter(Boolean).join(' · ')}
                  >
                    <Link to={objectivePage} onClick={onClose} />
                  </ListRow>
                ) : null}
              </Stack>
            </Stack>
          ),
        },
        {
          value: 'tasks',
          label: t('checkpoint.tasks'),
          // The plan already counts them, so the tab does not come and go while the list loads.
          empty: line.tasks.total === 0 && tasks.length === 0,
          panel: (
            <DetailPanel
              loading={!list.data && !list.error}
              error={list.data ? null : list.error}
              onRetry={() => void list.refetch()}
            >
              {list.data ? (
                <Stack gap={3}>
                  <ProgressBar
                    label={t('tasks:card.progress')}
                    value={done.length}
                    max={Math.max(tasks.length, 1)}
                    tone={pending.length === 0 ? 'success' : 'action'}
                    valueText={t('checkpoint.tasksDone', {
                      done: done.length,
                      total: tasks.length,
                    })}
                  />
                  <TaskRows
                    tasks={[...pending, ...done]}
                    label={t('checkpoint.tasks')}
                    none={t('tasks:allDone')}
                    today={today}
                    timeZone={me.data?.timezone ?? deviceTimeZone()}
                  />
                </Stack>
              ) : null}
            </DetailPanel>
          ),
        },
        {
          value: 'habits',
          label: t('plan.detail.habits'),
          empty: habits.length === 0,
          panel: (
            <Stack as="ul" gap={1} aria-label={t('plan.detail.habits')}>
              {habits.map((id, index) => (
                <ListRow
                  key={id}
                  as="li"
                  asChild
                  control="chevron"
                  divider={index > 0}
                  icon={Repeat}
                  title={titles?.get(id) ?? t('checkpoint.habit')}
                >
                  <PlanItemLink item={{ kind: 'habit', id }} onOpen={leaveFor} />
                </ListRow>
              ))}
            </Stack>
          ),
        },
        {
          value: 'goals',
          label: t('plan.detail.goals'),
          empty: own.length === 0 && !goal,
          panel: (
            <Stack as="ul" gap={1} aria-label={t('plan.detail.goals')}>
              {goal ? (
                <ListRow
                  as="li"
                  asChild
                  control="chevron"
                  icon={Flag}
                  title={goal.title}
                  description={[t('plan.main.badge'), percent(goal.progress_pct)].join(' · ')}
                >
                  <PlanItemLink item={{ kind: 'goal', id: goal.id }} onOpen={leaveFor} />
                </ListRow>
              ) : null}
              {own.map((item, index) => (
                <ListRow
                  key={item.id}
                  as="li"
                  asChild
                  control="chevron"
                  divider={index > 0 || Boolean(goal)}
                  icon={Target}
                  title={item.title}
                  description={t('goals:detail.stepLine', {
                    horizon: t(`goals:horizonGoal.${item.horizon}`),
                    period: goalPeriod.name(item),
                    progress: Math.round(item.progress_pct),
                  })}
                >
                  <PlanItemLink item={{ kind: 'goal', id: item.id }} onOpen={leaveFor} />
                </ListRow>
              ))}
            </Stack>
          ),
        },
      ]}
    />
  );
}
