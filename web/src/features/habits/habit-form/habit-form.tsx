import {
  Banner,
  Button,
  ConfirmDialog,
  Stack,
  StepDialogFields,
  SummaryCard,
  Text,
  toast,
  type TreePickerArea,
} from '@mikairo/ui';
import {
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronRight,
  FileClock,
  Gauge,
  Hourglass,
  MapPin,
  PenLine,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import { PolicyLink } from '@/features/auth/consent-fields';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { clearDraft, loadDraft, saveDraft } from '@/features/habits/habit-form/draft-store';
import {
  daysNeeded,
  isAnyDay,
  isWeekly,
  type DraftProblem,
  END_COUNT_MAX,
  END_COUNT_MIN,
  draftProblems,
  type HabitDraft,
  needsMonthDayConfirmation,
  newDraft,
  toHabitCreate,
  unitOf,
} from '@/features/habits/habit-form/habit-draft';
import {
  FrequencyStep,
  HorizonStep,
  LabelField,
  type LinkError,
  LinkStep,
  MeasureStep,
  NameStep,
  PlaceStep,
  RemindersField,
  ReminderTimes,
  StepParts,
} from '@/features/habits/habit-form/habit-form-steps';
import {
  blockedBy,
  measureRule,
  withSuggestion,
  type StepPart,
} from '@/features/habits/habit-form/form-helpers';
import {
  DIALOG_TABS,
  type DialogTab,
  habitPages,
  holdsProblem,
  pageIndexOf,
} from '@/features/habits/habit-form/form-pages';
import {
  isOpenGoalOf,
  useCreateLabel,
  useCreateSubcategory,
  useGoals,
  useLabels,
} from '@/features/habits/habit-form/use-habit-form-data';
import { useCreateHabit } from '@/features/habits/use-habits';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/shared/offline/db';
import {
  type CalendarSeries,
  useCalendarIntegration,
  useCalendarSeries,
  useCalendarSources,
} from '@/features/integrations/use-calendar';
import { type IsoWeekday, subcategoryRefusal } from '@/features/onboarding/first-habit';
import type { Habit } from '@/features/habits/use-habits';
import { describeError } from '@/shared/api/describe-error';
import { useEnums } from '@/shared/api/enums';
import { isApiError } from '@/shared/api/problem';
import type { components } from '@/shared/api/schema.gen';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

type Subcategory = components['schemas']['Subcategory'];
type LifeAreaTree = components['schemas']['LifeAreaTree'];
type Polarity = Subcategory['polarity'];

/** The tabs of the dialog and the page of the open one. */
export interface HabitFormTabs {
  open: DialogTab;
  /** `done`: complete and before the open one; `locked`: an earlier one is not complete. */
  items: readonly { value: DialogTab; done: boolean; locked: boolean }[];
  /** The page on screen among the ones of the open tab, from 1. */
  part: number;
  parts: number;
  onOpen: (tab: DialogTab) => void;
}

/** What the form hands its frame: the dialog of `/habits/new` or the onboarding's StepFrame. */
export interface HabitFormFrame {
  title: string;
  /** Whether the parts on screen already say what the title does, so a frame can leave it out. */
  namesItself: boolean;
  subtitle: string;
  /** The page on screen among all of them, from 1. */
  page: number;
  pages: number;
  /** Back to the previous page; undefined on the first one, where the frame decides. */
  onBack: (() => void) | undefined;
  banner: ReactNode;
  action: ReactNode;
  busy: boolean;
  /** A sentence on what the page asks: the amounts of the measure, or the two answers of the horizon. */
  hint: string | undefined;
  tabs: HabitFormTabs;
  /** Runs Next, or Create on the last step. */
  onSubmit: () => void;
  children: ReactNode;
}

/** A checkpoint a habit is created from: its period, and the objective it belongs to. */
export interface PlannedCheckpoint {
  id: string;
  objective: string;
  period_start: string;
  period_end: string;
}

export interface HabitFormProps {
  /** Where the draft is kept on this device. */
  draftKey: string;
  /** Joins the short pages. Next always waits until the page on screen is complete. */
  wide?: boolean;
  /** Leaves out the free or calendar step: the habit is free. */
  freeOnly?: boolean;
  /** The part of the tree offered, such as the areas and the polarity chosen in the onboarding. */
  narrowTree?: (tree: readonly LifeAreaTree[]) => LifeAreaTree[];
  /** Why the "Otro" form cannot create a subcategory of a polarity, when it cannot. */
  polarityReasons?: Partial<Record<Polarity, string>>;
  /** The open checkpoint of the vision the habit plans; it takes the place of a goal (flow 21). */
  checkpoint?: PlannedCheckpoint;
  onCreated: (created: { habit: Habit; dueToday: boolean }) => void;
  frame: (props: HabitFormFrame) => ReactNode;
}

/** Up to this many areas say what they cover. */
const AREAS_WITH_DESCRIPTION = 4;

const ALL_STEPS = [
  'place',
  'name',
  'link',
  'frequency',
  'measure',
  'horizon',
  'reminders',
] as const;
type Step = (typeof ALL_STEPS)[number];

/** What to say about each problem. */
const PROBLEM_COPY = {
  title: 'create.errors.title',
  titleDigits: 'create.errors.titleDigits',
  description: 'create.errors.description',
  series: 'create.link.seriesRequired',
  goal: 'create.link.goalRequired',
  days: 'create.frequency.daysRequired',
  nthDay: 'create.frequency.dayRequired',
  monthDays: 'create.frequency.monthDaysRequired',
  endDate: 'create.frequency.endDateInvalid',
  endCount: 'create.frequency.endCountInvalid',
  minimum: 'create.measure.minimumInvalid',
  target: 'create.measure.targetInvalid',
} as const satisfies Record<DraftProblem, string>;
const QUIT_COPY = {
  minimum: 'create.measure.limitInvalid',
  target: 'create.measure.targetInvalidQuit',
} as const;

/** A tree name in the reader's language, the other one when it is missing (own subcategories). */
function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/** Whether a habit starting today is due today: a weekday habit on one of its days (flow 06). */
function dueToday(draft: HabitDraft, today: string, series: CalendarSeries | undefined): boolean {
  if (draft.linkType === 'calendar') return series?.next_days[0] === today;
  if (draft.start !== 'today' || daysNeeded(draft) !== 'many' || draft.frequency === 'monthly')
    return false;
  const weekday = (((new Date(`${today}T12:00:00`).getDay() + 6) % 7) + 1) as IsoWeekday;
  return draft.days.includes(weekday);
}

/**
 * The habit form of flow 06 in the order of the journey. The draft stays on this device while the
 * form is open and is offered on the next visit (decision 5). The dialog of `/habits/new` and step
 * 11 of the onboarding each give it their own frame.
 */
export function HabitForm({
  draftKey,
  wide = false,
  freeOnly = false,
  narrowTree,
  polarityReasons,
  checkpoint,
  onCreated,
  frame,
}: HabitFormProps) {
  const { t, i18n } = useTranslation('habitForm');
  const locale = i18n.language;
  const me = useMe();
  const enums = useEnums();
  const tree = useLifeTree();
  const labels = useLabels();
  const goals = useGoals();
  const calendar = useCalendarIntegration();
  const connected = calendar.data?.connected ?? false;
  const series = useCalendarSeries(connected);
  const sources = useCalendarSources(connected);
  const holders = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((habit) => [habit.id, habit.title])),
    [],
    new Map<string, string>(),
  );
  const create = useCreateHabit();
  const grantConsent = useUpdateMe();
  const createLabel = useCreateLabel();
  const createSubcategory = useCreateSubcategory();
  const online = useOnline();

  const [draft, setDraft] = useState<HabitDraft>();
  const [step, setStep] = useState(0);
  const [openPart, setOpenPart] = useState<{ step: Step; part: StepPart }>();
  const [stored, setStored] = useState<{ draft: HabitDraft; step: number } | null>();
  const [titleError, setTitleError] = useState<string>();
  const [refusal, setRefusal] = useState<string>();
  const [linkError, setLinkError] = useState<LinkError>();
  const [saveError, setSaveError] = useState<string>();
  const [otherError, setOtherError] = useState<string>();
  const [labelError, setLabelError] = useState<string>();
  const [existingLabel, setExistingLabel] = useState<string>();
  const [confirmingDays, setConfirmingDays] = useState(false);
  const [askingConsent, setAskingConsent] = useState(false);

  const user = me.data;
  const today = user ? todayIn(user.timezone) : '';
  const limits = enums.data?.limits;
  const STEPS: readonly Step[] = freeOnly ? ALL_STEPS.filter((item) => item !== 'link') : ALL_STEPS;
  const current: Step = STEPS[step] ?? 'place';
  const pages = habitPages(draft, { wide, freeOnly });
  const pageIndex = pageIndexOf(pages, {
    step: current,
    part: openPart?.step === current ? openPart.part : undefined,
  });
  const page = pages[pageIndex];
  // The page can belong to another question: the wide card puts the horizon with the measure.
  const asked: Step = page && page.step !== 'fixed' ? page.step : current;
  const withHorizon = page?.parts.includes('horizon') ?? false;
  const goTo = (target: Step, part?: StepPart) => {
    setStep(STEPS.indexOf(target));
    setOpenPart(part && { step: target, part });
  };
  const goToPage = (index: number) => {
    const target = pages[index];
    // An edit is the only one with `fixed`, and it has its own dialog.
    if (target && target.step !== 'fixed') goTo(target.step, target.parts[0]);
  };

  useEffect(() => {
    let live = true;
    void loadDraft(draftKey).then((value) => live && setStored(value ?? null));
    return () => {
      live = false;
    };
  }, [draftKey]);

  useEffect(() => {
    if (draft && stored === null) void saveDraft({ draft, step }, draftKey);
  }, [draft, step, stored, draftKey]);

  const offered = useMemo(
    () => (narrowTree ? narrowTree(tree.data ?? []) : (tree.data ?? [])),
    [tree.data, narrowTree],
  );
  const subcategories = useMemo(() => {
    const byId = new Map<string, Subcategory & { area: string }>();
    for (const area of offered)
      for (const category of area.categories)
        for (const item of category.subcategories) byId.set(item.id, { ...item, area: area.key });
    return byId;
  }, [offered]);

  const areas = useMemo<TreePickerArea[]>(
    () =>
      offered.map((area) => ({
        key: area.key,
        name: nameIn(area, locale),
        // The eight areas fit without scrolling only by their names.
        ...(offered.length > AREAS_WITH_DESCRIPTION
          ? {}
          : { description: locale.startsWith('en') ? area.description_en : area.description_es }),
        categories: area.categories.map((category) => ({
          key: category.key,
          name: nameIn(category, locale),
          subcategories: category.subcategories.map((item) => ({
            id: item.id,
            name: nameIn(item, locale),
            keywords: locale.startsWith('en') ? item.keywords_en : item.keywords_es,
            polarity: item.polarity,
            custom: item.is_custom,
          })),
        })),
      })),
    [offered, locale],
  );

  const area = draft ? subcategories.get(draft.subcategory.id)?.area : undefined;
  const openGoals = useMemo(
    () => (goals.data ?? []).filter((goal) => area && isOpenGoalOf(goal, area, today)),
    [goals.data, area, today],
  );
  // Every active series shows; one another habit holds stays blocked and names it (flow 12, decision 3).
  const activeSeries = (series.data ?? []).filter((item) => item.is_active);
  const chosenSeries = activeSeries.find((item) => item.id === draft?.series);
  const colors = new Map((sources.data ?? []).map((source) => [source.name, source.color]));
  const chosenGoal = openGoals.find((goal) => goal.id === draft?.goal);
  const ownSubcategories = [...subcategories.values()].filter((item) => item.is_custom).length;

  const problems = draft && today ? draftProblems(draft, today) : [];
  // Next stays closed, so it says at once what is wrong with a value already there.
  const wrong: Partial<Record<DraftProblem, boolean>> = {
    titleDigits: true,
    description: true,
    days: true,
    monthDays: true,
    minimum: draft?.minimum !== null,
    target: draft?.target !== null,
  };
  const shows = (problem: DraftProblem) => problems.includes(problem) && wrong[problem] === true;
  const update = (patch: Partial<HabitDraft>) =>
    setDraft((value) => (value ? { ...value, ...patch } : value));

  const pick = (id: string, from: Subcategory | undefined = subcategories.get(id)) => {
    if (!from) return;
    setRefusal(undefined);
    const base = draft && draft.subcategory.id !== id ? { ...draft, subcategory: from } : draft;
    const next = base ?? newDraft(from, 'cop');
    setDraft({
      ...next,
      ...(checkpoint ? { checkpoint: checkpoint.id } : {}),
      subcategory: from,
      ...withSuggestion(next, from, from.default_unit),
    });
  };

  const quit = draft?.subcategory.polarity === 'quit';
  const byCalendar = draft?.linkType === 'calendar';
  const calendarReason = quit
    ? t('create.link.noQuit')
    : !connected
      ? t('create.link.noConnection')
      : draft && !draft.subcategory.allowed_units.includes('minutes')
        ? t('create.link.noTime')
        : openGoals.length === 0 && !checkpoint
          ? t('create.link.noGoal')
          : undefined;

  const problemText = (problem: DraftProblem) =>
    problem === 'endCount'
      ? t(PROBLEM_COPY.endCount, { min: END_COUNT_MIN, max: END_COUNT_MAX })
      : t(
          quit && problem in QUIT_COPY
            ? QUIT_COPY[problem as keyof typeof QUIT_COPY]
            : PROBLEM_COPY[problem],
        );

  const consentWithdrawn = user ? !user.sensitive_data_consent : false;
  const blockedReason = !online ? t('create.offlineReason') : undefined;

  /** What the page still needs, in words. */
  const [problem] = page ? problems.filter((item) => holdsProblem(page, item)) : [];
  const missing = !draft ? t('create.dialog.placeFirst') : problem && problemText(problem);

  const save = (confirmed = false) => {
    if (!draft) return;
    if (needsMonthDayConfirmation(draft) && !confirmed) {
      setConfirmingDays(true);
      return;
    }
    setSaveError(undefined);
    create.mutate(toHabitCreate(draft, confirmed), {
      onSuccess: (habit) => {
        setConfirmingDays(false);
        void clearDraft(draftKey);
        onCreated({ habit, dueToday: dueToday(draft, today, chosenSeries) });
      },
      onError: (error) => {
        setConfirmingDays(false);
        if (!isApiError(error)) {
          setSaveError(describeError(error));
          return;
        }
        const field = (name: string) => error.fieldErrors[name]?.[0];
        const refused = subcategoryRefusal(field('subcategory')?.code);
        if (refused) {
          setRefusal(t(`create.errors.${refused}`));
          goTo('place');
        } else if (error.code === 'habit_title_taken') {
          setTitleError(t('create.errors.titleTaken'));
          goTo('name');
        } else if (field('title')) {
          setTitleError(
            field('title')?.code === 'title_has_digits'
              ? t('create.errors.titleDigits')
              : field('title')?.message,
          );
          goTo('name');
        } else if (error.code === 'month_day_confirmation_required') {
          setConfirmingDays(true);
        } else if (
          [
            'calendar_connection_required',
            'calendar_series_invalid',
            'calendar_series_taken',
            'calendar_series_overlaps',
            'goal_branch_mismatch',
            'goal_not_open',
          ].includes(error.code) ||
          field('goal') ||
          field('calendar_series')
        ) {
          const refused = error.code.startsWith('goal_') || field('goal') ? 'goal' : 'series';
          setLinkError({ field: refused, message: describeError(error) });
          goTo('link', draft.linkType === 'calendar' ? refused : 'kind');
          void series.refetch();
          void goals.refetch();
        } else if (error.code === 'habit_limit_reached') {
          setSaveError(t('create.habitLimit', { limit: error.limit ?? limits?.habits_max ?? 100 }));
        } else setSaveError(describeError(error));
      },
    });
  };

  const next = () => {
    if (!draft || missing) return;
    if (pageIndex < pages.length - 1) goToPage(pageIndex + 1);
    else if (consentWithdrawn) setAskingConsent(true);
    else save();
  };

  const closeConsent = () => {
    setAskingConsent(false);
    grantConsent.reset();
  };
  const giveConsent = () =>
    grantConsent.mutate(
      { sensitive_data_consent: true },
      {
        onSuccess: () => {
          toast(t('settings:privacy.granted'));
          closeConsent();
          save();
        },
      },
    );

  const createOther = async (
    category: string,
    name: string,
    polarity: Subcategory['polarity'],
  ): Promise<boolean> => {
    setOtherError(undefined);
    try {
      const subcategory = await createSubcategory.mutateAsync({ category, name, polarity });
      pick(subcategory.id, subcategory);
      return true;
    } catch (error) {
      setOtherError(
        isApiError(error) && error.code === 'subcategory_name_taken'
          ? t('create.other.nameTaken')
          : isApiError(error) && error.code === 'subcategory_limit_reached'
            ? t('create.other.limitReason', {
                limit: error.limit ?? limits?.subcategories_max ?? 30,
              })
            : isApiError(error) && error.fieldErrors.name?.[0]
              ? t('create.other.nameInvalid')
              : t('create.other.failed'),
      );
      return false;
    }
  };

  const addLabel = async (name: string): Promise<boolean> => {
    setLabelError(undefined);
    setExistingLabel(undefined);
    try {
      const label = await createLabel.mutateAsync(name);
      update({ label: label.id });
      return true;
    } catch (error) {
      if (isApiError(error) && error.code === 'label_name_taken') {
        setLabelError(t('create.label.taken'));
        setExistingLabel(error.existingId);
      } else if (isApiError(error) && error.code === 'label_limit_reached') {
        setLabelError(
          t('create.label.limitReason', { limit: error.limit ?? limits?.labels_max ?? 50 }),
        );
      } else setLabelError(t('create.label.failed'));
      return false;
    }
  };

  const last = pageIndex === pages.length - 1 && Boolean(draft);
  const incomplete = (tab: DialogTab) =>
    !draft ||
    problems.some((problem) =>
      pages.some((item) => item.tab === tab && holdsProblem(item, problem)),
    );
  const unitName = draft ? t(`onboarding:firstHabit.units.${unitOf(draft)}.name`) : '';

  // The offline notice waits for the page it blocks: the answers before it stay on this device.
  // The consent has no notice there: Create asks for it.
  const banner =
    !online && last ? (
      <Banner
        tone="warning"
        title={t('create.offlineTitle')}
        dismissLabel={t('create.dismiss')}
        action={null}
      >
        {t('create.offlineReason')}
      </Banner>
    ) : saveError ? (
      <Banner
        tone="error"
        title={t('create.failedTitle')}
        dismissLabel={t('create.dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => save()}
          >
            {t('create.retry')}
          </Button>
        }
      >
        {saveError}
      </Banner>
    ) : undefined;

  const action = last ? (
    <Button
      type="submit"
      icon={Check}
      {...(create.isPending ? busy(true, t('create.saving')) : blockedBy(blockedReason))}
    >
      {t('create.create')}
    </Button>
  ) : (
    <Button type="submit" icon={ChevronRight} {...blockedBy(missing)}>
      {t('create.next')}
    </Button>
  );

  const only = page?.parts;
  const open: DialogTab = page?.tab ?? 'place';

  const byEvent = byCalendar && asked === 'frequency';
  const measureTitle = t(
    draft && isWeekly(draft) ? 'create.summary.measureEach' : 'create.summary.measure',
  );
  const summary = draft
    ? {
        habit: (
          <>
            <SummaryCard
              as="li"
              icon={MapPin}
              title={t('create.summary.place')}
              value={nameIn(draft.subcategory, locale)}
              action={{
                label: t('create.summary.edit'),
                ariaLabel: t('create.summary.editLabel', { part: t('create.summary.place') }),
                onClick: () => goTo('place'),
              }}
            />
            <SummaryCard
              as="li"
              icon={PenLine}
              title={t('create.summary.name')}
              value={draft.title.trim()}
              action={{
                label: t('create.summary.edit'),
                ariaLabel: t('create.summary.editLabel', { part: t('create.summary.name') }),
                onClick: () => goTo('name'),
              }}
            />
          </>
        ),
        plan: (
          <>
            <SummaryCard
              as="li"
              icon={CalendarDays}
              title={t('create.summary.frequency')}
              value={
                byCalendar
                  ? t('create.frequency.byEvent')
                  : isAnyDay(draft)
                    ? t('create.frequency.anyDaySummary', { count: draft.timesPerPeriod })
                    : t(`create.frequency.${draft.frequency}`)
              }
              action={{
                label: t('create.summary.edit'),
                ariaLabel: t('create.summary.editLabel', { part: t('create.summary.frequency') }),
                onClick: () => goTo('frequency'),
              }}
            />
            <SummaryCard
              as="li"
              icon={Gauge}
              title={measureTitle}
              value={
                unitOf(draft) === 'yes_no'
                  ? t(quit ? 'create.summary.yesNoQuit' : 'create.summary.yesNo')
                  : `${t(quit ? 'create.summary.measureValueQuit' : 'create.summary.measureValue', {
                      minimum: draft.minimum ?? 0,
                      target: draft.sameAsMinimum ? (draft.minimum ?? 0) : (draft.target ?? 0),
                    })} ${draft.serving !== null ? t('onboarding:firstHabit.serving.glasses') : unitName}`
              }
              action={{
                label: t('create.summary.edit'),
                ariaLabel: t('create.summary.editLabel', { part: measureTitle }),
                onClick: () => goTo('measure'),
              }}
            />
            <SummaryCard
              as="li"
              icon={Hourglass}
              title={t('create.summary.horizon')}
              value={
                checkpoint
                  ? checkpoint.objective
                  : chosenGoal
                    ? chosenGoal.title
                    : t('create.horizon.days', { count: draft.horizon })
              }
              action={{
                label: t('create.summary.edit'),
                ariaLabel: t('create.summary.editLabel', { part: t('create.summary.horizon') }),
                onClick: () => goTo('horizon'),
              }}
            />
          </>
        ),
      }
    : null;

  const labelsLimitReason =
    limits && (labels.data?.length ?? 0) >= limits.labels_max
      ? t('create.label.limitReason', { limit: limits.labels_max })
      : undefined;
  const otherReason =
    limits && ownSubcategories >= limits.subcategories_max
      ? t('create.other.limitReason', { limit: limits.subcategories_max })
      : undefined;

  const labelProps = draft
    ? {
        options: labels.data ?? [],
        value: draft.label,
        onChange: (label: string | null) => update({ label }),
        onCreate: addLabel,
        creating: createLabel.isPending,
        error: labelError,
        existing: existingLabel,
        onReset: () => {
          setLabelError(undefined);
          setExistingLabel(undefined);
        },
        limitReason: labelsLimitReason,
      }
    : null;
  const labelName = (item: { name_es: string | null; name_en: string | null }) =>
    nameIn(item, locale);

  return (
    <>
      {frame({
        title: byEvent
          ? t('create.steps.frequency.calendarTitle')
          : t(`create.steps.${asked}.title`),
        namesItself:
          withHorizon ||
          (page?.parts.includes('series') ?? false) ||
          // The name, its description and the label fill the card.
          (wide && asked === 'name'),
        subtitle:
          draft && asked === 'measure'
            ? measureRule(draft, t, locale)
            : byEvent
              ? t('create.steps.frequency.calendarSubtitle')
              : t(`create.steps.${asked}.subtitle`),
        page: pageIndex + 1,
        pages: pages.length,
        onBack: pageIndex > 0 ? () => goToPage(pageIndex - 1) : undefined,
        hint:
          draft && asked === 'measure' && page?.parts.includes('amounts')
            ? measureRule(draft, t, locale)
            : draft && asked === 'horizon' && !checkpoint && !chosenGoal
              ? t('create.horizon.together')
              : undefined,
        tabs: {
          open,
          items: DIALOG_TABS.map((value, index) => ({
            value,
            done: index < DIALOG_TABS.indexOf(open) && !incomplete(value),
            locked: DIALOG_TABS.slice(0, index).some(incomplete),
          })),
          part: pageIndex - pages.findIndex(({ tab }) => tab === open) + 1,
          parts: pages.filter(({ tab }) => tab === open).length,
          onOpen: (value) => goToPage(pages.findIndex(({ tab }) => tab === value)),
        },
        banner,
        action: draft || !last ? action : null,
        busy: create.isPending,
        onSubmit: next,
        children: (
          <>
            {asked === 'place' ? (
              <PlaceStep
                wide={wide}
                areas={areas}
                loading={tree.isPending}
                subcategoryId={draft?.subcategory.id}
                onPick={(id) => pick(id)}
                refusal={refusal}
                other={{
                  creating: createSubcategory.isPending,
                  error: otherError,
                  onCreate: createOther,
                  onReset: () => setOtherError(undefined),
                }}
                otherReason={otherReason}
                polarityReasons={polarityReasons}
              />
            ) : null}
            {draft && asked === 'name' ? (
              <NameStep
                draft={draft}
                update={update}
                show={shows}
                titleError={titleError}
                onTitleChange={() => setTitleError(undefined)}
                only={only}
                labelField={
                  labelProps ? <LabelField labels={labelProps} label={labelName} /> : undefined
                }
              />
            ) : null}
            {draft && asked === 'link' ? (
              <LinkStep
                wide={wide}
                only={only}
                draft={draft}
                update={(patch) => {
                  setLinkError(undefined);
                  update(patch);
                }}
                show={shows}
                calendarReason={calendarReason}
                goals={openGoals}
                checkpoint={checkpoint}
                series={activeSeries}
                holders={holders}
                colors={colors}
                timeZone={user?.timezone ?? 'UTC'}
                seriesLoading={connected && series.isPending}
                linkError={linkError}
              />
            ) : null}
            {draft && asked === 'frequency' ? (
              <FrequencyStep
                draft={draft}
                update={update}
                show={shows}
                weekStart={((user?.week_start_day ?? 0) + 1) as IsoWeekday}
                today={today}
                series={chosenSeries}
                only={only}
              />
            ) : null}
            {draft && asked === 'measure' ? (
              <MeasureStep draft={draft} update={update} show={shows} only={only} />
            ) : null}
            {withHorizon ? (
              <Text as="h3" variant="label">
                {t('create.steps.horizon.title')}
              </Text>
            ) : null}
            {draft && (withHorizon || asked === 'horizon') ? (
              <HorizonStep
                draft={draft}
                update={update}
                show={shows}
                goal={checkpoint ?? chosenGoal}
                checkpoint={Boolean(checkpoint)}
              />
            ) : null}
            {draft && summary && asked === 'reminders' ? (
              <StepParts
                only={only}
                parts={[
                  {
                    part: 'reminders',
                    content: <RemindersField draft={draft} update={update} split />,
                  },
                  {
                    part: 'times',
                    content: draft.reminders.length > 0 && (
                      <ReminderTimes draft={draft} update={update} bare />
                    ),
                  },
                  {
                    part: 'habit',
                    content: (
                      <StepDialogFields as="ul">
                        {summary.habit}
                        {only?.includes('plan') ? summary.plan : null}
                      </StepDialogFields>
                    ),
                  },
                  {
                    part: 'plan',
                    content: !only?.includes('habit') && (
                      <Stack as="ul" gap={2}>
                        {summary.plan}
                      </Stack>
                    ),
                  },
                ]}
              />
            ) : null}
          </>
        ),
      })}
      <ConfirmDialog
        open={Boolean(stored)}
        icon={FileClock}
        title={t('create.draft.title')}
        cancelLabel={t('create.draft.discard')}
        closeLabel={t('create.draft.close')}
        confirmIcon={ChevronRight}
        confirmLabel={t('create.draft.resume')}
        onCancel={() => {
          void clearDraft(draftKey);
          setStored(null);
        }}
        onConfirm={() => {
          if (stored) {
            setDraft(stored.draft);
            setStep(Math.min(stored.step, STEPS.length - 1));
          }
          setStored(null);
        }}
      >
        {t('create.draft.description', {
          title: stored?.draft.title.trim() || t('create.draft.untitled'),
        })}
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmingDays}
        icon={CalendarCheck}
        title={t('create.frequency.monthDayConfirm.title')}
        cancelLabel={t('create.frequency.monthDayConfirm.cancel')}
        closeLabel={t('create.draft.close')}
        confirmIcon={Check}
        confirmLabel={t('create.frequency.monthDayConfirm.confirm')}
        loading={create.isPending}
        loadingReason={t('create.saving')}
        onCancel={() => {
          setConfirmingDays(false);
          goTo('frequency');
        }}
        onConfirm={() => save(true)}
      >
        {t('create.frequency.monthDayConfirm.body')}
      </ConfirmDialog>
      <ConfirmDialog
        open={askingConsent}
        icon={ShieldCheck}
        title={t('create.consentAsk')}
        cancelLabel={t('create.consentCancel')}
        closeLabel={t('create.draft.close')}
        confirmIcon={Check}
        confirmLabel={t(grantConsent.isError ? 'create.retry' : 'create.consentConfirm')}
        loading={grantConsent.isPending}
        loadingReason={t('create.consentSaving')}
        onCancel={closeConsent}
        onConfirm={giveConsent}
      >
        {grantConsent.isError ? (
          <Text as="span" role="alert" variant="bodySm" tone="danger">
            {t('create.consentFailed')}
          </Text>
        ) : (
          <Trans t={t} i18nKey="auth:register.sensitive" components={{ link: <PolicyLink /> }} />
        )}
      </ConfirmDialog>
    </>
  );
}
