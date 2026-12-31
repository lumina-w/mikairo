import {
  Button,
  Checkbox,
  CheckboxGroup,
  FormField,
  IconButton,
  ListRow,
  PeriodNavigator,
  RadioCardGroup,
  SearchField,
  SegmentedControl,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { List, Pencil, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type CarriedSubgoal,
  type GoalDraft,
  type GoalProblem,
  type GoalRules,
  MAX_METRICS,
  type MetricDraft,
  metricProblems,
  newMetric,
  type Currency,
} from '@/features/goals/goal-draft';
import { creatablePeriods, type GoalHorizon, isHorizon } from '@/features/goals/goal-periods';
import { usePeriodRange } from '@/features/goals/use-period-range';
import { type LinkedHabit, MetricEditor } from '@/features/goals/metric-editor';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import type { WeekRule } from '@/shared/lib/dates';
import { formatNumber } from '@/shared/lib/format';

type Change = (patch: Partial<GoalDraft>) => void;

/** A choice of the first step, such as an area, already named in the person's language. */
export interface PlaceOption {
  value: string;
  label: string;
}

/**
 * The horizon and the period. Whatever is already decided, such as the goal above, is told instead
 * of asked, and a period that cannot be used says why.
 */
export function PeriodStep({
  about,
  horizonFixed,
  periodFixed,
  horizon,
  periodStart,
  today,
  weekRule,
  onPeriod,
  notice,
}: {
  /** What the goal hangs from or replaces. */
  about: string | undefined;
  horizonFixed: boolean;
  periodFixed: boolean;
  horizon: GoalHorizon;
  periodStart: string;
  today: string;
  weekRule: WeekRule;
  onPeriod: (horizon: GoalHorizon, start: string) => void;
  /** Why the period cannot be used. */
  notice: ReactNode;
}) {
  const { t } = useTranslation('goals');
  const ids = useId();
  const range = usePeriodRange();
  return (
    <>
      {about ? <Text>{about}</Text> : null}
      {horizonFixed ? null : (
        <Stack gap={2}>
          <Text as="p" id={`${ids}-horizon`} variant="label">
            {t('form.horizon')}
          </Text>
          <SegmentedControl
            aria-labelledby={`${ids}-horizon`}
            value={horizon}
            onValueChange={(value) => {
              if (isHorizon(value)) onPeriod(value, creatablePeriods(value, today, weekRule)[0]);
            }}
            options={[
              { value: 'weekly', label: t('horizon.weekly') },
              { value: 'monthly', label: t('horizon.monthly') },
            ]}
          />
        </Stack>
      )}
      {periodFixed ? null : (
        <RadioCardGroup
          legend={t('form.period')}
          columns={2}
          size="sm"
          value={periodStart}
          onValueChange={(value) => onPeriod(horizon, value)}
          options={creatablePeriods(horizon, today, weekRule).map((start) => ({
            value: start,
            label: t(start <= today ? 'form.periodCurrent' : 'form.periodNext'),
            description: range(horizon, start),
          }))}
        />
      )}
      {notice}
    </>
  );
}

/** The value of "no objective" and "no category", which a list needs to offer them. */
const NONE = 'none';

/** A choice of where a goal leads. */
interface PlaceField {
  value: string;
  options: PlaceOption[];
  onChange: (value: string) => void;
}

/** Where the goal leads: the objective of the vision, which decides the area, and the category. */
export function PlaceStep({
  about,
  objective,
  area,
  category,
}: {
  about: string | undefined;
  /** Left out when the goal above decides it. */
  objective?: PlaceField | undefined;
  /** Left out when the objective or the goal above decides it. */
  area?: PlaceField | undefined;
  category: PlaceField & { required: boolean };
}) {
  const { t } = useTranslation('goals');
  const labels = { empty: t('form.selectEmpty') };
  const none = (label: string): PlaceOption => ({ value: NONE, label });
  const cleared = (value: string) => (value === NONE ? '' : value);
  return (
    <>
      {about ? <Text>{about}</Text> : null}
      <StepDialogFields>
        {objective ? (
          <SelectField
            label={t('form.objective')}
            hint={t('form.objectiveHint')}
            placeholder={t('card.noObjective')}
            labels={labels}
            value={objective.value || NONE}
            onValueChange={(value) => objective.onChange(cleared(value))}
            options={[none(t('card.noObjective')), ...objective.options]}
          />
        ) : null}
        {area ? (
          <SelectField
            label={t('form.area')}
            placeholder={t('form.areaPlaceholder')}
            labels={labels}
            required
            value={area.value || undefined}
            onValueChange={area.onChange}
            options={area.options}
          />
        ) : null}
        <SelectField
          label={t('form.category')}
          placeholder={t('form.categoryPlaceholder')}
          labels={labels}
          required={category.required}
          value={category.value || (category.required ? undefined : NONE)}
          onValueChange={(value) => category.onChange(cleared(value))}
          options={[
            ...(category.required ? [] : [none(t('form.noCategory'))]),
            ...category.options,
          ]}
        />
      </StepDialogFields>
    </>
  );
}

/** The title and the deadline. */
export function GoalStepFields({
  draft,
  change,
  problems,
  rules,
  today,
  about,
}: {
  draft: GoalDraft;
  change: Change;
  problems: readonly GoalProblem[];
  rules: GoalRules;
  today: string;
  /** The fixed period of a goal being edited, and why it is fixed. */
  about: string | undefined;
}) {
  const { t, i18n } = useTranslation(['goals', 'habitForm']);
  const counterLabel = (count: number, max: number) => t('form.counter', { count, max });
  return (
    <>
      {about ? <Text tone="muted">{about}</Text> : null}
      <StepDialogFields>
        <FormField
          label={t('form.name')}
          placeholder={t('form.namePlaceholder')}
          helper={t('form.nameHelper')}
          required
          maxLength={80}
          counterLabel={counterLabel}
          errorMessages={{ valueMissing: t('form.nameShort') }}
          error={problems.includes('titleDigits') ? t('form.nameDigits') : undefined}
          value={draft.title}
          onChange={(event) => change({ title: event.target.value })}
        />
        <FormField
          type="date"
          calendar={{
            labels: t('habitForm:create.calendar', { returnObjects: true }) as never,
            locale: i18n.language,
            today,
          }}
          label={t('form.deadline')}
          helper={t('form.deadlineHelper')}
          placeholder={t('form.deadlinePlaceholder')}
          min={rules.firstDay}
          max={rules.lastDay}
          outOfRangeReason={t('form.deadlineOutOfRange')}
          required
          errorMessages={{
            valueMissing: t('form.deadlineInvalid'),
            rangeUnderflow: t('form.deadlineInvalid'),
            rangeOverflow: t('form.deadlineInvalid'),
          }}
          value={draft.deadline}
          onChange={(event) => change({ deadline: event.target.value })}
        />
      </StepDialogFields>
    </>
  );
}

/** Why it matters, how the person will know it was met and the optional notes. */
export function ReasonStep({ draft, change }: { draft: GoalDraft; change: Change }) {
  const { t } = useTranslation('goals');
  const counterLabel = (count: number, max: number) => t('form.counter', { count, max });
  const field = (name: 'why' | 'verification') => (
    <FormField
      type="multiline"
      rows={3}
      label={t(`form.${name}`)}
      placeholder={t(`form.${name}Placeholder`)}
      required
      maxLength={500}
      counterLabel={counterLabel}
      errorMessages={{ valueMissing: t(`form.${name}Required`) }}
      value={draft[name]}
      onChange={(event) => change({ [name]: event.target.value })}
    />
  );
  return (
    <>
      <StepDialogFields>
        {field('why')}
        {field('verification')}
      </StepDialogFields>
      <FormField
        type="multiline"
        rows={2}
        label={t('form.notes')}
        placeholder={t('form.notesPlaceholder')}
        maxLength={2000}
        counterLabel={counterLabel}
        errorMessages={{}}
        value={draft.notes}
        onChange={(event) => change({ notes: event.target.value })}
      />
    </>
  );
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Optional: the active habits of the area that count, in pages that fit the dialog. */
export function HabitsStep({
  habits,
  value,
  onChange,
}: {
  habits: readonly { id: string; title: string }[];
  value: string[];
  onChange: (habits: string[]) => void;
}) {
  const { t } = useTranslation('goals');
  const ids = useId();
  const pageSize = useMediaQuery(DESKTOP_QUERY) ? 6 : 4;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const found = habits.filter((habit) => plain(habit.title).includes(plain(query.trim())));
  const last = Math.max(0, Math.ceil(found.length / pageSize) - 1);
  const current = Math.min(page, last);
  const first = current * pageSize;
  const shown = found.slice(first, first + pageSize);
  if (habits.length === 0) return <Text tone="muted">{t('form.habitsEmpty')}</Text>;
  return (
    <>
      <Text tone="muted">{t('form.habitsHint')}</Text>
      {habits.length > pageSize ? (
        <SearchField
          label={t('form.habitSearch')}
          placeholder={t('form.habitSearchPlaceholder')}
          clearLabel={t('form.habitSearchClear')}
          value={query}
          onValueChange={(text) => {
            setQuery(text);
            setPage(0);
          }}
        />
      ) : null}
      {found.length === 0 ? (
        <Text tone="muted">{t('form.habitSearchNone')}</Text>
      ) : (
        <CheckboxGroup
          name={`${ids}-habits`}
          legend={t('form.habits')}
          legendHidden
          columns={2}
          labels={{
            counter: (count, max) => t('form.counter', { count, max }),
            maxReached: t('form.habitsMax'),
          }}
          value={value}
          onValueChange={onChange}
          options={shown.map((habit) => ({ value: habit.id, label: habit.title }))}
        />
      )}
      {last > 0 ? (
        <PeriodNavigator
          aria-label={t('form.habitPages')}
          label={t('form.habitRange', {
            from: first + 1,
            to: first + shown.length,
            total: found.length,
          })}
          description={t('form.habitsChosen', { count: value.length })}
          previousLabel={t('form.habitPrevious')}
          nextLabel={t('form.habitNext')}
          previousDisabledReason={current === 0 ? t('form.habitFirstPage') : undefined}
          nextDisabledReason={current === last ? t('form.habitLastPage') : undefined}
          onPrevious={() => setPage(current - 1)}
          onNext={() => setPage(current + 1)}
        />
      ) : null}
    </>
  );
}

/** A name in one line of a phone, so five metrics fit; its actions keep the whole name. */
const shortened = (name: string) => (name.length > 26 ? `${name.slice(0, 25).trimEnd()}…` : name);

/** Of a reschedule: the sub-goals of the failed goal, each carried over or not, and its editor. */
export function SubgoalsStep({
  subgoals,
  incomplete,
  onInclude,
  onEdit,
}: {
  subgoals: readonly CarriedSubgoal[];
  incomplete: (subgoal: CarriedSubgoal) => boolean;
  onInclude: (id: string, include: boolean) => void;
  onEdit: (id: string) => void;
}) {
  const { t } = useTranslation('goals');
  const wide = useMediaQuery(DESKTOP_QUERY);
  return (
    <>
      <Text tone="muted">{t('form.subgoalsHint')}</Text>
      <Stack as="ul" gap={1} aria-label={t('form.steps.subgoals')}>
        {subgoals.map((sub) => {
          const name = sub.draft.title;
          return (
            <ListRow
              key={sub.id}
              as="li"
              title={wide ? name : shortened(name)}
              description={
                sub.included && incomplete(sub)
                  ? t('form.subgoalIncomplete')
                  : t(`status.${sub.status}`)
              }
              control="button"
              action={
                <Stack direction="horizontal" gap={1} align="center">
                  {sub.included ? (
                    <IconButton
                      type="button"
                      variant="ghost"
                      icon={Pencil}
                      aria-label={t('form.subgoalEdit', { goal: name })}
                      onClick={() => onEdit(sub.id)}
                    />
                  ) : null}
                  <Checkbox
                    aria-label={t('form.subgoalCarry', { goal: name })}
                    checked={sub.included}
                    onChange={(event) => onInclude(sub.id, event.target.checked)}
                  />
                </Stack>
              }
            />
          );
        })}
      </Stack>
    </>
  );
}

/** Step 5: one to five metrics, one open at a time and the others in a list. */
export function MetricsStep({
  metrics,
  onChange,
  habits,
  planAvailable,
  tasksAvailable,
  savingsAvailable,
  savingsCurrency,
  openKey,
  onOpen,
}: {
  metrics: readonly MetricDraft[];
  onChange: (metrics: MetricDraft[]) => void;
  /** The habits linked in the step before. */
  habits: readonly LinkedHabit[];
  planAvailable: boolean;
  /** Whether "Tasks done" is offered: not in a sub-goal. */
  tasksAvailable: boolean;
  /** Whether "Saved in the period" is offered: its objective has savings plans. */
  savingsAvailable: boolean;
  savingsCurrency: Currency;
  /** The metric being edited; the list shows without one. */
  openKey: string | undefined;
  onOpen: (key: string | undefined) => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const wide = useMediaQuery(DESKTOP_QUERY);
  const index = metrics.findIndex((metric) => metric.key === openKey);
  const open = metrics[index];
  const pending = metrics.some((metric) => metricProblems(metric).length > 0);
  const add = (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={Plus}
      onClick={() => {
        const metric = newMetric();
        onChange([...metrics, metric]);
        onOpen(metric.key);
      }}
      {...blockedBy(pending ? t('form.metricFirst') : undefined)}
    >
      {t('form.addMetric')}
    </Button>
  );

  if (open)
    return (
      <>
        <Stack direction="horizontal" gap={2} justify="between" align="center">
          <Text as="h3" variant="label">
            {t('form.metricOf', { n: index + 1, total: metrics.length })}
          </Text>
          {metrics.length > 1 ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={List}
              onClick={() => onOpen(undefined)}
            >
              {t('form.seeMetrics')}
            </Button>
          ) : (
            add
          )}
        </Stack>
        <MetricEditor
          key={open.key}
          metric={open}
          habits={habits}
          planAvailable={planAvailable}
          tasksAvailable={tasksAvailable}
          savingsAvailable={savingsAvailable}
          savingsCurrency={savingsCurrency}
          onChange={(patch) =>
            onChange(
              metrics.map((metric) => (metric.key === open.key ? { ...metric, ...patch } : metric)),
            )
          }
        />
      </>
    );
  return (
    <>
      <Stack as="ul" gap={1} aria-label={t('form.metrics')}>
        {metrics.map((metric, position) => {
          const name = metric.title.trim() || t('form.metricUntitled', { n: position + 1 });
          return (
            <ListRow
              key={metric.key}
              as="li"
              title={wide ? name : shortened(name)}
              description={
                metricProblems(metric).length > 0
                  ? t('form.metricIncomplete')
                  : t('form.metricSummary', {
                      minimum: formatNumber(Number(metric.minimum), i18n.language),
                      target: formatNumber(Number(metric.target), i18n.language),
                    })
              }
              control="button"
              action={
                <Stack direction="horizontal" gap={1}>
                  <IconButton
                    type="button"
                    variant="ghost"
                    icon={Pencil}
                    aria-label={t('form.editMetric', { metric: name })}
                    onClick={() => onOpen(metric.key)}
                  />
                  {metrics.length > 1 ? (
                    <IconButton
                      type="button"
                      variant="ghost"
                      icon={Trash2}
                      aria-label={t('form.removeMetricNamed', { metric: name })}
                      onClick={() => onChange(metrics.filter((item) => item.key !== metric.key))}
                    />
                  ) : null}
                </Stack>
              }
            />
          );
        })}
      </Stack>
      {metrics.length < MAX_METRICS ? (
        <Stack direction="horizontal">{add}</Stack>
      ) : (
        <Text variant="caption" tone="muted">
          {t('form.metricsMax')}
        </Text>
      )}
    </>
  );
}
