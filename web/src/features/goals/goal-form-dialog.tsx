import { Banner, Button, StepDialog, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowRight, Check, FolderOpen, ShoppingBag } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import {
  GOAL_EDIT_STEPS,
  GOAL_STEPS,
  type GoalDraft,
  type GoalPlace,
  type GoalProblem,
  goalProblems,
  type GoalStep,
  METRIC_COPY,
  type CarriedSubgoal,
  type Currency,
  habitsInReach,
  includeSubgoal,
  metricProblems,
  newMetric,
  ORDER_COPY,
  PROBLEM_STEPS,
  RESCHEDULE_STEPS,
  type RescheduleDraft,
  rescheduleDraft,
  settled,
  toGoalCreate,
  withHabits,
} from '@/features/goals/goal-draft';
import {
  GoalStepFields,
  HabitsStep,
  MetricsStep,
  PeriodStep,
  type PlaceOption,
  ReasonStep,
  SubgoalsStep,
} from '@/features/goals/goal-form-steps';
import {
  creatablePeriods,
  type GoalHorizon,
  isHorizon,
  periodEndOf,
  periodStartOf,
} from '@/features/goals/goal-periods';
import {
  type Goal,
  useCreateGoal,
  useGoal,
  useGoalLocks,
  usePeriodGoals,
  useUpdateGoal,
} from '@/features/goals/use-goals';
import { usePeriodRange } from '@/features/goals/use-period-range';
import { checkpointGoalDraft } from '@/features/goals/checkpoint-goal';
import { useObjective } from '@/features/vision/use-vision';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { isLocalDate, todayIn, type WeekRule, weekRuleOf } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** What to say about the first thing missing. */
const PROBLEM_COPY = {
  area: 'form.areaRequired',
  category: 'form.categoryRequired',
  titleShort: 'form.nameShort',
  titleDigits: 'form.nameDigits',
  deadline: 'form.deadlineInvalid',
  why: 'form.whyRequired',
  verification: 'form.verificationRequired',
} as const satisfies Record<GoalProblem, string>;

function optionsOf(
  items: readonly { key: string; name_es: string; name_en: string }[],
  locale: string,
): PlaceOption[] {
  return items.map((item) => ({
    value: item.key,
    label: locale.startsWith('en') ? item.name_en : item.name_es,
  }));
}

/** The first metric that still lacks something, which opens by itself. */
const firstUnfinished = (draft: GoalDraft) =>
  draft.metrics.find((metric) => metricProblems(metric).length > 0)?.key;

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

/** Where the form starts: the goal's place and its first draft, known once the data arrived. */
interface FormStart {
  source: Goal | undefined;
  /** The checkpoint of the vision this goal plans, with what to call it (flow 21, step 7). */
  checkpoint: { id: string; objective: string; saves: Currency | undefined } | undefined;
  editGoal: Goal | undefined;
  parent: Goal | undefined;
  subgoalOf: string | null;
  parentId: string | null;
  horizon: GoalHorizon;
  periodStart: string;
  draft: GoalDraft;
  /** The sub-goals of the failed goal, in a reschedule. */
  subgoals: CarriedSubgoal[];
}

/**
 * The form of `/goals/new` and `/goals/:id/edit` (flow 13), a dialog over the current screen: the
 * period and area (or the parent's), the SMART fields, the habits that count and one to five
 * metrics, a step each. A step opens once the earlier ones are complete. A taken or locked period
 * says so before anything is typed; once the period started, editing keeps to the texts and a later
 * deadline (R26). Online only (R30).
 */
export function GoalFormDialog({ id: editId, params, ...dialog }: FormDialogProps) {
  const me = useMe();
  const tree = useLifeTree();
  const editing = useGoal(editId);
  const subgoalOf = params.get('subgoal_of_id');
  const parentId = params.get('parent_id');
  const above = useGoal(subgoalOf ?? parentId ?? undefined);
  const rescheduledFrom = params.get('rescheduled_from');
  const failed = useGoal(rescheduledFrom ?? undefined);
  const online = useOnline();
  const checkpointId = params.get('checkpoint');
  const objective = useObjective(
    checkpointId ? (params.get('objective') ?? undefined) : undefined,
    todayIn(me.data?.timezone ?? 'UTC'),
    online,
  );

  // The goal the form starts from cannot be read: there is nothing to show, so say why and leave.
  const error = editing.error ?? above.error ?? failed.error ?? objective.error;
  const left = useRef(false);
  const { onClose } = dialog;
  useEffect(() => {
    if (!error || left.current) return;
    left.current = true;
    toast(describeError(error), { tone: 'info' });
    onClose();
  }, [error, onClose]);

  const user = me.data;
  // The first period that is free, so a reschedule never opens on a taken one (decision 7).
  const nearest =
    user && failed.data
      ? creatablePeriods(failed.data.horizon, todayIn(user.timezone), weekRuleOf(user))[0]
      : '';
  const nearestTaken = usePeriodGoals(
    failed.data?.horizon ?? 'monthly',
    nearest,
    online && Boolean(nearest),
  );
  const waiting =
    tree.isPending ||
    (editId && !editing.data) ||
    ((subgoalOf || parentId) && !above.data) ||
    (rescheduledFrom && (!failed.data || nearestTaken.isLoading)) ||
    (checkpointId && !objective.data);
  if (waiting || !user) return null;

  const today = todayIn(user.timezone);
  const weekRule = weekRuleOf(user);
  const parent = above.data;
  const editGoal = editing.data;
  const source = failed.data;
  const asked = params.get('horizon');
  const horizon: GoalHorizon =
    editGoal?.horizon ??
    source?.horizon ??
    (subgoalOf ? parent?.horizon : undefined) ??
    (isHorizon(asked) ? asked : 'monthly');
  const checkpoint = objective.data?.checkpoints.find((item) => item.id === checkpointId);
  const periods = creatablePeriods(horizon, today, weekRule);
  const askedStart = params.get('period_start');
  const requested =
    askedStart && isLocalDate(askedStart) ? periodStartOf(horizon, askedStart, weekRule) : '';
  const periodStart =
    editGoal?.period_start ??
    checkpoint?.period_start ??
    (subgoalOf ? parent?.period_start : undefined) ??
    (parentId && requested
      ? requested
      : periods.includes(requested)
        ? requested
        : periods[source && nearestTaken.data?.length ? 1 : 0]);
  const replacing = source && rescheduleDraft(source, periodEndOf(horizon, periodStart, weekRule));
  const draft = editGoal
    ? draftOf(editGoal)
    : replacing
      ? replacing.draft
      : objective.data && checkpoint
        ? checkpointGoalDraft(objective.data, checkpoint)
        : emptyDraft(periodEndOf(horizon, periodStart, weekRule), parent?.area ?? '');
  return (
    <GoalForm
      {...dialog}
      today={today}
      weekRule={weekRule}
      start={{
        source,
        editGoal,
        parent,
        subgoalOf,
        parentId,
        horizon,
        periodStart,
        draft,
        subgoals: replacing?.subgoals ?? [],
        checkpoint:
          objective.data && checkpoint
            ? {
                id: checkpoint.id,
                objective: objective.data.title,
                saves:
                  objective.data.savings_plans > 0 ? (objective.data.currency ?? 'cop') : undefined,
              }
            : undefined,
      }}
    />
  );
}

function GoalForm({
  today,
  weekRule,
  start: given,
  onClose,
  onDirtyChange,
  onSaved,
}: Omit<FormDialogProps, 'id' | 'params'> & {
  today: string;
  weekRule: WeekRule;
  start: FormStart;
}) {
  const { t, i18n } = useTranslation('goals');
  const locale = i18n.language;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const online = useOnline();
  const tree = useLifeTree();
  const locks = useGoalLocks(online);
  const create = useCreateGoal();
  const update = useUpdateGoal();
  const range = usePeriodRange();
  // A refetch while the form is open never replaces what it started from.
  const [start] = useState(given);
  const { source, editGoal, parent, subgoalOf, parentId, checkpoint } = start;
  const [horizon, setHorizon] = useState<GoalHorizon>(start.horizon);
  const [periodStart, setPeriodStart] = useState(start.periodStart);
  const [form, setForm] = useState<RescheduleDraft>(() => ({
    draft: start.draft,
    subgoals: start.subgoals,
  }));
  const { draft: goalDraft, subgoals } = form;
  // A sub-goal of a reschedule is edited with the same steps, inside its own step.
  const [openSubgoal, setOpenSubgoal] = useState<string>();
  const subgoal = subgoals.find((item) => item.id === openSubgoal);
  const draft = subgoal?.draft ?? goalDraft;
  const asSubgoal = Boolean(subgoalOf ?? subgoal);
  const steps: readonly GoalStep[] = editGoal
    ? GOAL_EDIT_STEPS
    : subgoals.length > 0 && !subgoal
      ? RESCHEDULE_STEPS
      : GOAL_STEPS;
  const [step, setStep] = useState<GoalStep>(editGoal ? 'goal' : 'period');
  const [openMetric, setOpenMetric] = useState(() => firstUnfinished(start.draft));
  const [saveError, setSaveError] = useState<string>();

  const place: GoalPlace | null = subgoalOf
    ? { kind: 'subgoal', of: subgoalOf }
    : editGoal
      ? null
      : source
        ? { kind: 'goal', horizon, periodStart, parent: source.parent, rescheduledFrom: source.id }
        : {
            kind: 'goal',
            horizon,
            periodStart,
            parent: parentId,
            ...(checkpoint ? { checkpoint: checkpoint.id } : {}),
          };
  const lastDay = periodEndOf(horizon, periodStart, weekRule);
  const firstDay = today > periodStart ? today : periodStart;
  const started = Boolean(editGoal && today >= editGoal.period_start);
  const creatingParent = !editGoal && !subgoalOf;
  const taken = usePeriodGoals(horizon, periodStart, online && creatingParent);
  const takenGoal = creatingParent ? taken.data?.[0] : undefined;
  const lock = creatingParent ? locks.data?.find((item) => item.horizon === horizon) : undefined;

  const branches = useMemo(() => branchesOf(tree.data ?? []), [tree.data]);
  const area = goalDraft.area || parent?.area || '';
  const anyArea = Boolean(checkpoint ?? source?.checkpoint);
  const habits =
    useLiveQuery(
      async () =>
        (await db.habits.toArray()).filter((habit) => {
          if (habit.status !== 'active') return false;
          // The goal of a checkpoint takes habits of any area (R34).
          if (anyArea) return true;
          const branch = branches.get(habit.subcategory);
          if (!branch || branch.area.key !== area) return false;
          return !asSubgoal || !draft.category || branch.category.key === draft.category;
        }),
      [branches, area, asSubgoal, draft.category, anyArea],
    ) ?? [];
  // A habit goes in the goal or in one of its sub-goals: the others do not offer it.
  const elsewhere = new Set(habitsInReach(form).filter((habit) => !draft.habits.includes(habit)));
  const offered = habits.filter((habit) => !elsewhere.has(habit.id));
  /** What the metrics of the draft being edited can follow. */
  const reachOf = (chosen: string[]) => (subgoal ? chosen : [...chosen, ...elsewhere]);
  const planWith = (chosen: string[]) =>
    habits.some((habit) => habit.link_type === 'calendar' && chosen.includes(habit.id));

  // A sub-goal and a goal that replaces a failed one read the savings of the same objective.
  const plannedBy = (subgoalOf ? parent : source)?.checkpoint;
  const savesAbove = useLiveQuery(async () => {
    const row = plannedBy ? await db.checkpoints.get(plannedBy) : undefined;
    if (!row || !(await db.savings_plans.where('objective').equals(row.objective).count())) return;
    return (await db.objectives.get(row.objective))?.currency ?? 'cop';
  }, [plannedBy]);
  const savingsCurrency = checkpoint?.saves ?? savesAbove;

  const change = (patch: Partial<GoalDraft>) =>
    setForm((value) => {
      if (!subgoal) return { ...value, draft: { ...value.draft, ...patch } };
      return settled({
        ...value,
        subgoals: value.subgoals.map((item) =>
          item.id === subgoal.id ? { ...item, draft: { ...item.draft, ...patch } } : item,
        ),
      });
    });
  /** What changes in every sub-goal with the period or the area of the goal. */
  const changeSubgoals = (patch: (draft: GoalDraft) => Partial<GoalDraft>) =>
    setForm((value) => ({
      ...value,
      subgoals: value.subgoals.map((item) => ({
        ...item,
        draft: { ...item.draft, ...patch(item.draft) },
      })),
    }));
  const dirty =
    JSON.stringify([form, horizon, periodStart]) !==
    JSON.stringify([
      { draft: start.draft, subgoals: start.subgoals },
      start.horizon,
      start.periodStart,
    ]);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const rules = {
    needsArea: creatingParent && !parentId && !checkpoint && !subgoal,
    needsCategory: asSubgoal,
    firstDay: started && editGoal ? editGoal.deadline : firstDay,
    lastDay,
  };
  const problems = goalProblems(draft, rules);
  const blocked = !online
    ? t('form.offlineReason')
    : lock
      ? t('locked.reason')
      : takenGoal
        ? t('form.takenTitle')
        : undefined;

  const incomplete = (item: CarriedSubgoal) =>
    goalProblems(item.draft, { needsArea: false, needsCategory: true, firstDay, lastDay }).length >
      0 || firstUnfinished(item.draft) !== undefined;

  /** The first thing a step still needs, in words. */
  const missing = (item: GoalStep): string | undefined => {
    if (item === 'period' && blocked) return blocked;
    if (item === 'subgoals') {
      const pending = subgoals.find((value) => value.included && incomplete(value));
      return pending && t('form.subgoalPending', { goal: pending.draft.title });
    }
    if (item === 'metrics') {
      const metric = draft.metrics.find((value) => metricProblems(value).length > 0);
      const [problem] = metric ? metricProblems(metric) : [];
      if (!metric || !problem) return undefined;
      if (metric.key !== openMetric) return t('form.metricsPending');
      return t(
        problem === 'order'
          ? ORDER_COPY[metric.kind === 'outcome' ? metric.direction : 'process']
          : METRIC_COPY[problem],
      );
    }
    const problem = problems.find((value) => PROBLEM_STEPS[value] === item);
    return problem && t(PROBLEM_COPY[problem]);
  };
  const position = steps.indexOf(step);
  const next = steps[position + 1];
  const previous = steps[position - 1];
  const here = missing(step);
  const label = (item: GoalStep) =>
    t(item === 'period' && asSubgoal ? 'form.steps.category' : `form.steps.${item}`);
  const editSubgoal = (id: string) => {
    const item = subgoals.find((value) => value.id === id);
    setOpenSubgoal(id);
    setOpenMetric(item && firstUnfinished(item.draft));
    setStep('period');
  };
  const leaveSubgoal = () => {
    setOpenSubgoal(undefined);
    setOpenMetric(firstUnfinished(goalDraft));
    setStep('subgoals');
  };

  const save = async () => {
    if (blocked || steps.some((item) => missing(item))) return;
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
        await create.mutateAsync(toGoalCreate(draft, place, subgoals));
      }
      // The toast leads to the goal only when the screen under the form does not show it.
      const screen = new URLSearchParams(search);
      const shown =
        editGoal !== undefined ||
        (pathname === '/goals' &&
          screen.get('horizon') === horizon &&
          (screen.get('period') ?? creatablePeriods(horizon, today, weekRule)[0]) === periodStart);
      toast(t('form.saved'), {
        tone: 'success',
        ...(shown
          ? {}
          : {
              undoLabel: t('form.see'),
              onUndo: () => void navigate(`/goals?horizon=${horizon}&period=${periodStart}`),
            }),
      });
      onSaved();
    } catch (error) {
      if (isApiError(error) && error.code === 'goal_period_taken') {
        void taken.refetch();
        setStep('period');
        return;
      }
      if (isApiError(error) && error.code === 'goal_creation_locked') {
        void locks.refetch();
        setStep('period');
        return;
      }
      const known = isApiError(error) ? t(`form.errors.${error.code}`, { defaultValue: '' }) : '';
      setSaveError(known || describeError(error));
      // The list of metrics leaves room for the notice.
      setOpenMetric(undefined);
    }
  };

  const pending = create.isPending || update.isPending;
  const notice = lock ? (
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
      {t('form.lockedBody', { price: lock.price })}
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
      {takenGoal.title}
    </Banner>
  ) : undefined;

  const fixedPeriod = `${t(`horizonGoal.${horizon}`)} · ${range(horizon, periodStart)}`;
  const areaNode = (tree.data ?? []).find((item) => item.key === area);
  const fields: Record<GoalStep, () => ReactNode> = {
    period: () => (
      <PeriodStep
        about={
          subgoal || (subgoalOf && parent)
            ? t('form.subgoalOf', { goal: subgoal ? goalDraft.title : parent?.title })
            : parent
              ? `${t('form.parent', { goal: parent.title })} · ${fixedPeriod}`
              : source
                ? `${t('form.rescheduledFrom', { goal: source.title })} · ${t(`horizonGoal.${horizon}`)}`
                : checkpoint
                  ? `${t('form.fromCheckpoint', { objective: checkpoint.objective })} · ${fixedPeriod}`
                  : undefined
        }
        horizonFixed={Boolean(parent ?? source ?? checkpoint)}
        periodFixed={Boolean(parent ?? checkpoint ?? subgoal)}
        horizon={horizon}
        periodStart={periodStart}
        today={today}
        weekRule={weekRule}
        onPeriod={(value, from) => {
          setHorizon(value);
          setPeriodStart(from);
          const deadline = periodEndOf(value, from, weekRule);
          change({ deadline });
          changeSubgoals(() => ({ deadline }));
        }}
        notice={notice}
        place={
          rules.needsArea
            ? {
                kind: 'area',
                value: draft.area,
                options: optionsOf(tree.data ?? [], locale),
                onChange: (value) => {
                  change({ area: value, ...withHabits(draft, [], false) });
                  changeSubgoals((item) => ({ category: '', ...withHabits(item, [], false) }));
                },
              }
            : rules.needsCategory
              ? {
                  kind: 'category',
                  value: draft.category,
                  options: optionsOf(areaNode?.categories ?? [], locale),
                  onChange: (value) => change({ category: value, ...withHabits(draft, [], false) }),
                }
              : undefined
        }
      />
    ),
    goal: () => (
      <GoalStepFields
        draft={draft}
        change={change}
        problems={problems}
        rules={rules}
        today={today}
        about={editGoal && (started ? `${fixedPeriod}. ${t('form.fixed')}` : fixedPeriod)}
      />
    ),
    reason: () => <ReasonStep draft={draft} change={change} />,
    habits: () => (
      <HabitsStep
        habits={offered}
        value={draft.habits}
        onChange={(chosen) => {
          const reach = reachOf(chosen);
          change(withHabits(draft, chosen, planWith(reach), reach));
        }}
      />
    ),
    subgoals: () => (
      <SubgoalsStep
        subgoals={subgoals}
        incomplete={incomplete}
        onInclude={(id, include) => setForm((value) => includeSubgoal(value, id, include))}
        onEdit={editSubgoal}
      />
    ),
    metrics: () => (
      <MetricsStep
        metrics={draft.metrics}
        onChange={(metrics) => change({ metrics })}
        habits={habits.filter((habit) => reachOf(draft.habits).includes(habit.id))}
        planAvailable={planWith(reachOf(draft.habits))}
        tasksAvailable={!asSubgoal}
        savingsAvailable={savingsCurrency !== undefined}
        savingsCurrency={savingsCurrency ?? 'cop'}
        openKey={openMetric}
        onOpen={(key) => {
          setSaveError(undefined);
          setOpenMetric(key);
        }}
      />
    ),
  };

  return (
    <StepDialog
      open
      title={t(
        editGoal
          ? 'form.editTitle'
          : subgoal
            ? 'form.subgoalEditTitle'
            : source
              ? 'form.rescheduleTitle'
              : subgoalOf
                ? 'form.newSubgoal'
                : 'form.newTitle',
      )}
      closeLabel={t('dismiss')}
      onClose={onClose}
      closeDisabledReason={pending ? t('form.saving') : undefined}
      busy={pending}
      progress={{
        name: t('form.steps.name'),
        label: t('form.steps.progress', {
          step: position + 1,
          total: steps.length,
          name: label(step),
        }),
        step: position + 1,
        total: steps.length,
      }}
      {...(previous
        ? { back: { label: t('form.steps.back'), onBack: () => setStep(previous) } }
        : subgoal
          ? { back: { label: t('form.steps.subgoals'), onBack: leaveSubgoal } }
          : {})}
      banner={
        !online && position === 0 ? (
          <Banner tone="info" title={t('title')} dismissLabel={t('dismiss')} action={null}>
            {t('offline')}
          </Banner>
        ) : saveError && !next ? (
          <Banner
            tone="error"
            title={t('form.failedTitle')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {saveError}
          </Banner>
        ) : undefined
      }
      onSubmit={(event) => {
        event.preventDefault();
        if (here) return;
        if (next) setStep(next);
        else if (subgoal) leaveSubgoal();
        else void save();
      }}
      actions={
        next ? (
          <Button type="submit" icon={ArrowRight} {...blockedBy(here)}>
            {t('form.steps.next')}
          </Button>
        ) : (
          <Button
            type="submit"
            icon={Check}
            {...(pending ? busy(pending, t('form.saving')) : blockedBy(blocked ?? here))}
          >
            {t(subgoal ? 'form.subgoalDone' : 'form.save')}
          </Button>
        )
      }
    >
      {fields[step]()}
    </StepDialog>
  );
}
