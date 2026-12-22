import {
  Banner,
  Button,
  ConfirmDialog,
  Stack,
  SteppedFormTemplate,
  SummaryCard,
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
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { clearDraft, loadDraft, saveDraft } from '@/features/habits/habit-form/draft-store';
import {
  daysNeeded,
  type DraftProblem,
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
  LinkStep,
  MeasureStep,
  NameStep,
  PlaceStep,
  RemindersField,
} from '@/features/habits/habit-form/habit-form-steps';
import { blockedBy, withSuggestion } from '@/features/habits/habit-form/form-helpers';
import {
  isOpenGoalOf,
  useCreateLabel,
  useCreateSubcategory,
  useGoals,
  useLabels,
} from '@/features/habits/habit-form/use-habit-form-data';
import { useCreateHabit } from '@/features/habits/use-habits';
import { useCalendarIntegration, useCalendarSeries } from '@/features/integrations/use-calendar';
import { type IsoWeekday, subcategoryRefusal } from '@/features/onboarding/first-habit';
import { describeError } from '@/shared/api/describe-error';
import { useEnums } from '@/shared/api/enums';
import { isApiError } from '@/shared/api/problem';
import type { components } from '@/shared/api/schema.gen';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';

type Subcategory = components['schemas']['Subcategory'];

const STEPS = ['place', 'name', 'link', 'frequency', 'measure', 'horizon', 'reminders'] as const;
type Step = (typeof STEPS)[number];

/** The problems each step stops on before Next. */
const STEP_PROBLEMS: Record<Step, readonly DraftProblem[]> = {
  place: [],
  name: ['title', 'titleDigits', 'description'],
  link: ['series', 'goal'],
  frequency: ['days', 'nthDay', 'monthDays', 'endDate', 'endCount'],
  measure: ['minimum', 'target'],
  horizon: [],
  reminders: [],
};

/** A tree name in the reader's language, the other one when it is missing (own subcategories). */
function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/** Whether a habit starting today is due today: a weekday habit on one of its days (flow 06). */
function dueToday(draft: HabitDraft, today: string): boolean {
  if (draft.start !== 'today' || daysNeeded(draft) !== 'many' || draft.frequency === 'monthly')
    return false;
  const weekday = (((new Date(`${today}T12:00:00`).getDay() + 6) % 7) + 1) as IsoWeekday;
  return draft.days.includes(weekday);
}

/**
 * `/habits/new` (flow 06): a full-screen stepped form in the order of the journey. The draft stays
 * on this device while the form is open and is offered on the next visit (decision 5).
 */
export function HabitFormPage() {
  const { t, i18n } = useTranslation('habitForm');
  const locale = i18n.language;
  const navigate = useNavigate();
  const me = useMe();
  const enums = useEnums();
  const tree = useLifeTree();
  const labels = useLabels();
  const goals = useGoals();
  const calendar = useCalendarIntegration();
  const connected = calendar.data?.connected ?? false;
  const series = useCalendarSeries(connected);
  const create = useCreateHabit();
  const createLabel = useCreateLabel();
  const createSubcategory = useCreateSubcategory();
  const online = useOnline();

  const [draft, setDraft] = useState<HabitDraft>();
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<Step>>(new Set());
  const [stored, setStored] = useState<{ draft: HabitDraft; step: number } | null>();
  const [titleError, setTitleError] = useState<string>();
  const [refusal, setRefusal] = useState<string>();
  const [linkError, setLinkError] = useState<string>();
  const [saveError, setSaveError] = useState<string>();
  const [otherError, setOtherError] = useState<string>();
  const [labelError, setLabelError] = useState<string>();
  const [existingLabel, setExistingLabel] = useState<string>();
  const [confirmingDays, setConfirmingDays] = useState(false);

  const user = me.data;
  const today = user ? todayIn(user.timezone) : '';
  const limits = enums.data?.limits;
  const current: Step = STEPS[step] ?? 'place';

  useEffect(() => {
    let live = true;
    void loadDraft().then((value) => live && setStored(value ?? null));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (draft && stored === null) void saveDraft({ draft, step });
  }, [draft, step, stored]);

  const subcategories = useMemo(() => {
    const byId = new Map<string, Subcategory & { area: string }>();
    for (const area of tree.data ?? [])
      for (const category of area.categories)
        for (const item of category.subcategories) byId.set(item.id, { ...item, area: area.key });
    return byId;
  }, [tree.data]);

  const areas = useMemo<TreePickerArea[]>(
    () =>
      (tree.data ?? []).map((area) => ({
        key: area.key,
        name: nameIn(area, locale),
        description: locale.startsWith('en') ? area.description_en : area.description_es,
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
    [tree.data, locale],
  );

  const area = draft ? subcategories.get(draft.subcategory.id)?.area : undefined;
  const openGoals = useMemo(
    () => (goals.data ?? []).filter((goal) => area && isOpenGoalOf(goal, area, today)),
    [goals.data, area, today],
  );
  const freeSeries = (series.data ?? []).filter((item) => item.is_active && !item.held_by);
  const chosenGoal = openGoals.find((goal) => goal.id === draft?.goal);
  const ownSubcategories = [...subcategories.values()].filter((item) => item.is_custom).length;

  const problems = draft && today ? draftProblems(draft, today) : [];
  const shows = (problem: DraftProblem) => tried.has(current) && problems.includes(problem);
  const update = (patch: Partial<HabitDraft>) =>
    setDraft((value) => (value ? { ...value, ...patch } : value));

  const pick = (id: string, from: Subcategory | undefined = subcategories.get(id)) => {
    if (!from) return;
    setRefusal(undefined);
    const base = draft && draft.subcategory.id !== id ? { ...draft, subcategory: from } : draft;
    const next = base ?? newDraft(from, 'cop');
    setDraft({ ...next, subcategory: from, ...withSuggestion(next, from, from.default_unit) });
  };

  const calendarReason = !connected
    ? t('create.link.noConnection')
    : draft && !draft.subcategory.allowed_units.includes('minutes')
      ? t('create.link.noTime')
      : openGoals.length === 0
        ? t('create.link.noGoal')
        : undefined;

  const consentWithdrawn = user ? !user.sensitive_data_consent : false;
  const blockedReason = !online
    ? t('create.offlineReason')
    : consentWithdrawn
      ? t('create.consentReason')
      : undefined;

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
        void clearDraft();
        toast(t('create.created', { title: habit.title }), { tone: 'success' });
        void navigate(dueToday(draft, today) ? `/today?habit=${habit.id}` : `/habits/${habit.id}`, {
          replace: true,
        });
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
          setStep(STEPS.indexOf('place'));
        } else if (error.code === 'habit_title_taken') {
          setTitleError(t('create.errors.titleTaken'));
          setStep(STEPS.indexOf('name'));
        } else if (field('title')) {
          setTitleError(
            field('title')?.code === 'title_has_digits'
              ? t('create.errors.titleDigits')
              : field('title')?.message,
          );
          setStep(STEPS.indexOf('name'));
        } else if (error.code === 'month_day_confirmation_required') {
          setConfirmingDays(true);
        } else if (
          [
            'calendar_connection_required',
            'calendar_series_invalid',
            'calendar_series_taken',
            'goal_branch_mismatch',
            'goal_not_open',
          ].includes(error.code) ||
          field('goal') ||
          field('calendar_series')
        ) {
          setLinkError(describeError(error));
          setStep(STEPS.indexOf('link'));
          void series.refetch();
          void goals.refetch();
        } else if (error.code === 'habit_limit_reached') {
          setSaveError(t('create.habitLimit', { limit: error.limit ?? limits?.habits_max ?? 100 }));
        } else setSaveError(describeError(error));
      },
    });
  };

  const next = () => {
    if (!draft) return;
    setTried((value) => new Set(value).add(current));
    if (STEP_PROBLEMS[current].some((problem) => problems.includes(problem))) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else save();
  };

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

  const close = () => void navigate(-1);
  const last = step === STEPS.length - 1;
  const unitName = draft ? t(`onboarding:firstHabit.units.${unitOf(draft)}.name`) : '';

  const banner = !online ? (
    <Banner
      tone="warning"
      title={t('create.offlineTitle')}
      dismissLabel={t('create.dismiss')}
      action={null}
    >
      {t('create.offline')}
    </Banner>
  ) : consentWithdrawn ? (
    <Banner
      tone="warning"
      title={t('create.consentTitle')}
      dismissLabel={t('create.dismiss')}
      action={
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={ShieldCheck}
          onClick={() => void navigate('/settings/privacy')}
        >
          {t('create.consentAction')}
        </Button>
      }
    >
      {t('create.consent')}
    </Banner>
  ) : saveError ? (
    <Banner
      tone="error"
      title={t('create.failedTitle')}
      dismissLabel={t('create.dismiss')}
      action={
        <Button type="button" variant="secondary" size="sm" icon={RefreshCw} onClick={() => save()}>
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
    <Button type="submit" icon={ChevronRight}>
      {t('create.next')}
    </Button>
  );

  const goTo = (target: Step) => setStep(STEPS.indexOf(target));
  const summary = draft ? (
    <Stack as="ul" gap={3}>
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
      <SummaryCard
        as="li"
        icon={CalendarDays}
        title={t('create.summary.frequency')}
        value={t(`create.frequency.${draft.frequency}`)}
        action={{
          label: t('create.summary.edit'),
          ariaLabel: t('create.summary.editLabel', { part: t('create.summary.frequency') }),
          onClick: () => goTo('frequency'),
        }}
      />
      <SummaryCard
        as="li"
        icon={Gauge}
        title={t('create.summary.measure')}
        value={
          unitOf(draft) === 'yes_no'
            ? t('create.summary.yesNo')
            : `${t('create.summary.measureValue', {
                minimum: draft.minimum ?? 0,
                target: draft.sameAsMinimum ? (draft.minimum ?? 0) : (draft.target ?? 0),
              })} ${draft.serving !== null ? t('onboarding:firstHabit.serving.glasses') : unitName}`
        }
        action={{
          label: t('create.summary.edit'),
          ariaLabel: t('create.summary.editLabel', { part: t('create.summary.measure') }),
          onClick: () => goTo('measure'),
        }}
      />
      <SummaryCard
        as="li"
        icon={Hourglass}
        title={t('create.summary.horizon')}
        value={chosenGoal ? chosenGoal.title : t('create.horizon.days', { count: draft.horizon })}
        action={{
          label: t('create.summary.edit'),
          ariaLabel: t('create.summary.editLabel', { part: t('create.summary.horizon') }),
          onClick: () => goTo('horizon'),
        }}
      />
    </Stack>
  ) : null;

  const labelsLimitReason =
    limits && (labels.data?.length ?? 0) >= limits.labels_max
      ? t('create.label.limitReason', { limit: limits.labels_max })
      : undefined;
  const otherReason =
    limits && ownSubcategories >= limits.subcategories_max
      ? t('create.other.limitReason', { limit: limits.subcategories_max })
      : undefined;

  return (
    <>
      <SteppedFormTemplate
        documentTitle={t('create.pageTitle')}
        title={t(`create.steps.${current}.title`)}
        subtitle={t(`create.steps.${current}.subtitle`)}
        progress={{
          label: t('create.progress', { step: step + 1, total: STEPS.length }),
          name: t('create.pageTitle'),
          step: step + 1,
          total: STEPS.length,
        }}
        close={{ label: t('create.close'), onClose: close }}
        {...(step > 0
          ? { back: { label: t('create.back'), onBack: () => setStep(step - 1) } }
          : {})}
        busy={create.isPending}
        banner={banner}
        actions={draft || !last ? action : null}
        onSubmit={(event) => {
          event.preventDefault();
          next();
        }}
      >
        {current === 'place' ? (
          <PlaceStep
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
            label={(item) => nameIn(item, locale)}
            labels={
              draft
                ? {
                    options: labels.data ?? [],
                    value: draft.label,
                    onChange: (label) => update({ label }),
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
                : null
            }
          />
        ) : null}
        {draft && current === 'name' ? (
          <NameStep
            draft={draft}
            update={update}
            show={shows}
            titleError={titleError}
            onTitleChange={() => setTitleError(undefined)}
          />
        ) : null}
        {draft && current === 'link' ? (
          <LinkStep
            draft={draft}
            update={(patch) => {
              setLinkError(undefined);
              update(patch);
            }}
            show={shows}
            calendarReason={calendarReason}
            goals={openGoals}
            series={freeSeries}
            seriesLoading={connected && series.isPending}
            linkError={linkError}
          />
        ) : null}
        {draft && current === 'frequency' ? (
          <FrequencyStep
            draft={draft}
            update={update}
            show={shows}
            weekStart={((user?.week_start_day ?? 0) + 1) as IsoWeekday}
            today={today}
          />
        ) : null}
        {draft && current === 'measure' ? (
          <MeasureStep draft={draft} update={update} show={shows} />
        ) : null}
        {draft && current === 'horizon' ? (
          <HorizonStep draft={draft} update={update} show={shows} goal={chosenGoal} />
        ) : null}
        {draft && current === 'reminders' ? (
          <Stack gap={6}>
            <RemindersField draft={draft} update={update} />
            {summary}
          </Stack>
        ) : null}
      </SteppedFormTemplate>
      <ConfirmDialog
        open={Boolean(stored)}
        icon={FileClock}
        title={t('create.draft.title')}
        cancelLabel={t('create.draft.discard')}
        closeLabel={t('create.draft.close')}
        confirmIcon={ChevronRight}
        confirmLabel={t('create.draft.resume')}
        onCancel={() => {
          void clearDraft();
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
    </>
  );
}
