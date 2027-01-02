import {
  Button,
  Checkbox,
  FormField,
  IconButton,
  Label,
  ListRow,
  MultiSelectField,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  Stack,
  StepDialogFields,
  Text,
} from '@mikairo/ui';
import { List, Pencil, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, useId } from 'react';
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
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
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
          <Label id={`${ids}-horizon`} required>
            {t('form.horizon')}
          </Label>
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
          required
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

type Category = PlaceField & { required: boolean };

const none = (label: string): PlaceOption => ({ value: NONE, label });
const cleared = (value: string) => (value === NONE ? '' : value);

function CategoryField({ category }: { category: Category }) {
  const { t } = useTranslation('goals');
  return (
    <SelectField
      label={t('form.category')}
      placeholder={t('form.categoryPlaceholder')}
      labels={{ empty: t('form.selectEmpty') }}
      required={category.required}
      value={category.value || (category.required ? undefined : NONE)}
      onValueChange={(value) => category.onChange(cleared(value))}
      options={[...(category.required ? [] : [none(t('form.noCategory'))]), ...category.options]}
    />
  );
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
  objective?: (PlaceField & { noneLabel?: string }) | undefined;
  /** Left out when the objective or the goal above decides it. */
  area?: PlaceField | undefined;
  category: Category;
}) {
  const { t } = useTranslation('goals');
  const labels = { empty: t('form.selectEmpty') };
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
            options={[none(objective.noneLabel ?? t('card.noObjective')), ...objective.options]}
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
        <CategoryField category={category} />
      </StepDialogFields>
    </>
  );
}

/** The title, in a row of its own, and the deadline; in a sub-goal, its category too. */
export function GoalStepFields({
  draft,
  change,
  problems,
  rules,
  today,
  about,
  category,
}: {
  draft: GoalDraft;
  change: Change;
  problems: readonly GoalProblem[];
  rules: GoalRules;
  today: string;
  /** The fixed period of a goal being edited and why it is fixed, or the goal of a sub-goal. */
  about: string | undefined;
  category: Category | undefined;
}) {
  const { t, i18n } = useTranslation(['goals', 'habitForm']);
  const counterLabel = (count: number, max: number) => t('form.counter', { count, max });
  return (
    <>
      {about ? <Text tone="muted">{about}</Text> : null}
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
      <StepDialogFields>
        {category ? <CategoryField category={category} /> : null}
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

/** Optional: the active habits of the area that count, found by name in one list. */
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
  if (habits.length === 0) return <Text tone="muted">{t('form.habitsEmpty')}</Text>;
  return (
    <>
      <Text tone="muted">{t('form.habitsHint')}</Text>
      <MultiSelectField
        searchable
        label={t('form.habits')}
        searchLabels={{
          placeholder: t('form.habitSearchPlaceholder'),
          empty: t('form.habitSearchNone'),
          chosen: t('form.habitsChosen'),
          remove: (habit) => t('form.habitRemove', { habit }),
          results: (count) => t('form.habitsFound', { count }),
        }}
        value={value}
        onValueChange={onChange}
        options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
      />
    </>
  );
}

/**
 * A name in one line of a phone or of a column of the card, so five fit; its actions keep the whole
 * name.
 */
const shortened = (name: string, card: boolean) => {
  const most = card ? 22 : 26;
  return name.length > most ? `${name.slice(0, most - 1).trimEnd()}…` : name;
};

/** The rows of a list: two columns on the card, where five do not fit in one, and one on a phone. */
function Rows({ card, children }: { card: boolean; children: ReactNode }) {
  return card ? (
    <StepDialogFields as="ul">{children}</StepDialogFields>
  ) : (
    <Stack as="ul" gap={1}>
      {children}
    </Stack>
  );
}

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
  const card = !useMediaQuery(PHONE_QUERY);
  return (
    <>
      <Text tone="muted">{t('form.subgoalsHint')}</Text>
      <Rows card={card}>
        {subgoals.map((sub) => {
          const name = sub.draft.title;
          return (
            <ListRow
              key={sub.id}
              as="li"
              title={shortened(name, card)}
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
      </Rows>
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
  failed,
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
  /** The notice of a failed save takes the room of the one about the limit. */
  failed: boolean;
  /** The metric being edited; the list shows without one. */
  openKey: string | undefined;
  onOpen: (key: string | undefined) => void;
}) {
  const { t, i18n } = useTranslation('goals');
  const card = !useMediaQuery(PHONE_QUERY);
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
      <Rows card={card}>
        {metrics.map((metric, position) => {
          const name = metric.title.trim() || t('form.metricUntitled', { n: position + 1 });
          return (
            <ListRow
              key={metric.key}
              as="li"
              title={shortened(name, card)}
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
      </Rows>
      {metrics.length < MAX_METRICS ? (
        <Stack direction="horizontal">{add}</Stack>
      ) : failed ? null : (
        <Text variant="caption" tone="muted">
          {t('form.metricsMax')}
        </Text>
      )}
    </>
  );
}
