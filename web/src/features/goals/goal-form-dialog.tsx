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
  PLACED_GOAL_STEPS,
  PROBLEM_STEPS,
  RESCHEDULE_STEPS,
  SUBGOAL_STEPS,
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
  PlaceStep,
  ReasonStep,
  SubgoalsStep,
} from '@/features/goals/goal-form-steps';
import {
  creatablePeriods,
  quarterClosesOn,
  quarterCreatable,
  type GoalHorizon,
  isHorizon,
  MAX_GOALS_PER_PERIOD,
  opensOn,
  periodEndOf,
  periodStartOf,
} from '@/features/goals/goal-periods';
import {
  type Goal,
  useAllGoals,
  useCreateGoal,
  useGoal,
  useGoalLocks,
  useUpdateGoal,
} from '@/features/goals/use-goals';
import { goalsPath, goalsViewOf, viewHolds } from '@/features/goals/goals-view';
import { quarterNumber, useGoalQuarter } from '@/features/goals/use-goal-quarter';
import { usePeriodRange } from '@/features/goals/use-period-range';
import { checkpointGoalDraft } from '@/features/goals/checkpoint-goal';
import { useObjective, useVision } from '@/features/vision/use-vision';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { branchesOf, nameIn } from '@/features/habits/habit-list/habit-groups';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import {
  formatLocalDate,
  isLocalDate,
  todayIn,
  type WeekRule,
  weekRuleOf,
} from '@/shared/lib/dates';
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
    objective: '',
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
    objective: goal.objective?.id ?? '',
    area: goal.area,
    category: goal.category ?? '',
    title: goal.title,
    why: goal.why,
    verification: goal.verification,
    deadline: goal.deadline,
    notes: goal.notes ?? '',
    metrics: [],
    habits: goal.habits,
  };
}

/** Whether a period of a horizon has no room for another goal (R26). */
const isFull = (goals: readonly Goal[] | undefined, horizon: GoalHorizon, start: string) =>
  (goals ?? []).filter((goal) => goal.horizon === horizon && goal.period_start === start).length >=
  MAX_GOALS_PER_PERIOD;

/** The view of Vision that holds the objectives of a quarter. */
const quarterView = (start: string) =>
  `/vision?year=${start.slice(0, 4)}&view=plan&quarter=${Math.ceil(Number(start.slice(5, 7)) / 3)}`;

/** Where the form starts: the goal's place and its first draft, known once the data arrived. */
interface FormStart {
  source: Goal | undefined;
  /** The checkpoint of the vision this goal plans, with what to call it (flow 21, step 7). */
  checkpoint:
    { id: string; objectiveId: string; objective: string; saves: Currency | undefined } | undefined;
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
 * period, where it leads (objective, area and category), the SMART fields, the habits that count and
 * one to five metrics, a step each. A step opens once the earlier ones are complete. A full or locked
 * period says so before anything is typed; once the period started, editing keeps to the texts, where
 * it leads and a later deadline (R26). A quarter is an objective: the Quarter view of
 * Vision opens it, from a checkpoint or on its own (R34). Online only (R30).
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
  // The month of an objective whose goal starts from it: unlike a quarter, it does not become it.
  const monthId = params.get('month');
  const objective = useObjective(
    checkpointId || monthId ? (params.get('objective') ?? undefined) : undefined,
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
  const goals = useAllGoals(online);
  const waiting =
    tree.isPending ||
    (editId && !editing.data) ||
    ((subgoalOf || parentId) && !above.data) ||
    (rescheduledFrom && (!failed.data || goals.isLoading)) ||
    ((checkpointId || monthId) && !objective.data);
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
  const month = objective.data?.checkpoints.find((item) => item.id === monthId);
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
        : // A reschedule opens on the first period with room (decision 7).
          ((source && isFull(goals.data, horizon, periods[0]) ? periods[1] : undefined) ??
          periods[0]));
  const replacing = source && rescheduleDraft(source, periodEndOf(horizon, periodStart, weekRule));
  const draft = editGoal
    ? draftOf(editGoal)
    : replacing
      ? replacing.draft
      : objective.data && checkpoint
        ? checkpointGoalDraft(objective.data, checkpoint)
        : objective.data && month
          ? // Its habits stay in the month.
            { ...checkpointGoalDraft(objective.data, month), habits: [] }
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
                objectiveId: objective.data.id,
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
  const quarterOf = useGoalQuarter();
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
      : asSubgoal
        ? SUBGOAL_STEPS
        : parentId || checkpoint
          ? PLACED_GOAL_STEPS
          : GOAL_STEPS;
  const [step, setStep] = useState<GoalStep>(() => steps[0] ?? 'goal');
  const [openMetric, setOpenMetric] = useState(() => firstUnfinished(start.draft));
  const [saveError, setSaveError] = useState<string>();

  const place: GoalPlace | null = subgoalOf
    ? { kind: 'subgoal', of: subgoalOf }
    : editGoal
      ? null
      : source
        ? {
            kind: 'goal',
            horizon,
            periodStart,
            // The objective says which quarter a month hangs from.
            parent:
              horizon === 'monthly' && goalDraft.objective
                ? null
                : goalDraft.objective === (source.objective?.id ?? '')
                  ? source.parent
                  : null,
            rescheduledFrom: source.id,
          }
        : {
            kind: 'goal',
            horizon,
            periodStart,
            parent: parentId ?? (goalDraft.quarter || null),
            ...(checkpoint ? { checkpoint: checkpoint.id } : {}),
          };
  const lastDay = periodEndOf(horizon, periodStart, weekRule);
  const firstDay = today > periodStart ? today : periodStart;
  const started = Boolean(editGoal && today >= editGoal.period_start);
  const creatingParent = !editGoal && !subgoalOf;
  const goals = useAllGoals(online && creatingParent);
  const full = creatingParent && isFull(goals.data, horizon, periodStart);
  const lock = creatingParent ? locks.data?.find((item) => item.horizon === horizon) : undefined;

  const quarterly = horizon === 'quarterly';
  // A quarter is planned ahead: the reason stands until another one can be chosen (R34).
  const closed =
    creatingParent && quarterly && !quarterCreatable(periodStart, today)
      ? t('quarter.closed', {
          date: formatLocalDate(quarterClosesOn(periodStart), locale, {
            day: 'numeric',
            month: 'long',
          }),
        })
      : undefined;
  // The open objectives of the year; the one it already has stays as an option.
  const vision = useVision(Number(periodStart.slice(0, 4)), today, online);
  const own = (editGoal ?? source)?.objective;
  const objectives: { id: string; title: string; area: string }[] = (
    vision.data?.objectives ?? []
  ).filter(
    ({ id, status, deadline }) =>
      id === own?.id || ((status === 'planned' || status === 'active') && deadline >= periodStart),
  );
  const row = (vision.data?.objectives ?? []).find(({ id }) => id === goalDraft.objective);
  // Another period, or a reschedule, can leave the chosen objective behind.
  const outdated =
    !editGoal &&
    !quarterly &&
    Boolean(goalDraft.objective && vision.data) &&
    !(row && (row.status === 'planned' || row.status === 'active') && row.deadline >= periodStart);
  if (own && !objectives.some(({ id }) => id === own.id))
    objectives.unshift({ ...own, area: start.draft.area });

  // A month can also hang from a main objective of its quarter that no objective of the year has.
  const quarters =
    creatingParent && !source && horizon === 'monthly'
      ? (goals.data ?? []).filter(
          (goal) =>
            goal.horizon === 'quarterly' &&
            goal.status === 'active' &&
            !goal.objective &&
            goal.period_start <= periodStart &&
            goal.period_end >= periodStart,
        )
      : [];
  // Once created it keeps hanging from it while it is for no objective of the year.
  const hangsFrom = editGoal && !editGoal.objective ? quarterOf(editGoal) : undefined;

  const branches = useMemo(() => branchesOf(tree.data ?? []), [tree.data]);
  const area = goalDraft.area || parent?.area || '';
  // A goal for an objective takes habits of any area (R34).
  const objectiveId =
    checkpoint?.objectiveId ??
    (goalDraft.objective || parent?.objective?.id || (quarterly && source?.objective?.id) || '');
  const anyArea = Boolean(objectiveId || source?.checkpoint);
  const habits =
    useLiveQuery(
      async () =>
        (await db.habits.toArray()).filter((habit) => {
          if (habit.status !== 'active') return false;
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

  // Its metrics can read what the savings plans of its objective add up.
  const savesAbove = useLiveQuery(async () => {
    if (!objectiveId || !(await db.savings_plans.where('objective').equals(objectiveId).count()))
      return;
    return (await db.objectives.get(objectiveId))?.currency ?? 'cop';
  }, [objectiveId]);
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
    needsArea:
      creatingParent && !parentId && !checkpoint && !subgoal && !draft.objective && !draft.quarter,
    // An objective of the quarter may leave it empty.
    needsCategory: asSubgoal || !quarterly,
    firstDay: started && editGoal ? editGoal.deadline : firstDay,
    lastDay,
  };
  const problems = goalProblems(draft, rules);
  const blocked = !online
    ? t('form.offlineReason')
    : lock
      ? t('locked.reason', { goals: t(`locked.goals.${lock.horizon}`) })
      : (closed ?? (full ? t(quarterly ? 'quarter.full' : 'form.fullTitle') : undefined));

  const opens = opensOn(horizon, periodStart);
  const forObjective = Boolean(goalDraft.objective || (parentId && parent?.checkpoint));
  const tooEarly =
    creatingParent && !source && !checkpoint && !subgoal && forObjective && today < opens
      ? t('form.opensOn', {
          date: formatLocalDate(opens, locale, { day: 'numeric', month: 'long' }),
        })
      : undefined;

  const incomplete = (item: CarriedSubgoal) =>
    goalProblems(item.draft, { needsArea: false, needsCategory: true, firstDay, lastDay }).length >
      0 || firstUnfinished(item.draft) !== undefined;

  /** The first thing a step still needs, in words. */
  const missing = (item: GoalStep): string | undefined => {
    if (item === steps[0] && blocked) return blocked;
    if (item === 'place' && !subgoal && outdated) return t('form.objectiveOutdated');
    if (item === 'place' && tooEarly) return tooEarly;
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
    // A sub-goal asks for its category with its title.
    const problem = problems.find((value) => {
      const home = PROBLEM_STEPS[value];
      return (home === 'place' && asSubgoal ? 'goal' : home) === item;
    });
    return problem && t(PROBLEM_COPY[problem]);
  };
  const position = steps.indexOf(step);
  const next = steps[position + 1];
  const previous = steps[position - 1];
  const here = missing(step);
  const editSubgoal = (id: string) => {
    const item = subgoals.find((value) => value.id === id);
    setOpenSubgoal(id);
    setOpenMetric(item && firstUnfinished(item.draft));
    setStep('goal');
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
      let saved: Goal | undefined;
      if (editGoal) {
        await update.mutateAsync({
          id: editGoal.id,
          body: {
            title: draft.title.trim(),
            why: draft.why.trim(),
            verification: draft.verification.trim(),
            notes: draft.notes.trim() || null,
            deadline: draft.deadline,
            category: draft.category || null,
            ...(quarterly ? {} : { objective: draft.objective || null }),
            updated_at: editGoal.updated_at,
          },
        });
      } else if (place) {
        saved = await create.mutateAsync(toGoalCreate(draft, place, subgoals));
      }
      // The toast leads to the goal only when the screen under the form does not show it.
      const shown = quarterly
        ? pathname + search === quarterView(periodStart)
        : pathname === '/goals' &&
          viewHolds(
            goalsViewOf(new URLSearchParams(search), today, weekRule),
            horizon,
            periodStart,
          );
      const savedId = saved?.id;
      toast(t(quarterly ? 'quarter.saved' : 'form.saved'), {
        tone: 'success',
        ...(shown || !savedId
          ? {}
          : {
              undoLabel: t('form.see'),
              onUndo: () => void navigate(`/goals/${savedId}`),
            }),
      });
      onSaved();
    } catch (error) {
      if (isApiError(error) && error.code === 'goal_limit_reached' && creatingParent) {
        void goals.refetch();
        setStep(steps[0] ?? 'goal');
        return;
      }
      if (isApiError(error) && error.code === 'goal_creation_locked') {
        void locks.refetch();
        setStep(steps[0] ?? 'goal');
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
      title={t('locked.title', { goals: t(`locked.goals.${lock.horizon}`) })}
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
  ) : closed ? (
    <Banner tone="info" title={t('quarter.closedTitle')} dismissLabel={t('dismiss')} action={null}>
      {closed}
    </Banner>
  ) : full ? (
    <Banner
      tone="info"
      title={t(quarterly ? 'quarter.full' : 'form.fullTitle')}
      dismissLabel={t('dismiss')}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={FolderOpen}
          onClick={() =>
            void navigate(quarterly ? quarterView(periodStart) : goalsPath(horizon, periodStart))
          }
        >
          {t(quarterly ? 'quarter.fullOpen' : 'form.fullOpen')}
        </Button>
      }
    >
      {t('form.fullBody')}
    </Banner>
  ) : undefined;

  const fixedPeriod = `${t(`horizonGoal.${horizon}`)} · ${range(horizon, periodStart)}`;
  const areaNode = (tree.data ?? []).find((item) => item.key === area);
  const category = {
    required: rules.needsCategory,
    value: draft.category,
    options: optionsOf(areaNode?.categories ?? [], locale),
    onChange: (value: string) =>
      change({ category: value, ...(asSubgoal ? withHabits(draft, [], false) : {}) }),
  };
  const fields: Record<GoalStep, () => ReactNode> = {
    period: () => (
      <PeriodStep
        about={
          parent
            ? `${t('form.parent', { goal: parent.title })} · ${fixedPeriod}`
            : source
              ? `${t('form.rescheduledFrom', { goal: source.title })} · ${t(`horizonGoal.${horizon}`)}`
              : checkpoint
                ? `${t('form.fromCheckpoint', { objective: checkpoint.objective })} · ${fixedPeriod}`
                : undefined
        }
        horizonFixed={quarterly || Boolean(parent ?? source ?? checkpoint)}
        periodFixed={Boolean(parent ?? checkpoint)}
        horizon={horizon}
        periodStart={periodStart}
        today={today}
        weekRule={weekRule}
        onPeriod={(value, from) => {
          setHorizon(value);
          setPeriodStart(from);
          const deadline = periodEndOf(value, from, weekRule);
          // Another period can be of another quarter, which has other objectives.
          const stays =
            value === 'monthly' &&
            quarters.some(
              (goal) =>
                goal.id === draft.quarter && goal.period_start <= from && goal.period_end >= from,
            );
          change({ deadline, ...(draft.quarter && !stays ? { quarter: '' } : {}) });
          changeSubgoals(() => ({ deadline }));
        }}
        // Offline the dialog already says why nothing can be saved.
        notice={online ? notice : undefined}
      />
    ),
    place: () => (
      <>
        {/* With the period decided it has no step of its own: this one tells it. */}
        {steps.includes('period') || editGoal ? null : fields.period()}
        <PlaceStep
          about={
            areaNode && !rules.needsArea
              ? t('form.areaFixed', { area: nameIn(areaNode, locale) })
              : undefined
          }
          objective={
            asSubgoal || quarterly || parentId
              ? undefined
              : {
                  value: draft.objective || draft.quarter || '',
                  options: [
                    ...objectives.map(({ id, title }) => ({ value: id, label: title })),
                    ...quarters.map(({ id, title, period_start: from }) => ({
                      value: id,
                      label: t('card.ofQuarter', {
                        objective: title,
                        quarter: quarterNumber(from),
                      }),
                    })),
                  ],
                  ...(hangsFrom
                    ? {
                        noneLabel: t('card.ofQuarter', {
                          objective: hangsFrom.title,
                          quarter: hangsFrom.quarter,
                        }),
                      }
                    : {}),
                  onChange: (value) => {
                    const quarter = quarters.find(({ id }) => id === value);
                    const picked = quarter ?? objectives.find(({ id }) => id === value);
                    const moved = Boolean(picked && picked.area !== draft.area);
                    change({
                      objective: quarter ? '' : value,
                      quarter: quarter?.id ?? '',
                      ...(picked && moved ? { area: picked.area, category: '' } : {}),
                      // Without an objective the goal takes habits of its area only.
                      ...(editGoal || (picked && !quarter && !moved)
                        ? {}
                        : withHabits(draft, [], false)),
                    });
                    if (moved)
                      changeSubgoals((item) => ({ category: '', ...withHabits(item, [], false) }));
                  },
                }
          }
          area={
            rules.needsArea
              ? {
                  value: draft.area,
                  options: optionsOf(tree.data ?? [], locale),
                  onChange: (value) => {
                    change({ area: value, category: '', ...withHabits(draft, [], false) });
                    changeSubgoals((item) => ({ category: '', ...withHabits(item, [], false) }));
                  },
                }
              : undefined
          }
          category={category}
        />
      </>
    ),
    goal: () => (
      <GoalStepFields
        draft={draft}
        change={change}
        problems={problems}
        rules={rules}
        today={today}
        about={
          editGoal
            ? started
              ? `${fixedPeriod}. ${t('form.fixed')}`
              : fixedPeriod
            : asSubgoal
              ? t('form.subgoalOf', { goal: subgoal ? goalDraft.title : parent?.title })
              : undefined
        }
        category={asSubgoal ? category : undefined}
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
        failed={saveError !== undefined}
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
                : quarterly
                  ? 'quarter.newTitle'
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
          name: t(`form.steps.${step}`),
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
