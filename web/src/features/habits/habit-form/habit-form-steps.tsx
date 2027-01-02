import {
  Button,
  CheckboxField,
  ChipGroup,
  DayPicker,
  FormField,
  LabelPicker,
  ListRow,
  ListSection,
  MonthDayPicker,
  NumberWithUnit,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  SeriesPicker,
  ServingField,
  Stack,
  StepDialogFields,
  Stepper,
  Text,
  TimeChip,
  TreePicker,
  type TreePickerArea,
  VolumeField,
} from '@mikairo/ui';
import { CalendarDays, Leaf, Plus, Repeat, Sprout } from 'lucide-react';
import { Fragment, type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePartsWords } from '@/shared/i18n/use-parts-words';
import { busy } from '@/features/auth/field-copy';
import { measureFields } from '@/features/habits/habit-form/form-pages';
import {
  blockedBy,
  type StepPart,
  withSuggestion,
} from '@/features/habits/habit-form/form-helpers';
import {
  canRepeat,
  daysNeeded,
  isAnyDay,
  isWeekly,
  MONTHLY_TIMES_MAX,
  type DraftProblem,
  END_COUNT_MAX,
  END_COUNT_MIN,
  FREQUENCIES,
  type Frequency,
  type HabitDraft,
  type Horizon,
  MOMENTS,
  type Moment,
  type MonthlyMode,
  type RecurrenceEnd,
  REMINDERS_MAX,
  unitOf,
} from '@/features/habits/habit-form/habit-draft';
import { parseRecurrence, weekdayName } from '@/shared/lib/recurrence';
import type { Goal, Label } from '@/features/habits/habit-form/use-habit-form-data';
import type { CalendarSeries } from '@/features/integrations/use-calendar';
import {
  type IsoWeekday,
  type MeasureUnit,
  suggestedServing,
} from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate } from '@/shared/lib/dates';

const formatDate = (date: string, locale: string) =>
  formatLocalDate(date, locale, { day: 'numeric', month: 'short' });

type Subcategory = components['schemas']['Subcategory'];
type Polarity = Subcategory['polarity'];

/** A glass, the serving when the subcategory suggests none. */
const DEFAULT_SERVING = 250;
/** Subcategories per part: with their polarity they fit 360x640 four at a time. */
const SUBCATEGORIES_PER_PART = 4;
/** And eight in the two columns of the wide card. */
const SUBCATEGORIES_PER_WIDE_PART = 8;
/** How many series fit at once: each one takes three lines. */
const SERIES_PER_PART = 2;
const SERIES_PER_WIDE_PART = 4;

export interface StepProps {
  draft: HabitDraft;
  update: (patch: Partial<HabitDraft>) => void;
  /** Whether a problem shows: after Next was tried on the step. */
  show: (problem: DraftProblem) => boolean;
  /** The parts of the step on screen; left out, all of them in one column. */
  only?: readonly StepPart[] | undefined;
}

/** The parts of a step on screen, one after the other; `false` has no content. */
export function StepParts({
  parts,
  only,
}: Pick<StepProps, 'only'> & {
  parts: readonly { part: StepPart; content: ReactNode }[];
}) {
  return (
    <Stack gap={only ? 4 : 6}>
      {parts
        .filter(({ part, content }) => content !== false && (!only || only.includes(part)))
        .map(({ part, content }) => (
          <Fragment key={part}>{content}</Fragment>
        ))}
    </Stack>
  );
}

/** A library control named by a visible label above it. */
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

export function PlaceStep({
  areas,
  loading,
  subcategoryId,
  onPick,
  refusal,
  other,
  otherReason,
  polarityReasons = {},
  wide = false,
}: {
  /** Whether the form is on the wide card, where the lists take two columns. */
  wide?: boolean;
  areas: TreePickerArea[];
  loading: boolean;
  subcategoryId: string | undefined;
  onPick: (id: string) => void;
  refusal: string | undefined;
  other: {
    creating: boolean;
    error: string | undefined;
    onCreate: (category: string, name: string, polarity: Polarity) => Promise<boolean>;
    onReset: () => void;
  };
  otherReason: string | undefined;
  /** Why a polarity cannot be chosen for a new subcategory, such as the onboarding's intent. */
  polarityReasons?: Partial<Record<Polarity, string>>;
}) {
  const { t, i18n } = useTranslation('habitForm');
  const parts = usePartsWords();
  const [otherCategory, setOtherCategory] = useState<string>();
  const [otherName, setOtherName] = useState('');
  const [polarity, setPolarity] = useState<Polarity>(polarityReasons.build ? 'quit' : 'build');
  const [touched, setTouched] = useState(false);
  const validName = /^\p{L}{1,40}$/u.test(otherName.trim());

  if (otherCategory)
    return (
      <Stack gap={6}>
        <FormField
          label={t('create.other.name')}
          helper={t('create.other.nameHelper')}
          placeholder={t('create.other.namePlaceholder')}
          required
          maxLength={40}
          counterLabel={(count, max) => t('onboarding:firstHabit.counter', { count, max })}
          errorMessages={{ valueMissing: t('create.other.nameInvalid') }}
          error={other.error ?? (touched && !validName ? t('create.other.nameInvalid') : undefined)}
          value={otherName}
          onChange={(event) => {
            setOtherName(event.target.value);
            other.onReset();
          }}
          onBlur={() => setTouched(true)}
        />
        <RadioCardGroup
          legend={t('create.other.polarity')}
          hint={t('create.other.polarityHint')}
          size="sm"
          columns={2}
          value={polarity}
          onValueChange={(value) => setPolarity(value === 'quit' ? 'quit' : 'build')}
          options={[
            {
              value: 'build',
              label: t('create.other.build'),
              icon: Sprout,
              ...blockedBy(polarityReasons.build),
            },
            {
              value: 'quit',
              label: t('create.other.quit'),
              icon: Leaf,
              ...blockedBy(polarityReasons.quit),
            },
          ]}
        />
        <Stack direction="horizontal" gap={2} wrap justify="end">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setOtherCategory(undefined);
              other.onReset();
            }}
          >
            {t('create.other.cancel')}
          </Button>
          <Button
            type="button"
            variant="soft"
            icon={Plus}
            {...busy(other.creating, t('create.other.creating'))}
            onClick={() => {
              setTouched(true);
              if (!validName) return;
              void other
                .onCreate(otherCategory, otherName.trim(), polarity)
                .then((created) => created && setOtherCategory(undefined));
            }}
          >
            {t('create.other.save')}
          </Button>
        </Stack>
      </Stack>
    );

  return (
    <Stack gap={6}>
      <TreePicker
        legend={t('create.steps.place.title')}
        legendHidden
        headingLevel={2}
        areas={areas}
        loading={loading}
        value={subcategoryId}
        onValueChange={onPick}
        error={refusal}
        pages={{
          ...(wide
            ? { size: SUBCATEGORIES_PER_WIDE_PART, columns: 2 as const }
            : { size: SUBCATEGORIES_PER_PART }),
          ...parts,
        }}
        locale={i18n.language}
        searchLabel={t('onboarding:firstHabit.search.label')}
        searchPlaceholder={t('onboarding:firstHabit.search.placeholder')}
        searchClearLabel={t('onboarding:firstHabit.search.clear')}
        noMatchesLabel={t('onboarding:firstHabit.search.noMatches')}
        searchResultsLabel={(count) => t('onboarding:firstHabit.search.results', { count })}
        onOther={(category) => {
          setOtherCategory(category);
          setOtherName('');
          setTouched(false);
        }}
        {...(otherReason
          ? { otherDisabled: true as const, otherDisabledReason: otherReason }
          : { otherDisabled: false as const })}
        labels={{
          backToAreas: t('onboarding:firstHabit.tree.backToAreas'),
          backToCategories: t('onboarding:firstHabit.tree.backToCategories'),
          build: t('onboarding:firstHabit.tree.build'),
          quit: t('onboarding:firstHabit.tree.quit'),
          other: t('onboarding:firstHabit.tree.other'),
          loading: t('onboarding:firstHabit.tree.loading'),
        }}
      />
    </Stack>
  );
}

export interface LabelFieldProps {
  labels: {
    options: readonly Label[];
    value: string | null;
    onChange: (value: string | null) => void;
    onCreate: (name: string) => Promise<boolean>;
    creating: boolean;
    error: string | undefined;
    existing: string | undefined;
    onReset: () => void;
    limitReason: string | undefined;
  };
  label: (item: { name_es: string | null; name_en: string | null }) => string;
}

/** The label of a habit: pick one of the person's labels or create one (flows 06 and 07). */
export function LabelField({ labels, label }: LabelFieldProps) {
  const { t } = useTranslation('habitForm');
  return (
    <LabelPicker
      label={t('create.label.label')}
      noneLabel={t('create.label.none')}
      addLabel={t('create.label.create')}
      adding={labels.creating}
      addingReason={t('create.label.adding')}
      createLabel={t('create.label.add')}
      cancelLabel={t('create.label.cancel')}
      labels={labels.options.map((item) => ({
        id: item.id,
        name: label({ name_es: item.name, name_en: item.name_alt }),
      }))}
      value={labels.value}
      onValueChange={labels.onChange}
      onCreate={labels.onCreate}
      onCreateOpenChange={labels.onReset}
      {...(labels.error ? { createError: labels.error } : {})}
      {...(labels.existing
        ? { existing: { id: labels.existing, actionLabel: t('create.label.useExisting') } }
        : {})}
      {...(labels.limitReason
        ? { createDisabled: true as const, createDisabledReason: labels.limitReason }
        : { createDisabled: false as const })}
      nameField={{
        label: t('create.label.name'),
        helper: t('create.label.nameHelper'),
        placeholder: t('create.label.namePlaceholder'),
        counterLabel: (count, max) => t('onboarding:firstHabit.counter', { count, max }),
        errorMessages: { valueMissing: t('create.label.nameRequired') },
      }}
    />
  );
}

/** The open goals to choose from, in a list, as many goals as cards would not fit. */
function GoalField({
  draft,
  update,
  goals,
  label,
  error,
  none,
  required = false,
  errorAlone = false,
}: Pick<StepProps, 'draft' | 'update'> & {
  goals: readonly Goal[];
  label: string;
  error: string | undefined;
  /** The option of no goal, when it can have none. */
  none?: string;
  required?: boolean;
  /** An error takes the line of the hint, where there is no room for both. */
  errorAlone?: boolean;
}) {
  const { t, i18n } = useTranslation('habitForm');
  return (
    <SelectField
      label={label}
      {...(errorAlone && error ? {} : { hint: t('create.link.goalHint') })}
      placeholder={t('create.link.goal')}
      labels={{ empty: t('create.measure.unitEmpty') }}
      required={required}
      error={error}
      value={draft.goal ?? ''}
      onValueChange={(value) => update({ goal: value || null })}
      options={[
        ...(none === undefined ? [] : [{ value: '', label: none }]),
        ...goals.map((goal) => ({
          value: goal.id,
          label: goal.title,
          description: t('create.link.goalPeriod', {
            start: formatDate(goal.period_start, i18n.language),
            end: formatDate(goal.period_end, i18n.language),
          }),
        })),
      ]}
    />
  );
}

/** The refusal of the server to a calendar series or a goal. */
export interface LinkError {
  field: 'series' | 'goal';
  message: string;
}

/** The goal of a calendar habit, which never goes without one (R26). */
export function CalendarGoalField({
  show,
  linkError,
  ...field
}: Pick<StepProps, 'draft' | 'update' | 'show'> & {
  goals: readonly Goal[];
  /** Why the server refused the series or the goal. */
  linkError: LinkError | undefined;
  errorAlone?: boolean;
}) {
  const { t } = useTranslation('habitForm');
  const refusal = linkError?.field === 'goal' ? linkError.message : undefined;
  return (
    <GoalField
      {...field}
      label={t('create.link.goal')}
      error={show('goal') ? t('create.link.goalRequired') : refusal}
      required
    />
  );
}

export function NameStep({
  draft,
  update,
  show,
  only,
  titleError,
  onTitleChange,
  goalField,
  labelField,
}: StepProps & {
  titleError: string | undefined;
  onTitleChange: () => void;
  /** The goal of a calendar habit, on the page that puts it beside the description. */
  goalField?: ReactNode;
  /** The label of the habit, when the place step has no room for it. */
  labelField?: ReactNode;
}) {
  const { t } = useTranslation('habitForm');
  const quit = draft.subcategory.polarity === 'quit';
  const withGoal = only?.includes('goal') ?? false;
  // With the label on the page, the description starts at one line, so two rows of labels fit.
  const withLabel = only?.includes('label') ?? false;
  const description = (
    <FormField
      type="multiline"
      rows={withLabel ? 1 : 3}
      label={t('create.description')}
      helper={t(withGoal ? 'create.descriptionHelperShort' : 'create.descriptionHelper')}
      placeholder={t(
        withGoal ? 'create.descriptionPlaceholderShort' : 'create.descriptionPlaceholder',
      )}
      maxLength={280}
      counterLabel={(count, max) => t('onboarding:firstHabit.counter', { count, max })}
      errorMessages={{}}
      error={show('description') ? t('create.errors.description') : undefined}
      value={draft.description}
      onChange={(event) => update({ description: event.target.value })}
    />
  );
  const fields = (
    <>
      <FormField
        label={t('onboarding:firstHabit.name')}
        helper={t('onboarding:firstHabit.nameHelper')}
        placeholder={t(
          quit
            ? 'onboarding:firstHabit.namePlaceholderQuit'
            : 'onboarding:firstHabit.namePlaceholder',
        )}
        required
        maxLength={60}
        counterLabel={(count, max) => t('onboarding:firstHabit.counter', { count, max })}
        errorMessages={{ valueMissing: t('create.errors.title') }}
        error={
          titleError ??
          (show('title')
            ? t('create.errors.title')
            : show('titleDigits')
              ? t('create.errors.titleDigits')
              : undefined)
        }
        value={draft.title}
        onChange={(event) => {
          update({ title: event.target.value });
          onTitleChange();
        }}
      />
      {withGoal ? null : description}
    </>
  );
  // The labels wrap, so they keep the whole width and the goal shares the row of the description.
  const goalRow = (
    <StepDialogFields>
      {description}
      {goalField}
    </StepDialogFields>
  );
  return (
    <StepParts
      only={only}
      parts={[
        { part: 'name', content: fields },
        { part: 'goal', content: withGoal && goalRow },
        { part: 'label', content: labelField ?? false },
      ]}
    />
  );
}

export function LinkStep({
  draft,
  update,
  show,
  only,
  calendarReason,
  goals,
  checkpoint,
  series,
  seriesLoading,
  holders,
  colors,
  timeZone,
  linkError,
  wide = false,
}: StepProps & {
  /** Whether the form is on the wide card, where the series take two columns. */
  wide?: boolean;
  /** Why a calendar habit is not possible here, or undefined. */
  calendarReason: string | undefined;
  goals: readonly Goal[];
  /** The checkpoint the habit plans, which leaves no goal to choose. */
  checkpoint?: { objective: string; period_start: string; period_end: string } | undefined;
  series: readonly CalendarSeries[];
  seriesLoading: boolean;
  /** Titles of the user's habits by id, to name the one that holds a series. */
  holders: ReadonlyMap<string, string>;
  /** The colour of each calendar by its name, from its source. */
  colors: ReadonlyMap<string, string | null>;
  timeZone: string;
  /** Why the server refused the series or the goal. */
  linkError: LinkError | undefined;
}) {
  const { t, i18n } = useTranslation('habitForm');
  const parts = usePartsWords();
  const calendar = draft.linkType === 'calendar';
  // A checkpoint takes the place of the goal (R34).
  const inCheckpoint = draft.checkpoint !== undefined;
  const refusal = (field: LinkError['field']) =>
    linkError?.field === field ? linkError.message : undefined;
  const recurrenceOf = (rule: string | null) => {
    const recurrence = parseRecurrence(rule);
    if (!recurrence) return {};
    const every = t(`create.link.recurrence.${recurrence.frequency}`, {
      count: recurrence.interval,
    });
    if (recurrence.weekdays.length === 0) return { recurrence: every };
    const days = recurrence.weekdays.map((day) => weekdayName(day, i18n.language)).join(', ');
    return { recurrence: t('create.link.recurrence.on', { every, days }) };
  };
  const kind = (
    <>
      {checkpoint ? (
        <Text as="p">
          {t('create.link.checkpoint', {
            objective: checkpoint.objective,
            start: formatDate(checkpoint.period_start, i18n.language),
            end: formatDate(checkpoint.period_end, i18n.language),
          })}
        </Text>
      ) : null}
      <RadioCardGroup
        legend={t('create.link.legend')}
        legendHidden
        columns={2}
        value={draft.linkType}
        onValueChange={(value) =>
          update(
            value === 'calendar'
              ? { linkType: 'calendar', goal: null, serving: null }
              : { linkType: 'free', series: null },
          )
        }
        options={[
          {
            value: 'free',
            label: t('create.link.free'),
            description: t('create.link.freeDescription'),
            icon: Repeat,
          },
          {
            value: 'calendar',
            label: t('create.link.calendar'),
            description: t('create.link.calendarDescription'),
            icon: CalendarDays,
            ...blockedBy(calendarReason),
          },
        ]}
      />
      {!calendar && goals.length > 0 && !checkpoint ? (
        <StepDialogFields>
          <GoalField
            draft={draft}
            update={update}
            goals={goals}
            label={t('create.link.goalOptional')}
            error={refusal('goal')}
            none={t('create.link.goalNone')}
          />
        </StepDialogFields>
      ) : null}
    </>
  );
  // The blocks of two habits never share time (R14): what clashes is not offered, only counted.
  const offered = series.filter((item) => !item.overlaps_with || item.id === draft.series);
  const clashing = series.length - offered.length;
  const event = calendar && (
    <SeriesPicker
      pages={{
        ...(wide ? { size: SERIES_PER_WIDE_PART, columns: 2 as const } : { size: SERIES_PER_PART }),
        ...parts,
      }}
      legend={t('create.link.series')}
      hint={[
        t('create.link.seriesHint'),
        ...(clashing > 0 ? [t('create.link.seriesClash', { count: clashing })] : []),
      ].join(' ')}
      required
      loading={seriesLoading}
      loadingLabel={t('create.link.seriesLoading')}
      value={draft.series ?? undefined}
      onValueChange={(value) => update({ series: value })}
      error={show('series') ? t('create.link.seriesRequired') : refusal('series')}
      empty={{
        title: t('create.link.seriesEmptyTitle'),
        description: t('create.link.seriesEmpty'),
        action: null,
      }}
      series={offered.map((item) => ({
        value: item.id,
        title: item.title,
        calendarName: item.source_name,
        calendarColor: colors.get(item.source_name) ?? null,
        ...recurrenceOf(item.recurrence),
        ...(item.next_instance
          ? {
              next: t('create.link.seriesNext', {
                when: new Intl.DateTimeFormat(i18n.language, {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZone,
                }).formatRange(
                  new Date(item.next_instance.start_at),
                  new Date(item.next_instance.end_at),
                ),
              }),
            }
          : {}),
        ...(item.held_by
          ? {
              disabled: true as const,
              disabledReason: t('create.link.seriesHeld', {
                habit: holders.get(item.held_by) ?? t('create.link.seriesHeldOther'),
              }),
            }
          : { disabled: false as const }),
      }))}
    />
  );
  const calendarGoal =
    calendar && !inCheckpoint ? (
      <StepDialogFields>
        <CalendarGoalField
          draft={draft}
          update={update}
          show={show}
          goals={goals}
          linkError={linkError}
        />
      </StepDialogFields>
    ) : null;
  return (
    <StepParts
      only={only}
      parts={[
        { part: 'kind', content: kind },
        { part: 'goal', content: calendarGoal },
        { part: 'series', content: event },
      ]}
    />
  );
}

const MONTHLY_MODES = ['weekdays', 'nth_weekday', 'month_days', 'any_day'] as const;
const MODE_COPY = {
  weekdays: 'create.frequency.weekdays',
  nth_weekday: 'create.frequency.nthWeekday',
  month_days: 'create.frequency.monthDays',
  any_day: 'create.frequency.anyDay',
} as const satisfies Record<MonthlyMode, string>;

/** The days of the series a calendar habit follows, read from Google Calendar (R14). */
function SeriesDays({ series }: { series: CalendarSeries | undefined }) {
  const { t, i18n } = useTranslation('habitForm');
  const days = series?.next_days ?? [];
  return (
    <>
      {series && days.length > 0 ? (
        <ListSection title={series.title} headingLevel="h3">
          <ListRow
            as="li"
            divider
            title={t('create.frequency.days')}
            value={series.weekdays.map((day) => weekdayName(day, i18n.language)).join(', ')}
          />
          <ListRow
            as="li"
            title={t('create.frequency.nextDays')}
            value={days.map((day) => formatDate(day, i18n.language)).join(', ')}
          />
        </ListSection>
      ) : (
        <Text as="p">{t('create.frequency.noEvents')}</Text>
      )}
      <Text as="p" variant="bodySm" tone="muted">
        {t('create.frequency.seriesNote')}
      </Text>
    </>
  );
}

export function FrequencyStep({
  draft,
  update,
  show,
  only,
  weekStart,
  today,
  series,
}: StepProps & {
  weekStart: IsoWeekday;
  today: string;
  /** The series chosen for a calendar habit, whose days it shows instead of asking them. */
  series: CalendarSeries | undefined;
}) {
  const { t, i18n } = useTranslation('habitForm');
  const ids = useId();
  const calendar = draft.linkType === 'calendar';
  const needed = daysNeeded(draft);
  // A day without a log of a habit to quit already counts, so it takes no number of times.
  const build = draft.subcategory.polarity === 'build';
  const locale = i18n.language;
  const setDays = (days: readonly IsoWeekday[]) =>
    update({ days, timesPerPeriod: Math.max(1, Math.min(draft.timesPerPeriod, days.length)) });
  const modes = MONTHLY_MODES.filter((mode) => mode !== 'any_day' || build).map((value) => ({
    value,
    label: t(MODE_COPY[value]),
  }));
  const setMode = (value: string) => {
    const monthlyMode = value as MonthlyMode;
    update({
      monthlyMode,
      ...(monthlyMode === 'nth_weekday' ? { days: draft.days.slice(0, 1) } : {}),
    });
  };
  // On the wide card the days sit beside the number of times or the kind of month.
  const beside = only !== undefined && only.includes('frequency') && only.includes('days');
  const note = (text: string) => (
    <Text as="p" variant="bodySm" tone="muted">
      {text}
    </Text>
  );
  const monthTimes = isAnyDay(draft) ? (
    <Labeled id={`${ids}-month-times`} label={t('create.frequency.monthTimes')}>
      <Stepper
        aria-labelledby={`${ids}-month-times`}
        min={1}
        max={MONTHLY_TIMES_MAX}
        value={Math.max(1, Math.min(draft.timesPerPeriod, MONTHLY_TIMES_MAX))}
        onValueChange={(timesPerPeriod) => update({ timesPerPeriod })}
        valueText={(_, value) => t('create.frequency.timesValue', { count: value })}
        labels={{
          decrease: t('create.frequency.timesDecrease'),
          increase: t('create.frequency.timesIncrease'),
          minimumReached: t('create.frequency.timesMinimum'),
          maximumReached: t('create.frequency.monthTimesMaximum'),
        }}
      />
      {beside ? null : note(t('create.frequency.monthProrated'))}
    </Labeled>
  ) : null;
  const weekTimes =
    draft.frequency === 'weekly' ? (
      <Labeled id={`${ids}-times`} label={t('create.frequency.times')}>
        <Stepper
          aria-labelledby={`${ids}-times`}
          min={1}
          max={Math.max(1, draft.days.length)}
          value={Math.max(1, Math.min(draft.timesPerPeriod, draft.days.length))}
          onValueChange={(timesPerPeriod) => update({ timesPerPeriod })}
          valueText={(_, value) => t('create.frequency.timesValue', { count: value })}
          labels={{
            decrease: t('create.frequency.timesDecrease'),
            increase: t('create.frequency.timesIncrease'),
            minimumReached: t('create.frequency.timesMinimum'),
            maximumReached: t('create.frequency.timesMaximum'),
          }}
        />
        {beside ? null : note(t('create.frequency.prorated'))}
      </Labeled>
    ) : null;
  const monthMode =
    draft.frequency !== 'monthly' ? null : only ? (
      // Four cards do not fit the step without scrolling, so it chooses as the end does.
      <SelectField
        label={t('create.frequency.monthlyMode')}
        placeholder={t('create.frequency.monthlyMode')}
        labels={{ empty: t('create.measure.unitEmpty') }}
        value={draft.monthlyMode}
        onValueChange={setMode}
        options={modes}
      />
    ) : (
      <RadioCardGroup
        legend={t('create.frequency.monthlyMode')}
        size="sm"
        columns={2}
        value={draft.monthlyMode}
        onValueChange={setMode}
        options={modes}
      />
    );
  const nthWeek =
    needed === 'one' ? (
      <ChipGroup
        label={t('create.frequency.nthWeek')}
        value={String(draft.nthWeek)}
        onValueChange={(value) => value && update({ nthWeek: Number(value) })}
        options={[1, 2, 3, 4, 5].map((value) => ({
          value: String(value),
          label: t(`create.frequency.nth.${value}`),
        }))}
      />
    ) : null;
  const weekdays =
    needed === 'many' ? (
      <DayPicker
        label={t('create.frequency.days')}
        locale={locale}
        weekStart={weekStart}
        value={draft.days}
        onValueChange={setDays}
        error={
          show('days') || draft.days.length === 0 ? t('create.frequency.daysRequired') : undefined
        }
      />
    ) : needed === 'one' ? (
      <DayPicker
        label={t('create.frequency.day')}
        selectionMode="single"
        locale={locale}
        weekStart={weekStart}
        value={draft.days[0] ?? null}
        onValueChange={(day: IsoWeekday) => update({ days: [day] })}
        error={show('nthDay') ? t('create.frequency.dayRequired') : undefined}
      />
    ) : null;
  const frequency = (
    <>
      <ChipGroup
        label={t('create.frequency.label')}
        value={draft.frequency}
        onValueChange={(value) => {
          if (!value) return;
          const frequency = value as Frequency;
          const nth = frequency === 'monthly' && draft.monthlyMode === 'nth_weekday';
          update({ frequency, ...(nth ? { days: draft.days.slice(0, 1) } : {}) });
        }}
        options={FREQUENCIES.map((value) => ({ value, label: t(`create.frequency.${value}`) }))}
      />
      {beside ? (
        <>
          {weekTimes || monthMode ? (
            <StepDialogFields>
              {weekTimes}
              {monthMode}
              {monthTimes}
              {weekdays}
            </StepDialogFields>
          ) : (
            weekdays
          )}
          {weekTimes ? note(t('create.frequency.prorated')) : null}
          {monthTimes ? note(t('create.frequency.monthProrated')) : null}
          {nthWeek}
        </>
      ) : (
        <>
          {weekTimes}
          {monthMode}
          {only ? null : monthTimes}
        </>
      )}
      {draft.frequency === 'quarterly' ? note(t('create.frequency.quarterlyHint')) : null}
    </>
  );
  const days = beside ? null : (
    <>
      {only ? monthTimes : null}
      {nthWeek}
      {weekdays}
      {draft.frequency === 'monthly' && draft.monthlyMode === 'month_days' ? (
        <MonthDayPicker
          label={t('create.frequency.monthDays')}
          hint={t('create.frequency.monthDaysHint')}
          locale={locale}
          value={draft.monthDays}
          onValueChange={(monthDays) => update({ monthDays })}
          error={show('monthDays') ? t('create.frequency.monthDaysRequired') : undefined}
        />
      ) : null}
    </>
  );
  const endOptions = [
    { value: 'never', label: t('create.frequency.endNever') },
    { value: 'on_date', label: t('create.frequency.endOnDate') },
    { value: 'after_count', label: t('create.frequency.endAfterCount') },
    { value: 'once', label: t('create.frequency.endOnce') },
  ];
  const end = (
    <StepDialogFields>
      {only ? (
        <SelectField
          label={t('create.frequency.end')}
          placeholder={t('create.frequency.endNever')}
          labels={{ empty: t('create.measure.unitEmpty') }}
          value={draft.recurrenceEnd}
          onValueChange={(value) => update({ recurrenceEnd: value as RecurrenceEnd })}
          options={endOptions}
        />
      ) : (
        <RadioCardGroup
          legend={t('create.frequency.end')}
          size="sm"
          columns={2}
          value={draft.recurrenceEnd}
          onValueChange={(value) => update({ recurrenceEnd: value as RecurrenceEnd })}
          options={endOptions}
        />
      )}
      {draft.recurrenceEnd === 'on_date' ? (
        <FormField
          type="date"
          calendar={{
            labels: t('create.calendar', { returnObjects: true }) as never,
            locale,
            today,
          }}
          label={t('create.frequency.endDate')}
          // Beside the days the row has no room for it, and the calendar only offers later dates.
          helper={beside ? undefined : t('create.frequency.endDateHelper')}
          placeholder={t('create.frequency.endDatePlaceholder')}
          min={today}
          outOfRangeReason={t('create.frequency.endDateOutOfRange')}
          required
          errorMessages={{
            valueMissing: t('create.frequency.endDateInvalid'),
            rangeUnderflow: t('create.frequency.endDateInvalid'),
          }}
          error={show('endDate') ? t('create.frequency.endDateInvalid') : undefined}
          value={draft.endDate}
          onChange={(event) => update({ endDate: event.target.value })}
        />
      ) : null}
      {draft.recurrenceEnd === 'after_count' ? (
        <Labeled id={`${ids}-count`} label={t('create.frequency.endCount')}>
          <Stepper
            aria-labelledby={`${ids}-count`}
            min={END_COUNT_MIN}
            max={END_COUNT_MAX}
            value={draft.endCount}
            onValueChange={(endCount) => update({ endCount })}
            valueText={(_, value) => t('create.frequency.endCountValue', { count: value })}
            labels={{
              decrease: t('create.frequency.timesDecrease'),
              increase: t('create.frequency.timesIncrease'),
              minimumReached: t('create.frequency.timesMinimum'),
              maximumReached: t('create.frequency.endCountInvalid', {
                min: END_COUNT_MIN,
                max: END_COUNT_MAX,
              }),
            }}
          />
        </Labeled>
      ) : null}
    </StepDialogFields>
  );
  return (
    <StepParts
      only={only}
      parts={[
        { part: 'frequency', content: calendar ? <SeriesDays series={series} /> : frequency },
        { part: 'days', content: !calendar && draft.frequency !== 'quarterly' && days },
        { part: 'end', content: end },
      ]}
    />
  );
}

/**
 * `fixed`: editing a habit (flow 07), so unit, currency and serving stay out (R26).
 * `errors`: what the server refused on the minimum or the target, such as a raised limit.
 */
export function MeasureStep({
  draft,
  update,
  show,
  only,
  fixed = false,
  errors = {},
}: StepProps & { fixed?: boolean; errors?: { minimum?: string; target?: string } }) {
  const { t, i18n } = useTranslation('habitForm');
  const ids = useId();
  const locale = i18n.language;
  const quit = draft.subcategory.polarity === 'quit';
  const unit = unitOf(draft);
  const glasses = unit === 'milliliters' && draft.serving !== null;
  const numberMessages = {
    valueMissing: t('create.measure.number'),
    badInput: t('create.measure.number'),
    rangeUnderflow: t('create.measure.number'),
    rangeOverflow: t('create.measure.number'),
  };
  const volumeLabels = {
    liters: t('onboarding:firstHabit.volume.liters'),
    litersDescription: t('onboarding:firstHabit.volume.litersDescription'),
    milliliters: t('onboarding:firstHabit.volume.milliliters'),
    unit: t('onboarding:firstHabit.volume.unit'),
  };
  const unitName = (value: MeasureUnit) => t(`onboarding:firstHabit.units.${value}.name`);
  const unitShort = (value: MeasureUnit) =>
    value === 'money'
      ? draft.currency.toUpperCase()
      : t(`onboarding:firstHabit.units.${value}.short`);
  const amount = (field: {
    label: string;
    helper: string;
    error: string | undefined;
    value: number | null;
    onValueChange: (value: number | null) => void;
    disabled?: boolean;
  }) => {
    const { disabled, ...rest } = field;
    const lock = disabled
      ? { disabled: true as const, disabledReason: t('create.measure.sameAsMinimum') }
      : {};
    return glasses ? (
      <NumberWithUnit
        {...rest}
        {...lock}
        placeholder={t('create.measure.numberPlaceholder')}
        unit={t('onboarding:firstHabit.serving.glasses')}
        locale={locale}
        decimals={0}
        min={0}
        required
        errorMessages={numberMessages}
      />
    ) : unit === 'milliliters' ? (
      <VolumeField
        {...rest}
        {...lock}
        placeholder={t('create.measure.numberPlaceholder')}
        labels={volumeLabels}
        locale={locale}
        min={0}
        required
        errorMessages={numberMessages}
      />
    ) : (
      <NumberWithUnit
        {...rest}
        {...lock}
        placeholder={t('create.measure.numberPlaceholder')}
        unit={unitShort(unit)}
        locale={locale}
        decimals={unit === 'money' && draft.currency === 'usd' ? 2 : 0}
        min={0}
        required
        errorMessages={numberMessages}
      />
    );
  };
  const changeServing = (next: number | null) => {
    const serving = draft.serving;
    if (serving === null && next !== null) {
      const toGlasses = (ml: number | null) =>
        ml === null ? null : Math.max(1, Math.round(ml / next));
      update({
        serving: next,
        minimum: toGlasses(draft.minimum),
        target: toGlasses(draft.target),
      });
    } else if (serving !== null && next === null) {
      const toMl = (count: number | null) => (count === null ? null : count * serving);
      update({ serving: null, minimum: toMl(draft.minimum), target: toMl(draft.target) });
    } else update({ serving: next });
  };
  const otherUnits = draft.subcategory.allowed_units.filter((value) => value !== unit);
  const repeats = canRepeat(draft);
  const { choosesUnit, choosesCurrency, choosesServing, hasAmounts, hasMore } = measureFields(
    draft,
    fixed,
  );
  const unitFields = (choosesUnit || choosesCurrency || choosesServing) && (
    <>
      {choosesUnit || choosesCurrency ? (
        <StepDialogFields>
          {choosesUnit ? (
            <SelectField
              label={t('create.measure.unit')}
              placeholder={t('create.measure.unitPlaceholder')}
              labels={{ empty: t('create.measure.unitEmpty') }}
              value={draft.unit}
              onValueChange={(value) =>
                update(withSuggestion(draft, draft.subcategory, value as MeasureUnit))
              }
              options={draft.subcategory.allowed_units.map((value) => ({
                value,
                label: unitName(value),
              }))}
            />
          ) : null}
          {choosesCurrency ? (
            <Labeled id={`${ids}-currency`} label={t('create.measure.currency')}>
              <SegmentedControl
                aria-labelledby={`${ids}-currency`}
                value={draft.currency}
                onValueChange={(value) =>
                  update(
                    withSuggestion(draft, draft.subcategory, unit, value === 'usd' ? 'usd' : 'cop'),
                  )
                }
                options={[
                  { value: 'cop', label: 'COP' },
                  { value: 'usd', label: 'USD' },
                ]}
              />
            </Labeled>
          ) : null}
        </StepDialogFields>
      ) : null}
      {choosesServing ? (
        <ServingField
          label={t('onboarding:firstHabit.serving.label')}
          helper={t('onboarding:firstHabit.serving.helper')}
          defaultServing={suggestedServing(draft.subcategory, unit) ?? DEFAULT_SERVING}
          locale={locale}
          errorMessages={numberMessages}
          amount={{
            label: t('onboarding:firstHabit.serving.size'),
            helper: t('onboarding:firstHabit.serving.sizeHelper'),
            placeholder: t('create.measure.numberPlaceholder'),
            labels: volumeLabels,
          }}
          value={draft.serving}
          onValueChange={changeServing}
        />
      ) : null}
    </>
  );
  const weekly = isWeekly(draft);
  const amounts = hasAmounts && (
    <>
      <StepDialogFields>
        {amount({
          label: weekly
            ? t(quit ? 'create.measure.limitEach' : 'create.measure.minimumEach')
            : t(quit ? 'create.measure.limit' : 'create.measure.minimum'),
          helper: t(quit ? 'create.measure.limitHelper' : 'create.measure.minimumHelper'),
          error: show('minimum')
            ? t(quit ? 'create.measure.limitInvalid' : 'create.measure.minimumInvalid')
            : errors.minimum,
          value: draft.minimum,
          onValueChange: (minimum) => update({ minimum }),
        })}
        {amount({
          label: weekly
            ? t(quit ? 'create.measure.idealEach' : 'create.measure.targetEach')
            : t(quit ? 'create.measure.ideal' : 'create.measure.target'),
          helper: t(quit ? 'create.measure.targetHelperQuit' : 'create.measure.targetHelper'),
          error: show('target')
            ? t(quit ? 'create.measure.targetInvalidQuit' : 'create.measure.targetInvalid')
            : errors.target,
          value: draft.sameAsMinimum ? draft.minimum : draft.target,
          onValueChange: (target) => update({ target }),
          disabled: draft.sameAsMinimum,
        })}
      </StepDialogFields>
      <CheckboxField
        checked={draft.sameAsMinimum}
        onChange={(event) =>
          update({
            sameAsMinimum: event.target.checked,
            ...(event.target.checked ? { target: draft.minimum } : {}),
          })
        }
      >
        {t(quit ? 'create.measure.sameAsLimit' : 'create.measure.sameAsMinimum')}
      </CheckboxField>
    </>
  );
  const more = hasMore && (
    <StepDialogFields>
      {repeats ? (
        <ChipGroup
          label={t('create.measure.moments')}
          selectionMode="multiple"
          value={[...draft.moments]}
          onValueChange={(moments) => update({ moments: moments as Moment[] })}
          options={MOMENTS.map((value) => ({ value, label: t(`create.measure.${value}`) }))}
        />
      ) : null}
      {otherUnits.length > 0 ? (
        <SelectField
          label={t('create.measure.extraUnit')}
          hint={t('create.measure.extraUnitHelper')}
          placeholder={t('create.measure.extraUnitPlaceholder')}
          labels={{ empty: t('create.measure.unitEmpty') }}
          value={draft.extraUnit ?? ''}
          onValueChange={(value) => update({ extraUnit: (value || null) as MeasureUnit | null })}
          options={[
            { value: '', label: t('create.measure.extraUnitNone') },
            ...otherUnits.map((value) => ({ value, label: unitName(value) })),
          ]}
        />
      ) : null}
    </StepDialogFields>
  );
  return (
    <StepParts
      only={only}
      parts={[
        { part: 'unit', content: unitFields },
        { part: 'amounts', content: amounts },
        { part: 'more', content: more },
      ]}
    />
  );
}

/** `fixed`: editing a habit (flow 07), whose start is already set. */
export function HorizonStep({
  draft,
  update,
  goal,
  checkpoint = false,
  linked = false,
  fixed = false,
}: StepProps & {
  /** What gives the habit its period: its goal, or the checkpoint it plans. */
  goal: Pick<Goal, 'period_end' | 'period_start'> | undefined;
  /** Whether that period is of a checkpoint. */
  checkpoint?: boolean;
  /** Whether a goal or a checkpoint sets the period: it says so, without dates while unknown. */
  linked?: boolean;
  fixed?: boolean;
}) {
  const { t, i18n } = useTranslation('habitForm');
  if (goal)
    return (
      <Text as="p">
        {t(checkpoint ? 'create.horizon.checkpoint' : 'create.horizon.goal', {
          start: formatDate(goal.period_start, i18n.language),
          end: formatDate(goal.period_end, i18n.language),
        })}
      </Text>
    );
  if (linked)
    return (
      <Text as="p">
        {t(checkpoint ? 'create.horizon.checkpointUndated' : 'create.horizon.goalUndated')}
      </Text>
    );
  return (
    <Stack gap={4}>
      <RadioCardGroup
        legend={t('create.horizon.label')}
        size="sm"
        columns={3}
        value={String(draft.horizon)}
        onValueChange={(value) => update({ horizon: Number(value) as Horizon })}
        options={[7, 30, 90].map((count) => ({
          value: String(count),
          label: t('create.horizon.days', { count }),
        }))}
      />
      {fixed ? null : (
        <RadioCardGroup
          legend={t('create.horizon.start')}
          size="sm"
          columns={2}
          value={draft.start}
          onValueChange={(value) =>
            update({ start: value === 'next_month' ? 'next_month' : 'today' })
          }
          options={[
            { value: 'today', label: t('create.horizon.today') },
            { value: 'next_month', label: t('create.horizon.nextMonth') },
          ]}
        />
      )}
    </Stack>
  );
}

/** `split` leaves the added times to a `ReminderTimes` elsewhere. */
export function RemindersField({
  draft,
  update,
  split = false,
}: Omit<StepProps, 'show'> & { split?: boolean }) {
  const { t, i18n } = useTranslation('habitForm');
  const [time, setTime] = useState('');
  const full = draft.reminders.length >= REMINDERS_MAX;
  const taken = draft.reminders.includes(time);
  const reason = full
    ? t('create.reminders.maxReason', { max: REMINDERS_MAX })
    : time === ''
      ? t('create.reminders.emptyReason')
      : taken
        ? t('create.reminders.duplicate')
        : undefined;
  return (
    <Stack gap={3}>
      <FormField
        type="time"
        clock={{
          labels: {
            open: t('create.reminders.open'),
            hours: t('create.reminders.hours'),
            minutes: t('create.reminders.minutes'),
            period: t('create.reminders.period'),
          },
          locale: i18n.language,
          minuteStep: 5,
        }}
        label={t('create.reminders.label')}
        helper={t('create.reminders.helper', { max: REMINDERS_MAX })}
        placeholder="--:--"
        errorMessages={{}}
        error={taken ? t('create.reminders.duplicate') : undefined}
        value={time}
        onChange={(event) => setTime(event.target.value)}
        action={
          <Button
            type="button"
            variant="soft"
            icon={Plus}
            {...blockedBy(reason)}
            onClick={() => {
              update({ reminders: [...draft.reminders, time].sort() });
              setTime('');
            }}
          >
            {t('create.reminders.add')}
          </Button>
        }
      />
      {!split && draft.reminders.length > 0 ? (
        <ReminderTimes draft={draft} update={update} />
      ) : null}
    </Stack>
  );
}

/** The added times, each one with its remove button; `bare` leaves out the bell, so more fit. */
export function ReminderTimes({
  draft,
  update,
  bare = false,
}: Omit<StepProps, 'show'> & { bare?: boolean }) {
  const { t, i18n } = useTranslation('habitForm');
  return (
    <Stack as="ul" direction="horizontal" gap={2} wrap>
      {draft.reminders.map((value) => (
        <Stack as="li" key={value}>
          <TimeChip
            time={value}
            icon={bare ? 'none' : 'bell'}
            locale={i18n.language}
            removeLabel={t('create.reminders.remove', { time: value })}
            onRemove={() => update({ reminders: draft.reminders.filter((item) => item !== value) })}
          />
        </Stack>
      ))}
    </Stack>
  );
}
