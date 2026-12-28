import {
  Button,
  CheckboxField,
  ChipGroup,
  DayPicker,
  FormField,
  LabelPicker,
  MonthDayPicker,
  NumberWithUnit,
  RadioCardGroup,
  SegmentedControl,
  SelectField,
  SeriesPicker,
  ServingField,
  Stack,
  Stepper,
  Switch,
  Tabs,
  Text,
  TimeChip,
  TreePicker,
  type TreePickerArea,
  VolumeField,
} from '@mikairo/ui';
import { CalendarDays, Leaf, Plus, Repeat, Sprout } from 'lucide-react';
import { Fragment, type ReactNode, useId, useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import {
  blockedBy,
  measureRule,
  PROBLEM_PARTS,
  type StepPart,
  withSuggestion,
} from '@/features/habits/habit-form/form-helpers';
import {
  canRepeat,
  daysNeeded,
  isAnyDay,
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
import type { ShownTabs } from '@/features/onboarding/use-seen-tabs';
import type { components } from '@/shared/api/schema.gen';
import { formatLocalDate } from '@/shared/lib/dates';

const formatDate = (date: string, locale: string) =>
  formatLocalDate(date, locale, { day: 'numeric', month: 'short' });

type Subcategory = components['schemas']['Subcategory'];
type Polarity = Subcategory['polarity'];

/** A glass, the serving when the subcategory suggests none. */
const DEFAULT_SERVING = 250;
/** Subcategories per tab in the onboarding: with their polarity they fit 360x640 four at a time. */
const SUBCATEGORIES_PER_TAB = 4;

export interface StepProps {
  draft: HabitDraft;
  update: (patch: Partial<HabitDraft>) => void;
  /** Whether a problem shows: after Next was tried on the step. */
  show: (problem: DraftProblem) => boolean;
  /** Splits the step in tabs, for a page that must not scroll; left out, one column. */
  tabs?: StepTabs;
}

/** The tab open in a step, kept by the form so Next can open the one with a problem. */
export interface StepTabs {
  value: StepPart | undefined;
  onChange: (part: StepPart) => void;
  /** The step the tabs belong to. */
  step: string;
  /** Told the tabs on screen and the open one, so Next can wait until all were opened. */
  onShow: (shown: ShownTabs | null) => void;
}

/** The parts of a step one after the other or, with `tabs`, one per tab; `false` has no content. */
export function StepParts({
  parts,
  show,
  tabs,
}: Pick<StepProps, 'tabs'> & {
  /** `count` shows in the label of the tab. */
  parts: readonly { part: StepPart; content: ReactNode; count?: number }[];
  show?: StepProps['show'];
}) {
  const { t } = useTranslation('habitForm');
  const filled = parts.filter(({ content }) => content !== false);
  const [first] = filled;
  const open = filled.find(({ part }) => part === tabs?.value) ?? first;
  const inTabs = tabs !== undefined && filled.length > 1;
  const names = inTabs ? filled.map(({ part }) => part).join() : '';
  const step = tabs?.step;
  const onShow = tabs?.onShow;
  const openPart = open?.part;
  useLayoutEffect(() => {
    if (!names || !step || !openPart) return undefined;
    onShow?.({ list: step, open: openPart, tabs: names.split(',') });
    return () => onShow?.(null);
  }, [names, onShow, openPart, step]);
  if (!inTabs || !open)
    return (
      <Stack gap={6}>
        {filled.map(({ part, content }) => (
          <Fragment key={part}>{content}</Fragment>
        ))}
      </Stack>
    );
  const invalid = (part: StepPart) =>
    Object.entries(PROBLEM_PARTS).some(
      ([problem, holder]) => holder === part && show?.(problem as DraftProblem),
    );
  return (
    <Tabs
      aria-label={t('create.tabs.list')}
      invalidLabel={t('create.tabs.invalid')}
      value={open.part}
      onValueChange={(value) => tabs.onChange(value as StepPart)}
      items={filled.map(({ part, content, count }) => ({
        value: part,
        label: t(`create.tabs.${part}`, { count }),
        invalid: invalid(part),
        panel: <Stack gap={4}>{content}</Stack>,
      }))}
    />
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
  labels,
  label,
  paged = false,
  onShowTabs,
}: {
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
  labels: LabelFieldProps['labels'] | null;
  label: (item: { name_es: string | null; name_en: string | null }) => string;
  /** Shows a long category in tabs, for a page that must not scroll. */
  paged?: boolean;
  /** Told the tabs of a long category on screen and the open one. */
  onShowTabs?: (shown: ShownTabs | null) => void;
}) {
  const { t, i18n } = useTranslation('habitForm');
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
          size={paged ? 'sm' : 'md'}
          value={polarity}
          onValueChange={(value) => setPolarity(value === 'quit' ? 'quit' : 'build')}
          options={[
            {
              value: 'build',
              label: t('create.other.build'),
              description: paged ? undefined : t('create.other.buildDescription'),
              icon: Sprout,
              ...blockedBy(polarityReasons.build),
            },
            {
              value: 'quit',
              label: t('create.other.quit'),
              description: paged ? undefined : t('create.other.quitDescription'),
              icon: Leaf,
              ...blockedBy(polarityReasons.quit),
            },
          ]}
        />
        <Stack direction="horizontal" gap={3} wrap>
          <Button
            type="button"
            variant="secondary"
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
        {...(paged
          ? {
              pages: {
                size: SUBCATEGORIES_PER_TAB,
                name: t('create.tabs.subcategories'),
                label: (first: number, last: number) => t('create.tabs.range', { first, last }),
                mark: t('create.tabs.chosen'),
                onShow: onShowTabs,
              },
            }
          : {})}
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
      {labels ? <LabelField labels={labels} label={label} /> : null}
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

export function NameStep({
  draft,
  update,
  show,
  tabs,
  titleError,
  onTitleChange,
  labelField,
}: StepProps & {
  titleError: string | undefined;
  onTitleChange: () => void;
  /** The label of the habit, when the place step has no room for it. */
  labelField?: ReactNode;
}) {
  const { t } = useTranslation('habitForm');
  const quit = draft.subcategory.polarity === 'quit';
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
      <FormField
        type="multiline"
        rows={3}
        label={t('create.description')}
        helper={t('create.descriptionHelper')}
        placeholder={t('create.descriptionPlaceholder')}
        maxLength={280}
        counterLabel={(count, max) => t('onboarding:firstHabit.counter', { count, max })}
        errorMessages={{}}
        error={show('description') ? t('create.errors.description') : undefined}
        value={draft.description}
        onChange={(event) => update({ description: event.target.value })}
      />
    </>
  );
  return (
    <StepParts
      tabs={tabs}
      show={show}
      parts={[
        { part: 'name', content: fields },
        { part: 'label', content: labelField ?? false },
      ]}
    />
  );
}

export function LinkStep({
  draft,
  update,
  show,
  calendarReason,
  goals,
  checkpoint,
  series,
  seriesLoading,
  holders,
  colors,
  timeZone,
  linkError,
}: StepProps & {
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
  linkError: string | undefined;
}) {
  const { t, i18n } = useTranslation('habitForm');
  const calendar = draft.linkType === 'calendar';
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
  const goalOptions = goals.map((goal) => ({
    value: goal.id,
    label: goal.title,
    description: t('create.link.goalPeriod', {
      start: formatDate(goal.period_start, i18n.language),
      end: formatDate(goal.period_end, i18n.language),
    }),
  }));
  return (
    <Stack gap={6}>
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
        value={draft.linkType}
        onValueChange={(value) =>
          update(
            value === 'calendar'
              ? { linkType: 'calendar', goal: null, repeatable: false, serving: null }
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
      {calendar ? (
        <>
          <SeriesPicker
            legend={t('create.link.series')}
            hint={t('create.link.seriesHint')}
            required
            loading={seriesLoading}
            loadingLabel={t('create.link.seriesLoading')}
            value={draft.series ?? undefined}
            onValueChange={(value) => update({ series: value })}
            error={show('series') ? t('create.link.seriesRequired') : linkError}
            empty={{
              title: t('create.link.seriesEmptyTitle'),
              description: t('create.link.seriesEmpty'),
              action: null,
            }}
            series={series.map((item) => ({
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
          {checkpoint ? null : (
            <RadioCardGroup
              legend={t('create.link.goal')}
              hint={t('create.link.goalHint')}
              required
              value={draft.goal ?? undefined}
              onValueChange={(value) => update({ goal: value })}
              error={show('goal') ? t('create.link.goalRequired') : undefined}
              options={goalOptions}
            />
          )}
        </>
      ) : goals.length > 0 && !checkpoint ? (
        <RadioCardGroup
          legend={t('create.link.goalOptional')}
          hint={t('create.link.goalHint')}
          value={draft.goal ?? ''}
          onValueChange={(value) => update({ goal: value || null })}
          options={[{ value: '', label: t('create.link.goalNone') }, ...goalOptions]}
        />
      ) : null}
    </Stack>
  );
}

const MONTHLY_MODES = ['weekdays', 'nth_weekday', 'month_days', 'any_day'] as const;
const MODE_COPY = {
  weekdays: 'create.frequency.weekdays',
  nth_weekday: 'create.frequency.nthWeekday',
  month_days: 'create.frequency.monthDays',
  any_day: 'create.frequency.anyDay',
} as const satisfies Record<MonthlyMode, string>;

export function FrequencyStep({
  draft,
  update,
  show,
  tabs,
  weekStart,
  today,
}: StepProps & { weekStart: IsoWeekday; today: string }) {
  const { t, i18n } = useTranslation('habitForm');
  const ids = useId();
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
      <Text as="p" variant="bodySm" tone="muted">
        {t('create.frequency.monthProrated')}
      </Text>
    </Labeled>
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
      {draft.frequency === 'weekly' ? (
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
          <Text as="p" variant="bodySm" tone="muted">
            {t('create.frequency.prorated')}
          </Text>
        </Labeled>
      ) : null}
      {draft.frequency !== 'monthly' ? null : tabs ? (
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
          value={draft.monthlyMode}
          onValueChange={setMode}
          options={modes}
        />
      )}
      {tabs ? null : monthTimes}
      {draft.frequency === 'quarterly' ? (
        <Text as="p" variant="bodySm" tone="muted">
          {t('create.frequency.quarterlyHint')}
        </Text>
      ) : null}
    </>
  );
  const days = (
    <>
      {tabs ? monthTimes : null}
      {needed === 'many' ? (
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
      ) : null}
      {needed === 'one' ? (
        <>
          <ChipGroup
            label={t('create.frequency.nthWeek')}
            value={String(draft.nthWeek)}
            onValueChange={(value) => value && update({ nthWeek: Number(value) })}
            options={[1, 2, 3, 4, 5].map((value) => ({
              value: String(value),
              label: t(`create.frequency.nth.${value}`),
            }))}
          />
          <DayPicker
            label={t('create.frequency.day')}
            selectionMode="single"
            locale={locale}
            weekStart={weekStart}
            value={draft.days[0] ?? null}
            onValueChange={(day: IsoWeekday) => update({ days: [day] })}
            error={show('nthDay') ? t('create.frequency.dayRequired') : undefined}
          />
        </>
      ) : null}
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
    <>
      {tabs ? (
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
          helper={t('create.frequency.endDateHelper')}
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
    </>
  );
  return (
    <StepParts
      tabs={tabs}
      show={show}
      parts={[
        { part: 'frequency', content: frequency },
        { part: 'days', content: draft.frequency !== 'quarterly' && days },
        { part: 'end', content: end },
      ]}
    />
  );
}

/**
 * `fixed`: editing a habit (flow 07), so unit, currency, serving and repeatable stay out (R26).
 * `errors`: what the server refused on the minimum or the target, such as a raised limit.
 */
export function MeasureStep({
  draft,
  update,
  show,
  tabs,
  fixed = false,
  errors = {},
}: StepProps & { fixed?: boolean; errors?: { minimum?: string; target?: string } }) {
  const { t, i18n } = useTranslation('habitForm');
  const ids = useId();
  const locale = i18n.language;
  const quit = draft.subcategory.polarity === 'quit';
  const unit = unitOf(draft);
  const calendar = draft.linkType === 'calendar';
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
        repeatable: true,
      });
    } else if (serving !== null && next === null) {
      const toMl = (count: number | null) => (count === null ? null : count * serving);
      update({ serving: null, minimum: toMl(draft.minimum), target: toMl(draft.target) });
    } else update({ serving: next });
  };
  const otherUnits = draft.subcategory.allowed_units.filter((value) => value !== unit);
  const repeats = canRepeat(draft) && (draft.repeatable || draft.serving !== null);
  const choosesUnit = !fixed && !calendar && draft.subcategory.allowed_units.length > 1;
  const choosesCurrency = !fixed && unit === 'money';
  const choosesServing = !fixed && unit === 'milliliters' && !calendar;
  const unitFields = (choosesUnit || choosesCurrency || choosesServing) && (
    <>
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
  const weekly = draft.frequency === 'weekly';
  const amounts = unit !== 'yes_no' && (
    <>
      {/* The create form says it under the title of the step. */}
      {fixed ? (
        <Text as="p" variant="bodySm" tone="muted">
          {measureRule(draft, t, locale)}
        </Text>
      ) : null}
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
      {amount({
        label: t(weekly ? 'create.measure.targetEach' : 'create.measure.target'),
        helper: t(quit ? 'create.measure.targetHelperQuit' : 'create.measure.targetHelper'),
        error: show('target')
          ? t(quit ? 'create.measure.targetInvalidQuit' : 'create.measure.targetInvalid')
          : errors.target,
        value: draft.sameAsMinimum ? draft.minimum : draft.target,
        onValueChange: (target) => update({ target }),
        disabled: draft.sameAsMinimum,
      })}
    </>
  );
  const more = ((!fixed && canRepeat(draft)) || repeats || otherUnits.length > 0) && (
    <>
      {!fixed && canRepeat(draft) ? (
        <Switch
          label={t('create.measure.repeatable')}
          checked={draft.repeatable || draft.serving !== null}
          onCheckedChange={(repeatable) =>
            update(repeatable ? { repeatable } : { repeatable, serving: null, moments: [] })
          }
        />
      ) : null}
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
    </>
  );
  return (
    <StepParts
      tabs={tabs}
      show={show}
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
  fixed = false,
}: StepProps & {
  /** What gives the habit its period: its goal, or the checkpoint it plans. */
  goal: Pick<Goal, 'period_end' | 'period_start'> | undefined;
  /** Whether that period is of a checkpoint. */
  checkpoint?: boolean;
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
  return (
    <Stack gap={6}>
      <RadioCardGroup
        legend={t('create.horizon.label')}
        size="sm"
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
      />
      <Stack direction="horizontal">
        <Button
          type="button"
          variant="secondary"
          icon={Plus}
          {...blockedBy(reason)}
          onClick={() => {
            update({ reminders: [...draft.reminders, time].sort() });
            setTime('');
          }}
        >
          {t('create.reminders.add')}
        </Button>
      </Stack>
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
