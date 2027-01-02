import {
  Button,
  ListRow,
  Pagination,
  ProgressRing,
  ReadingRow,
  Stack,
  StatusPill,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarCheck,
  CircleCheck,
  ListChecks,
  Plus,
  Repeat,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { metricFormat, useUnitLabel, unitScale } from '@/features/goals/goal-metric-format';
import { SavingsInvitation } from '@/features/savings/savings-invitation';
import { useSavings } from '@/features/savings/use-savings';
import { PlanItemLink } from '@/features/vision/objective-link';
import { isOpen } from '@/features/vision/objective-status';
import { ObjectiveTrend, SavedTrend } from '@/features/vision/objective-trend';
import {
  type Objective,
  useDeleteObjectiveReading,
  useObjectiveProgress,
  useObjectiveReadings,
} from '@/features/vision/use-vision';
import { useVisionError } from '@/features/vision/vision-error';
import { useVisionText } from '@/features/vision/vision-format';
import { tasksPage } from '@/features/vision/tasks-page-path';
import { usePlanItem } from '@/features/vision/use-plan-item';
import { usePages } from '@/shared/hooks/use-pages';
import { formatLocalDate, type LocalDate, type WeekRule } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** Ten a page, as every history of a page. */
const PAGE_SIZE = 10;

/** The ring of the progress with its percentage, beside what it says in words. */
function Progress({
  objective,
  progress,
  progressText,
  children,
}: {
  objective: Objective;
  progress: number;
  progressText: string;
  children: ReactNode;
}) {
  const { t } = useTranslation('vision');
  const { percent } = useVisionText();
  return (
    <Stack direction="horizontal" gap={5} align="center" wrap>
      <ProgressRing
        label={t('detail.progressLabel')}
        valueText={progressText}
        value={progress / 100}
        tone={
          progress >= 100
            ? 'success'
            : objective.status === 'dropped' || objective.status === 'planned'
              ? 'subtle'
              : 'action'
        }
      >
        <Text variant="heading2">{percent(progress)}</Text>
      </ProgressRing>
      <Stack gap={3}>{children}</Stack>
    </Stack>
  );
}

/** A figure under its name. */
function Figure({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  return (
    <Stack gap={1}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <Text variant={big ? 'heading1' : 'title'}>{value}</Text>
    </Stack>
  );
}

/**
 * How far an objective has come (flow 21). A measured one shows its value with a ring and its target
 * beside it, where that value comes from (its savings, its habit or the values recorded by hand, one
 * per day) and how it moved. The values are recorded in Today (flow 27, decision 9); here a mistaken
 * one can be taken out, online.
 */
export function ObjectiveValues({
  objective,
  today,
  weekRule,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  weekRule: WeekRule;
  online: boolean;
}) {
  const { t, i18n } = useTranslation(['vision', 'goals']);
  const { amount, percent } = useVisionText();
  const { t: tSavings } = useTranslation('savings');
  const explain = useVisionError();
  const { openItem, summary } = usePlanItem();
  const unitOf = useUnitLabel();
  const { habit, minimum, target, unit } = objective;
  // Money that goes up can be saved with a plan, which then gives the value (flow 24).
  const saves = unit === 'money' && objective.direction !== 'down' && !habit;
  const saved = saves && objective.savings_plans > 0;
  const clock = { today, weekRule };
  const savings = useSavings(objective.id, clock, online, saved);
  const readings = useObjectiveReadings(objective.id, online && !habit && !saved && unit !== null);
  const { shown, pagination } = usePages(readings.data ?? [], PAGE_SIZE, t('values.historyPages'));
  const remove = useDeleteObjectiveReading();
  const { data: follow } = useObjectiveProgress(objective.id, online);
  const source = useLiveQuery(() => (habit ? db.habits.get(habit) : undefined), [habit]);
  if (!unit || minimum === null || target === null)
    return <AchievementProgress objective={objective} today={today} online={online} />;

  const locale = i18n.language;
  const measure = { unit, currency: objective.currency };
  const numberFormat = metricFormat(measure);
  const scale = unitScale(measure);
  const start = objective.start_value ?? 0;
  const value =
    saved && savings.data
      ? savings.data.plans.reduce((sum, plan) => sum + plan.saved, 0)
      : (objective.current_value ?? start);
  // What the plans have is known here before the server works out the objective again.
  const progress = saved
    ? Math.min(100, Math.max(0, ((value - start) / (target - start)) * 100))
    : objective.progress_pct;
  const up = objective.direction !== 'down';
  // Savings plans say their own date (flow 24), and a target that is reached needs none.
  const projects =
    follow &&
    objective.status === 'active' &&
    !saved &&
    today < objective.deadline &&
    progress < 100;
  const projection = follow?.projection;
  const reaches = (mark: number) => (up ? value >= mark : value <= mark);
  const reached = reaches(target) ? 'target' : reaches(minimum) ? 'minimum' : undefined;
  // A year that ended is only read (R32).
  const running = isOpen(objective.status) && `${objective.year}-12-31` >= today;
  const editable = online && running;
  // Today asks for it while it is open and nothing else counts it.
  const inToday = running && !habit && !saved && today >= objective.first_day;

  const fromReadings = !saved && !habit;
  const recorded = fromReadings && Boolean(readings.data?.length);

  return (
    <Stack as="section" gap={4} aria-labelledby="objective-values">
      <Text as="h2" id="objective-values" variant="heading3">
        {t('values.title')}
      </Text>
      <Stack gap={6} columns={2}>
        <Stack gap={3}>
          <Progress
            objective={objective}
            progress={progress}
            progressText={t('values.progress', {
              value: amount(objective, value),
              progress: percent(progress),
              target: amount(objective, target),
            })}
          >
            <Stack direction="horizontal" gap={5} align="end" wrap>
              <Figure big label={t('values.current')} value={amount(objective, value)} />
              <Figure label={t('goals:form.target')} value={amount(objective, target)} />
            </Stack>
            <Text variant="bodySm" tone="muted">
              {[
                `${t('goals:form.start')}: ${amount(objective, start)}`,
                // Something bought has no minimum of its own: it is its price.
                minimum === target
                  ? undefined
                  : `${t('goals:form.minimum')}: ${amount(objective, minimum)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {reached ? (
              <Stack direction="horizontal">
                <StatusPill icon={reached === 'target' ? Trophy : CircleCheck} tone="success">
                  {t(
                    reached === 'target'
                      ? 'goals:detail.metric.reachedTarget'
                      : 'goals:detail.metric.reachedMinimum',
                  )}
                </StatusPill>
              </Stack>
            ) : null}
          </Progress>
          {projects ? (
            <ListRow
              icon={TrendingUp}
              title={t('projection.title')}
              description={
                projection?.date
                  ? t('projection.date', {
                      date: formatLocalDate(projection.date, locale, {
                        day: 'numeric',
                        month: 'long',
                      }),
                    })
                  : typeof projection?.value === 'number'
                    ? t('projection.value', { value: amount(objective, projection.value) })
                    : t('projection.none')
              }
            />
          ) : null}
        </Stack>
        <Stack gap={3}>
          <Text variant="label">{t('values.source')}</Text>
          {fromReadings && !inToday && !recorded ? (
            <Text tone="muted">
              {running
                ? t('values.recordFrom', {
                    date: formatLocalDate(objective.first_day, locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
                  })
                : t('values.noRecords')}
            </Text>
          ) : null}
          {inToday ? (
            <ListRow
              icon={CalendarCheck}
              title={t('values.record')}
              description={t('values.recordIn')}
              control="chevron"
              asChild
            >
              <Link to="/today" />
            </ListRow>
          ) : null}
          {habit ? (
            <ListRow
              icon={Repeat}
              title={source?.title ?? t('checkpoint.habit')}
              description={t('values.fromHabit')}
              control="chevron"
              asChild
            >
              <PlanItemLink item={{ kind: 'habit', id: habit }} onOpen={openItem} />
            </ListRow>
          ) : !saved && readings.data && readings.data.length > 0 ? (
            <>
              <Stack as="ul" gap={1} aria-label={t('values.history')}>
                {shown.map((reading, index) => {
                  const deleting = remove.isPending && remove.variables === reading.id;
                  const common = {
                    as: 'li' as const,
                    divider: index > 0,
                    date: reading.local_date,
                    dateFormat: { day: 'numeric', month: 'long', year: 'numeric' } as const,
                    locale,
                    value: reading.value / scale,
                    unit: unitOf(measure),
                    numberFormat,
                    ...(reading.note ? { note: reading.note } : {}),
                  };
                  return editable ? (
                    <ReadingRow
                      key={reading.id}
                      {...common}
                      deleteLabel={(date) => t('goals:detail.metric.delete', { date })}
                      onDelete={() =>
                        remove.mutate(reading.id, {
                          onSuccess: () => toast(t('goals:detail.sheet.deleted')),
                          onError: (error) => toast(explain(error)),
                        })
                      }
                      {...(deleting
                        ? {
                            deleting: true as const,
                            deletingReason: t('goals:detail.metric.deleting'),
                          }
                        : { deleting: false as const })}
                    />
                  ) : (
                    <ReadingRow key={reading.id} {...common} />
                  );
                })}
              </Stack>
              <Pagination {...pagination} />
            </>
          ) : null}
          {saved ? (
            <ListRow
              icon={Wallet}
              title={tSavings('title')}
              description={t('values.fromSavings', { count: objective.savings_plans })}
            />
          ) : null}
          {objective.type === 'material' && running && today <= objective.deadline ? (
            <SavingsInvitation objective={objective} today={today} online={online} />
          ) : null}
        </Stack>
      </Stack>
      {saved ? (
        savings.data ? (
          <SavedTrend objective={objective} plans={savings.data.plans} online={online} />
        ) : null
      ) : fromReadings && readings.data ? (
        <ObjectiveTrend objective={objective} points={[...readings.data].reverse()} />
      ) : null}
      {summary}
    </Stack>
  );
}

/**
 * How far an objective without a number has come: the share of its tasks that are done or, without
 * tasks, that it only happens or not, with the way to add them.
 */
function AchievementProgress({
  objective,
  today,
  online,
}: {
  objective: Objective;
  today: LocalDate;
  online: boolean;
}) {
  const { t } = useTranslation('vision');
  const navigate = useNavigate();
  const { percent } = useVisionText();
  const { data: follow } = useObjectiveProgress(objective.id, online);
  const count = (key: 'tasks_count' | 'tasks_done') =>
    objective.checkpoints.reduce((sum, row) => sum + row[key], 0);
  const total = follow?.tasks.total ?? count('tasks_count');
  const done = follow?.tasks.done ?? count('tasks_done');
  const running = isOpen(objective.status) && `${objective.year}-12-31` >= today;
  const next = objective.checkpoints.find((row) => row.period_end >= today);
  const taskPath = next?.goal
    ? `/goals/${next.goal}?tab=plan`
    : `/vision/objectives/${objective.id}/checkpoints/${next?.id ?? ''}`;
  return (
    <Stack as="section" gap={4} aria-labelledby="objective-values">
      <Text as="h2" id="objective-values" variant="heading3">
        {t('values.title')}
      </Text>
      {total > 0 ? (
        <Stack gap={6} columns={2}>
          <Progress
            objective={objective}
            progress={objective.progress_pct}
            progressText={percent(objective.progress_pct)}
          >
            <Text variant="heading1">{t('values.tasks', { done, total })}</Text>
          </Progress>
          <Stack gap={3}>
            <Text variant="label">{t('values.source')}</Text>
            <ListRow
              icon={ListChecks}
              title={t('checkpoint.tasks')}
              description={t('values.fromTasks')}
              control="chevron"
              asChild
            >
              <Link to={tasksPage(objective)} />
            </ListRow>
          </Stack>
        </Stack>
      ) : (
        <Stack gap={2}>
          <Text variant="title">{t('values.yesOrNo')}</Text>
          {running ? (
            <>
              <Text tone="muted">{t(next ? 'values.addTasksHelp' : 'values.needsCheckpoint')}</Text>
              {next ? (
                <Stack direction="horizontal" justify="end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={Plus}
                    onClick={() => void navigate(taskPath)}
                  >
                    {t('values.addTasks')}
                  </Button>
                </Stack>
              ) : null}
            </>
          ) : null}
        </Stack>
      )}
    </Stack>
  );
}
