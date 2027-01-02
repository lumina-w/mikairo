import { Banner, Button, ConfirmDialog, ListRow, ListSection, Stack, toast } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck, Check } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import type { FormDialogProps } from '@/app/layout/form-dialog-host';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import { blockedBy, measureRule } from '@/features/habits/habit-form/form-helpers';
import {
  DIALOG_TABS,
  type FormStep,
  habitPages,
  holdsProblem,
  pageIndexOf,
  type PagePlace,
} from '@/features/habits/habit-form/form-pages';
import { HabitDialogFrame, WIDE_DIALOG } from '@/features/habits/habit-form/habit-dialog-frame';
import {
  type DraftProblem,
  draftFromHabit,
  draftProblems,
  type HabitDraft,
  needsMonthDayConfirmation,
  toHabitUpdate,
} from '@/features/habits/habit-form/habit-draft';
import {
  CalendarGoalField,
  FrequencyStep,
  HorizonStep,
  LabelField,
  type LinkError,
  LinkStep,
  MeasureStep,
  NameStep,
  RemindersField,
  ReminderTimes,
  StepParts,
} from '@/features/habits/habit-form/habit-form-steps';
import {
  isOpenGoalOf,
  useCreateLabel,
  useGoals,
  useHabitCheckpoint,
  useLabels,
} from '@/features/habits/habit-form/use-habit-form-data';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { type Habit, useHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useReminders, useSaveReminders } from '@/features/habits/use-reminders';
import {
  useCalendarIntegration,
  useCalendarSeries,
  useCalendarSources,
} from '@/features/integrations/use-calendar';
import type { IsoWeekday } from '@/features/onboarding/first-habit';
import { describeError } from '@/shared/api/describe-error';
import { useEnums } from '@/shared/api/enums';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/**
 * The form of `/habits/:id/edit` (flow 07, step 2), a dialog over the current screen: the flow 06
 * fields that can change, with the fixed ones read-only (R26). Every tab is open and any page can
 * save. Rule fields apply from the next period (R6); a newer server copy keeps the person's
 * changes on screen for review (`stale_update`).
 */
export function HabitEditDialog({ id = '', onClose, onDirtyChange, onSaved }: FormDialogProps) {
  const { t, i18n } = useTranslation(['habitForm', 'habitDetail', 'categories']);
  const locale = i18n.language;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const wide = useMediaQuery(WIDE_DIALOG);
  const client = useQueryClient();
  const habit = useHabit(id);
  const reminders = useReminders(id);
  const tree = useLifeTree();
  const labels = useLabels();
  const goals = useGoals();
  const calendar = useCalendarIntegration();
  const connected = calendar.data?.connected ?? false;
  const series = useCalendarSeries(connected);
  const sources = useCalendarSources(connected);
  const holders = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((item) => [item.id, item.title])),
    [],
    new Map<string, string>(),
  );
  const me = useMe();
  const enums = useEnums();
  const online = useOnline();
  const update = useUpdateHabit();
  const createLabel = useCreateLabel();
  const saveReminders = useSaveReminders();

  const [place, setPlace] = useState<PagePlace>({ step: 'name' });
  /** The form as it opened, to know whether closing it loses something. */
  const [opened, setOpened] = useState<string>();
  const [draft, setDraft] = useState<HabitDraft>();
  const [base, setBase] = useState<Habit>();
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [titleError, setTitleError] = useState<string>();
  const [measureErrors, setMeasureErrors] = useState<{ minimum?: string; target?: string }>({});
  const [linkError, setLinkError] = useState<LinkError>();
  const [labelError, setLabelError] = useState<string>();
  const [existingLabel, setExistingLabel] = useState<string>();
  const [confirmingDays, setConfirmingDays] = useState(false);

  const branch = useMemo(
    () => (habit.data ? branchesOf(tree.data ?? []).get(habit.data.subcategory) : undefined),
    [habit.data, tree.data],
  );

  useEffect(() => {
    if (draft || !habit.data || !branch || !reminders.data) return;
    const first = draftFromHabit(
      habit.data,
      branch.subcategory,
      reminders.data.map((reminder) => reminder.local_time.slice(0, 5)),
    );
    setBase(habit.data);
    setDraft(first);
    setOpened(JSON.stringify(first));
    // The way out of a broken link is another series (R14).
    if (habit.data.calendar_link_broken) setPlace({ step: 'link', part: 'series' });
  }, [draft, habit.data, branch, reminders.data]);

  const user = me.data;
  const today = user ? todayIn(user.timezone) : '';
  const checkpoint = useHabitCheckpoint(base?.checkpoint, today, online);
  const limits = enums.data?.limits;
  // A habit that lost its series can still change the rest before it gets another one (R14).
  const problems: DraftProblem[] =
    draft && today ? draftProblems(draft, today).filter((problem) => problem !== 'series') : [];
  const show = (problem: DraftProblem) => tried && problems.includes(problem);
  const change = (patch: Partial<HabitDraft>) => {
    setMeasureErrors({});
    setDraft((value) => (value ? { ...value, ...patch } : value));
  };
  const dirty = opened !== undefined && JSON.stringify(draft) !== opened;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  // The habit cannot be read: there is nothing to edit, so say why and leave.
  const error = draft ? null : (habit.error ?? reminders.error);
  const left = useRef(false);
  useEffect(() => {
    if (!error || left.current) return;
    left.current = true;
    toast(describeError(error), { tone: 'info' });
    onClose();
  }, [error, onClose]);

  if (!draft || !base || !branch) return null;

  const pages = habitPages(draft, { wide, editing: true });
  const index = pageIndexOf(pages, place);
  const page = pages[index];
  if (!page) return null;
  const goToPage = (next: number) => {
    const target = pages[next];
    if (target) setPlace({ step: target.step, part: target.parts[0] });
  };
  const tabs = DIALOG_TABS.filter((tab) => tab !== 'place');
  const quit = base.kind === 'negative';
  const savedGoal = goals.data?.find((item) => item.id === base.goal);
  // A sub-goal shares the period of its goal.
  const chosenGoal = goals.data?.find(
    ({ id, subgoals }) => id === draft.goal || subgoals.some((item) => item.id === draft.goal),
  );
  const blockedReason = !online ? t('edit.offlineReason') : undefined;

  const save = async (confirmed = false) => {
    setTried(true);
    const [problem] = problems;
    if (problem) {
      const holder = pages.findIndex((item) => holdsProblem(item, problem));
      if (!holdsProblem(page, problem) && holder >= 0) goToPage(holder);
      return;
    }
    const monthDaysChanged =
      JSON.stringify([...draft.monthDays].sort((x, y) => x - y)) !==
      JSON.stringify(base.month_days ?? []);
    if (needsMonthDayConfirmation(draft) && monthDaysChanged && !confirmed) {
      setConfirmingDays(true);
      return;
    }
    setSaveError(undefined);
    setSaving(true);
    try {
      await update.mutateAsync({ id, body: toHabitUpdate(draft, base, confirmed) });
      await saveReminders(id, reminders.data ?? [], [...draft.reminders]);
      setConfirmingDays(false);
      toast(t('edit.saved'), {
        tone: 'success',
        ...(pathname === `/habits/${id}`
          ? {}
          : {
              undoLabel: t('create.dialog.see'),
              onUndo: () => void navigate(`/habits/${id}`),
            }),
      });
      onSaved();
    } catch (error) {
      setConfirmingDays(false);
      if (!isApiError(error)) {
        setSaveError(describeError(error));
        return;
      }
      const field = (name: string) => error.fieldErrors[name]?.[0]?.code;
      if (error.code === 'stale_update') {
        const current = error.current as Habit | undefined;
        if (current) {
          client.setQueryData(queryKeys.habits.detail(id), current);
          setBase(current);
        } else {
          const fresh = await habit.refetch();
          if (fresh.data) setBase(fresh.data);
        }
        setStale(true);
      } else if (error.code === 'habit_title_taken') {
        setTitleError(t('create.errors.titleTaken'));
        setPlace({ step: 'name' });
      } else if (field('title')) {
        setTitleError(
          field('title') === 'title_has_digits'
            ? t('create.errors.titleDigits')
            : error.fieldErrors.title?.[0]?.message,
        );
        setPlace({ step: 'name' });
      } else if (
        field('minimum') === 'limit_cannot_increase' ||
        field('target') === 'limit_cannot_increase'
      ) {
        setMeasureErrors({
          ...(field('minimum') === 'limit_cannot_increase'
            ? { minimum: t('edit.limitCannotIncrease') }
            : {}),
          ...(field('target') === 'limit_cannot_increase'
            ? { target: t('edit.targetCannotIncrease') }
            : {}),
        });
        setPlace({ step: 'measure', part: 'amounts' });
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
        const part = error.code.startsWith('goal_') || field('goal') ? 'goal' : 'series';
        setLinkError({ field: part, message: describeError(error) });
        setPlace({ step: 'link', part });
        void series.refetch();
        void goals.refetch();
      } else if (field('moments') === 'requires_repeatable') {
        setSaveError(t('edit.requiresRepeatable'));
      } else if (error.code === 'month_day_confirmation_required') {
        setConfirmingDays(true);
      } else setSaveError(describeError(error));
    } finally {
      setSaving(false);
    }
  };

  const addLabel = async (name: string): Promise<boolean> => {
    setLabelError(undefined);
    setExistingLabel(undefined);
    try {
      const label = await createLabel.mutateAsync(name);
      change({ label: label.id });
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

  const unit = (value: Habit['unit']) => t(`onboarding:firstHabit.units.${value}.name`);

  const only = page.parts;
  const banner =
    !online && index === 0 ? (
      <Banner
        tone="warning"
        title={t('create.offlineTitle')}
        dismissLabel={t('create.dismiss')}
        action={null}
      >
        {t('edit.offline')}
      </Banner>
    ) : stale ? (
      <Banner
        tone="warning"
        title={t('edit.staleTitle')}
        dismissLabel={t('create.dismiss')}
        onDismiss={() => setStale(false)}
        action={null}
      >
        {t('edit.stale')}
      </Banner>
    ) : saveError ? (
      <Banner
        tone="error"
        title={t('create.failedTitle')}
        dismissLabel={t('create.dismiss')}
        onDismiss={() => setSaveError(undefined)}
        action={null}
      >
        {saveError}
      </Banner>
    ) : undefined;

  const labelField = (
    <LabelField
      label={(item) => nameIn(item, locale)}
      labels={{
        options: labels.data ?? [],
        value: draft.label,
        onChange: (label) => change({ label }),
        onCreate: addLabel,
        creating: createLabel.isPending,
        error: labelError,
        existing: existingLabel,
        onReset: () => {
          setLabelError(undefined);
          setExistingLabel(undefined);
        },
        limitReason:
          limits && (labels.data?.length ?? 0) >= limits.labels_max
            ? t('create.label.limitReason', { limit: limits.labels_max })
            : undefined,
      }}
    />
  );
  const changeLink = (patch: Partial<HabitDraft>) => {
    setLinkError(undefined);
    change(patch);
  };
  const openGoals = [
    // The goal it is in shows too once it is over, so the list never hides the choice.
    ...(savedGoal && !isOpenGoalOf(savedGoal, branch.area.key, today) ? [savedGoal] : []),
    ...(goals.data ?? []).filter((item) => isOpenGoalOf(item, branch.area.key, today)),
  ];
  const horizonStep = (
    <HorizonStep
      draft={draft}
      update={change}
      show={show}
      goal={base.checkpoint ? checkpoint : chosenGoal}
      checkpoint={Boolean(base.checkpoint)}
      linked={Boolean(base.checkpoint ?? draft.goal)}
      fixed
    />
  );
  const content: Record<Exclude<FormStep, 'place'>, () => ReactNode> = {
    name: () => (
      <NameStep
        draft={draft}
        update={change}
        show={show}
        titleError={titleError}
        onTitleChange={() => setTitleError(undefined)}
        only={only}
        goalField={
          <CalendarGoalField
            draft={draft}
            update={changeLink}
            show={show}
            goals={openGoals}
            linkError={linkError}
            errorAlone
          />
        }
        labelField={labelField}
      />
    ),
    link: () => (
      <LinkStep
        wide={wide}
        draft={draft}
        update={changeLink}
        show={show}
        only={only}
        calendarReason={undefined}
        goals={openGoals}
        // Its own series is not taken for it.
        series={(series.data ?? [])
          .filter((item) => item.is_active)
          .map((item) => ({
            ...item,
            held_by: item.held_by === id ? null : item.held_by,
            overlaps_with: item.overlaps_with === id ? null : item.overlaps_with,
          }))}
        holders={holders}
        colors={new Map((sources.data ?? []).map((source) => [source.name, source.color]))}
        timeZone={user?.timezone ?? 'UTC'}
        seriesLoading={connected && series.isPending}
        linkError={linkError}
      />
    ),
    fixed: () => (
      <ListSection title={t('edit.fixed')} headingLevel="h3">
        <ListRow
          as="li"
          divider
          title={t('create.summary.place')}
          value={nameIn(branch.subcategory, locale)}
        />
        <ListRow
          as="li"
          divider
          title={t('edit.kind')}
          value={t(`categories:habits.kind.${base.kind}`)}
        />
        <ListRow
          as="li"
          divider
          title={t('habitDetail:page.link')}
          value={
            base.link_type === 'calendar'
              ? t('habitDetail:page.calendarLink')
              : t('habitDetail:link.free')
          }
        />
        <ListRow as="li" divider title={t('create.measure.unit')} value={unit(base.unit)} />
        {base.unit === 'money' && base.currency ? (
          <ListRow
            as="li"
            divider
            title={t('create.measure.currency')}
            value={base.currency.toUpperCase()}
          />
        ) : null}
        {base.serving !== null ? (
          <ListRow
            as="li"
            divider
            title={t('onboarding:firstHabit.serving.size')}
            value={amountText(base.serving, base.unit, base.currency, t, locale)}
          />
        ) : null}
      </ListSection>
    ),
    frequency: () => (
      <FrequencyStep
        draft={draft}
        update={change}
        show={show}
        weekStart={((user?.week_start_day ?? 0) + 1) as IsoWeekday}
        today={today}
        series={(series.data ?? []).find((item) => item.is_active && item.id === draft.series)}
        only={only}
      />
    ),
    measure: () => (
      <>
        <MeasureStep
          draft={draft}
          update={change}
          show={show}
          only={only}
          fixed
          errors={measureErrors}
        />
        {only.includes('horizon') ? horizonStep : null}
      </>
    ),
    horizon: () => horizonStep,
    reminders: () => (
      <StepParts
        only={only}
        parts={[
          { part: 'reminders', content: <RemindersField draft={draft} update={change} split /> },
          { part: 'times', content: <ReminderTimes draft={draft} update={change} bare /> },
        ]}
      />
    ),
  };
  const byCalendar = draft.linkType === 'calendar';
  const rules = quit ? t('edit.rulesQuit') : t('edit.rules');
  const hint =
    page.step === 'fixed'
      ? t('edit.fixedHint')
      : page.parts.includes('frequency') && !byCalendar
        ? `${t('edit.rulesTitle')}. ${rules}`
        : page.parts.includes('amounts')
          ? `${t('edit.rulesTitle')}. ${measureRule(draft, t, locale)}`
          : undefined;
  const shown = page.step === 'place' ? 'name' : page.step;
  // On the card the name and the series say it in their own label, and the title takes their room.
  const namesItself = wide && (shown === 'name' || page.parts.includes('series'));
  const next =
    index < pages.length - 1 ? (
      <Button type="button" variant="ghost" onClick={() => goToPage(index + 1)}>
        {t('create.next')}
      </Button>
    ) : null;
  const saveButton = (
    <Button
      type="submit"
      icon={Check}
      {...(saving ? busy(true, t('create.saving')) : blockedBy(blockedReason))}
    >
      {t('edit.save')}
    </Button>
  );

  return (
    <>
      <HabitDialogFrame
        title={t('habitDetail:edit')}
        pageTitle={
          namesItself
            ? undefined
            : page.step === 'fixed'
              ? t('edit.kind')
              : byCalendar && shown === 'frequency'
                ? t('create.steps.frequency.calendarTitle')
                : t(`edit.parts.${shown}`)
        }
        hint={hint}
        tabs={{
          open: page.tab,
          items: tabs.map((value) => ({ value, done: false, locked: false })),
          part: index - pages.findIndex(({ tab }) => tab === page.tab) + 1,
          parts: pages.filter(({ tab }) => tab === page.tab).length,
          onOpen: (value) => goToPage(pages.findIndex(({ tab }) => tab === value)),
        }}
        onBack={index > 0 ? () => goToPage(index - 1) : undefined}
        onClose={onClose}
        busy={saving}
        banner={banner}
        onSubmit={() => void save()}
        actions={
          <Stack direction={wide ? 'horizontal' : 'vertical'} gap={2}>
            {wide ? null : saveButton}
            {next}
            {wide ? saveButton : null}
          </Stack>
        }
      >
        {content[shown]()}
      </HabitDialogFrame>
      <ConfirmDialog
        open={confirmingDays}
        icon={CalendarCheck}
        title={t('create.frequency.monthDayConfirm.title')}
        cancelLabel={t('create.frequency.monthDayConfirm.cancel')}
        closeLabel={t('create.draft.close')}
        confirmIcon={Check}
        confirmLabel={t('edit.monthDayConfirm')}
        loading={saving}
        loadingReason={t('create.saving')}
        onCancel={() => setConfirmingDays(false)}
        onConfirm={() => void save(true)}
      >
        {t('create.frequency.monthDayConfirm.body')}
      </ConfirmDialog>
    </>
  );
}
