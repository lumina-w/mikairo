import {
  Banner,
  Button,
  CheckboxGroup,
  FormField,
  HabitCardSkeleton,
  PageTemplate,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  SkeletonRegion,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, FolderOpen, Plus, ShoppingBag } from 'lucide-react';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import {
  type GoalDraft,
  goalProblems,
  type GoalPlace,
  MAX_METRICS,
  metricProblems,
  metricDraftOf,
  newMetric,
  toGoalCreate,
} from '@/features/goals/goal-draft';
import {
  creatablePeriods,
  type GoalHorizon,
  HORIZONS,
  periodEndOf,
  periodStartOf,
} from '@/features/goals/goal-periods';
import { MetricEditor } from '@/features/goals/metric-editor';
import {
  type Goal,
  type Subgoal,
  useCreateGoal,
  useGoal,
  useGoalLocks,
  usePeriodGoals,
  useUpdateGoal,
} from '@/features/goals/use-goals';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, isLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const shortDate = { day: 'numeric', month: 'short' } as const;

function nameIn(item: { name_es: string; name_en: string }, locale: string): string {
  return locale.startsWith('en') ? item.name_en : item.name_es;
}

function isHorizon(value: string | null): value is GoalHorizon {
  return HORIZONS.some((horizon) => horizon === value);
}

/** A titled part of the form. */
function Part({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={4}>
      <Stack gap={1}>
        <Text as="h2" variant="heading2">
          {title}
        </Text>
        {hint ? <Text tone="muted">{hint}</Text> : null}
      </Stack>
      {children}
    </Stack>
  );
}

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

function emptyDraft(deadline: string, area = ''): GoalDraft {
  return {
    area,
    category: '',
    title: '',
    why: '',
    verification: '',
    deadline,
    notes: '',
    metrics: [newMetric()],
    habits: [],
  };
}

function draftOf(goal: Goal): GoalDraft {
  return {
    area: goal.area,
    category: '',
    title: goal.title,
    why: goal.why,
    verification: goal.verification,
    deadline: goal.deadline,
    notes: goal.notes ?? '',
    metrics: [],
    habits: goal.habits,
  };
}

/** The failed goal's texts, area, metrics and habits, for the goal that replaces it. */
function rescheduleDraft(goal: Goal | Subgoal, deadline: string, area: string): GoalDraft {
  return {
    area,
    category: 'category' in goal ? (goal.category ?? '') : '',
    title: goal.title,
    why: goal.why,
    verification: goal.verification,
    deadline,
    notes: goal.notes ?? '',
    metrics: goal.metrics.map(metricDraftOf),
    habits: 'category' in goal ? [] : goal.habits,
  };
}

/** Where the form starts: the goal's place and its first draft, known once the data arrived. */
interface FormStart {
  source: Goal | undefined;
  editGoal: Goal | undefined;
  parent: Goal | undefined;
  subgoalOf: string | null;
  parentId: string | null;
  horizon: GoalHorizon;
  periodStart: string;
  draft: GoalDraft;
}

/**
 * `/goals/new` and `/goals/:id/edit` (flow 13): horizon and period, area (or the parent's), the
 * SMART fields, one to five metrics and the habits that count. A taken or locked period says so
 * before anything is typed; once the period started, editing keeps to the texts and a later
 * deadline (R26). Online only (R30).
 */
export function GoalFormPage() {
  const { t } = useTranslation('goals');
  const { id: editId } = useParams();
  const [params] = useSearchParams();
  const me = useMe();
  const tree = useLifeTree();
  const editing = useGoal(editId);
  const subgoalOf = params.get('subgoal_of_id');
  const parentId = params.get('parent_id');
  const above = useGoal(subgoalOf ?? parentId ?? undefined);
  const rescheduledFrom = params.get('rescheduled_from');
  const failed = useGoal(rescheduledFrom ?? undefined);
  const title = editId
    ? t('form.editTitle')
    : rescheduledFrom
      ? t('form.rescheduleTitle')
      : subgoalOf
        ? t('form.newSubgoal')
        : t('form.newTitle');
  const user = me.data;
  const waiting =
    tree.isPending ||
    (editId && !editing.data) ||
    ((subgoalOf || parentId) && !above.data) ||
    (rescheduledFrom && !failed.data);
  if (waiting || !user)
    return (
      <PageTemplate title={title}>
        <SkeletonRegion label={t('loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );

  const today = todayIn(user.timezone);
  const weekStartDay = user.week_start_day as WeekStartDay;
  const parent = above.data;
  const editGoal = editing.data;
  const source = failed.data;
  const asked = params.get('horizon');
  const horizon: GoalHorizon =
    editGoal?.horizon ??
    source?.horizon ??
    (subgoalOf ? parent?.horizon : undefined) ??
    (isHorizon(asked) ? asked : 'monthly');
  const periods = creatablePeriods(horizon, today, weekStartDay);
  const askedStart = params.get('period_start');
  const requested =
    askedStart && isLocalDate(askedStart) ? periodStartOf(horizon, askedStart, weekStartDay) : '';
  const periodStart =
    editGoal?.period_start ??
    (subgoalOf ? parent?.period_start : undefined) ??
    (parentId && requested ? requested : periods.includes(requested) ? requested : periods[0]);
  const draft = editGoal
    ? draftOf(editGoal)
    : source
      ? rescheduleDraft(source, periodEndOf(horizon, periodStart), source.area)
      : emptyDraft(periodEndOf(horizon, periodStart), parent?.area ?? '');
  return (
    <GoalForm
      title={title}
      today={today}
      weekStartDay={weekStartDay}
      start={{ source, editGoal, parent, subgoalOf, parentId, horizon, periodStart, draft }}
    />
  );
}

function GoalForm({
  title,
  today,
  weekStartDay,
  start,
}: {
  title: string;
  today: string;
  weekStartDay: WeekStartDay;
  start: FormStart;
}) {
  const { t, i18n } = useTranslation(['goals', 'common', 'habitForm']);
  const locale = i18n.language;
  const ids = useId();
  const navigate = useNavigate();
  const online = useOnline();
  const tree = useLifeTree();
  const locks = useGoalLocks(online);
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const { source, editGoal, parent, subgoalOf, parentId } = start;
  const editId = editGoal?.id;
  const fixedPlace = Boolean(parentId || subgoalOf || editGoal);
  const [horizon, setHorizon] = useState<GoalHorizon>(start.horizon);
  const [periodStart, setPeriodStart] = useState(start.periodStart);
  const [draft, setDraft] = useState<GoalDraft>(start.draft);
  const [tried, setTried] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const periods = creatablePeriods(horizon, today, weekStartDay);
  const place: GoalPlace | null = subgoalOf
    ? { kind: 'subgoal', of: subgoalOf }
    : editGoal
      ? null
      : source
        ? { kind: 'goal', horizon, periodStart, parent: source.parent, rescheduledFrom: source.id }
        : { kind: 'goal', horizon, periodStart, parent: parentId };
  const lastDay = periodEndOf(horizon, periodStart);
  const firstDay = today > periodStart ? today : periodStart;
  const started = Boolean(editGoal && today >= editGoal.period_start);
  const creatingParent = !editGoal && !subgoalOf;
  const taken = usePeriodGoals(horizon, periodStart, online && creatingParent);
  const takenGoal = creatingParent ? taken.data?.[0] : undefined;
  const lock = creatingParent ? locks.data?.find((item) => item.horizon === horizon) : undefined;

  const branches = useMemo(() => branchesOf(tree.data ?? []), [tree.data]);
  const area = draft.area || parent?.area || '';
  const habits =
    useLiveQuery(
      async () =>
        (await db.habits.toArray()).filter((habit) => {
          if (habit.status !== 'active') return false;
          const branch = branches.get(habit.subcategory);
          if (!branch || branch.area.key !== area) return false;
          return !subgoalOf || !draft.category || branch.category.key === draft.category;
        }),
      [branches, area, subgoalOf, draft.category],
    ) ?? [];
  const close = () => void navigate(`/goals?horizon=${horizon}&period=${periodStart}`);

  const change = (patch: Partial<GoalDraft>) => setDraft((value) => ({ ...value, ...patch }));
  const rules = {
    needsArea: !subgoalOf && !parentId && !editId,
    needsCategory: Boolean(subgoalOf),
    firstDay: started && editGoal ? editGoal.deadline : firstDay,
    lastDay,
  };
  const problems = goalProblems(draft, rules);
  const metricIssues = draft.metrics.map(metricProblems);
  const show = (problem: (typeof problems)[number]) => tried && problems.includes(problem);
  const areaNode = (tree.data ?? []).find((item) => item.key === area);
  const blocked = !online
    ? t('form.offlineReason')
    : lock
      ? t('locked.reason')
      : takenGoal
        ? t('form.takenTitle')
        : undefined;

  const save = async () => {
    setTried(true);
    if (problems.length > 0 || metricIssues.some((issues) => issues.length > 0) || blocked) return;
    setSaveError(undefined);
    try {
      if (editGoal) {
        await update.mutateAsync({
          id: editGoal.id,
          body: {
            title: draft.title.trim(),
            why: draft.why.trim(),
            verification: draft.verification.trim(),
            notes: draft.notes.trim() || null,
            deadline: draft.deadline,
            updated_at: editGoal.updated_at,
          },
        });
      } else if (place) {
        const created = await create.mutateAsync(toGoalCreate(draft, place, 'cop'));
        // The reschedule carries the sub-goals over; the API moves the habits (decision 7).
        for (const sub of source?.subgoals ?? [])
          await create.mutateAsync(
            toGoalCreate(
              rescheduleDraft(sub, lastDay, draft.area),
              { kind: 'subgoal', of: created.id },
              'cop',
            ),
          );
      }
      toast(t('form.saved'), { tone: 'success' });
      close();
    } catch (error) {
      if (isApiError(error) && error.code === 'goal_period_taken') {
        void taken.refetch();
        return;
      }
      if (isApiError(error) && error.code === 'goal_creation_locked') {
        void locks.refetch();
        return;
      }
      const known = isApiError(error) ? t(`form.errors.${error.code}`, { defaultValue: '' }) : '';
      setSaveError(known || describeError(error));
    }
  };

  const pending = create.isPending || update.isPending;
  const range = (start: string, end: string) =>
    t('period.range', {
      start: formatLocalDate(start, locale, shortDate),
      end: formatLocalDate(end, locale, shortDate),
    });

  return (
    <PageTemplate title={title} documentTitle={t('common:pageTitle', { page: title })}>
      <Stack
        as="form"
        gap={8}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {!online ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : null}
        {saveError ? (
          <Banner
            tone="error"
            title={t('form.failedTitle')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {saveError}
          </Banner>
        ) : null}

        <Part title={t('form.period')}>
          {subgoalOf && parent ? (
            <Text>{t('form.subgoalOf', { goal: parent.title })}</Text>
          ) : editGoal ? (
            <Text>
              {t(`horizonGoal.${editGoal.horizon}`)} ·{' '}
              {range(editGoal.period_start, editGoal.period_end)}
            </Text>
          ) : fixedPlace && parent ? (
            <Text>
              {t('form.parent', { goal: parent.title })} · {t(`horizonGoal.${horizon}`)} ·{' '}
              {range(periodStart, periodEndOf(horizon, periodStart))}
            </Text>
          ) : (
            <>
              {source ? (
                <Text>
                  {t('form.rescheduledFrom', { goal: source.title })} ·{' '}
                  {t(`horizonGoal.${horizon}`)}
                </Text>
              ) : (
                <Labeled id={`${ids}-horizon`} label={t('form.horizon')}>
                  <SegmentedControl
                    aria-labelledby={`${ids}-horizon`}
                    value={horizon}
                    onValueChange={(value) => {
                      if (!isHorizon(value)) return;
                      const [current] = creatablePeriods(value, today, weekStartDay);
                      setHorizon(value);
                      setPeriodStart(current);
                      change({ deadline: periodEndOf(value, current) });
                    }}
                    options={[
                      { value: 'weekly', label: t('horizon.weekly') },
                      { value: 'monthly', label: t('horizon.monthly') },
                      { value: 'quarterly', label: t('horizon.quarterly') },
                    ]}
                  />
                </Labeled>
              )}
              <RadioCardGroup
                legend={t('form.period')}
                legendHidden
                value={periodStart}
                onValueChange={(value) => {
                  setPeriodStart(value);
                  change({ deadline: periodEndOf(horizon, value) });
                }}
                options={periods.map((start, index) => ({
                  value: start,
                  label: t(index === 0 ? 'form.periodCurrent' : 'form.periodNext'),
                  description: range(start, periodEndOf(horizon, start)),
                }))}
              />
            </>
          )}
          {lock ? (
            <Banner
              tone="warning"
              title={t('locked.title')}
              dismissLabel={t('dismiss')}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={ShoppingBag}
                  onClick={() => void navigate('/shop')}
                >
                  {t('locked.shop')}
                </Button>
              }
            >
              {t('locked.body', { price: lock.price })}
            </Banner>
          ) : takenGoal ? (
            <Banner
              tone="info"
              title={t('form.takenTitle')}
              dismissLabel={t('dismiss')}
              action={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={FolderOpen}
                  onClick={() =>
                    void navigate(`/goals?horizon=${horizon}&period=${takenGoal.period_start}`)
                  }
                >
                  {t('form.takenOpen')}
                </Button>
              }
            >
              {`${takenGoal.title}. ${t('form.takenBody')}`}
            </Banner>
          ) : null}
          {started ? <Text tone="muted">{t('form.fixed')}</Text> : null}
          {rules.needsArea ? (
            <SelectField
              label={t('form.area')}
              placeholder={t('form.areaPlaceholder')}
              labels={{ empty: t('form.selectEmpty') }}
              required
              error={show('area') ? t('form.areaRequired') : undefined}
              value={draft.area || undefined}
              onValueChange={(value) => change({ area: value, habits: [] })}
              options={(tree.data ?? []).map((item) => ({
                value: item.key,
                label: nameIn(item, locale),
              }))}
            />
          ) : null}
          {rules.needsCategory ? (
            <SelectField
              label={t('form.category')}
              placeholder={t('form.categoryPlaceholder')}
              labels={{ empty: t('form.selectEmpty') }}
              required
              error={show('category') ? t('form.categoryRequired') : undefined}
              value={draft.category || undefined}
              onValueChange={(value) => change({ category: value, habits: [] })}
              options={(areaNode?.categories ?? []).map((item) => ({
                value: item.key,
                label: nameIn(item, locale),
              }))}
            />
          ) : null}
        </Part>

        <Part title={t('form.smart')}>
          <FormField
            label={t('form.name')}
            placeholder={t('form.namePlaceholder')}
            helper={t('form.nameHelper')}
            required
            maxLength={80}
            counterLabel={(count, max) => t('form.counter', { count, max })}
            errorMessages={{ valueMissing: t('form.nameShort'), tooShort: t('form.nameShort') }}
            error={
              show('titleShort')
                ? t('form.nameShort')
                : show('titleDigits')
                  ? t('form.nameDigits')
                  : undefined
            }
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <FormField
            type="multiline"
            rows={3}
            label={t('form.why')}
            placeholder={t('form.whyPlaceholder')}
            required
            maxLength={500}
            counterLabel={(count, max) => t('form.counter', { count, max })}
            errorMessages={{ valueMissing: t('form.whyRequired') }}
            error={show('why') ? t('form.whyRequired') : undefined}
            value={draft.why}
            onChange={(event) => change({ why: event.target.value })}
          />
          <FormField
            type="multiline"
            rows={3}
            label={t('form.verification')}
            placeholder={t('form.verificationPlaceholder')}
            required
            maxLength={500}
            counterLabel={(count, max) => t('form.counter', { count, max })}
            errorMessages={{ valueMissing: t('form.verificationRequired') }}
            error={show('verification') ? t('form.verificationRequired') : undefined}
            value={draft.verification}
            onChange={(event) => change({ verification: event.target.value })}
          />
          <FormField
            type="date"
            calendar={{
              labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
              locale,
              today,
            }}
            label={t('form.deadline')}
            helper={t('form.deadlineHelper')}
            placeholder={t('form.deadlinePlaceholder')}
            min={rules.firstDay}
            max={lastDay}
            outOfRangeReason={t('form.deadlineOutOfRange')}
            required
            errorMessages={{
              valueMissing: t('form.deadlineInvalid'),
              rangeUnderflow: t('form.deadlineInvalid'),
              rangeOverflow: t('form.deadlineInvalid'),
            }}
            error={show('deadline') ? t('form.deadlineInvalid') : undefined}
            value={draft.deadline}
            onChange={(event) => change({ deadline: event.target.value })}
          />
          <FormField
            type="multiline"
            rows={3}
            label={t('form.notes')}
            placeholder={t('form.notesPlaceholder')}
            maxLength={2000}
            counterLabel={(count, max) => t('form.counter', { count, max })}
            errorMessages={{}}
            value={draft.notes}
            onChange={(event) => change({ notes: event.target.value })}
          />
        </Part>

        {editId ? null : (
          <Part title={t('form.metrics')} hint={t('form.metricsHint')}>
            {draft.metrics.map((metric, index) => (
              <MetricEditor
                key={metric.key}
                index={index}
                metric={metric}
                habits={habits.filter((habit) => draft.habits.includes(habit.id))}
                planAvailable={habits.some(
                  (habit) => habit.link_type === 'calendar' && draft.habits.includes(habit.id),
                )}
                problems={tried ? (metricIssues[index] ?? []) : []}
                removable={draft.metrics.length > 1}
                onChange={(patch) =>
                  change({
                    metrics: draft.metrics.map((item) =>
                      item.key === metric.key ? { ...item, ...patch } : item,
                    ),
                  })
                }
                onRemove={() =>
                  change({ metrics: draft.metrics.filter((item) => item.key !== metric.key) })
                }
              />
            ))}
            <Button
              type="button"
              variant="secondary"
              icon={Plus}
              onClick={() => change({ metrics: [...draft.metrics, newMetric()] })}
              {...blockedBy(draft.metrics.length >= MAX_METRICS ? t('form.metricsMax') : undefined)}
            >
              {t('form.addMetric')}
            </Button>
          </Part>
        )}

        {editId ? null : (
          <Part title={t('form.habits')} hint={t('form.habitsHint')}>
            {habits.length === 0 ? (
              <Text tone="muted">{t('form.habitsEmpty')}</Text>
            ) : (
              <CheckboxGroup
                name={`${ids}-habits`}
                legend={t('form.habits')}
                legendHidden
                labels={{
                  counter: (count, max) => t('form.counter', { count, max }),
                  maxReached: t('form.habitsMax'),
                }}
                value={draft.habits}
                onValueChange={(values) => change({ habits: values })}
                options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
              />
            )}
          </Part>
        )}

        <Stack direction="horizontal" gap={3} wrap>
          <Button
            type="submit"
            icon={Check}
            {...(blocked
              ? { disabled: true as const, disabledReason: blocked }
              : busy(pending, t('form.saving')))}
          >
            {t('form.save')}
          </Button>
          <Button type="button" variant="ghost" onClick={close}>
            {t('form.close')}
          </Button>
        </Stack>
      </Stack>
    </PageTemplate>
  );
}
