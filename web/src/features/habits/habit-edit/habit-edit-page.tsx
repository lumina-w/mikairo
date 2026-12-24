import {
  Banner,
  Button,
  ConfirmDialog,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
  SkeletonRegion,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { CalendarCheck, Check, RefreshCw, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { useLifeTree } from '@/features/categories/use-life-tree';
import { amountText } from '@/features/habits/habit-detail/habit-amount';
import {
  type DraftProblem,
  draftFromHabit,
  draftProblems,
  type HabitDraft,
  needsMonthDayConfirmation,
  toHabitUpdate,
} from '@/features/habits/habit-form/habit-draft';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import {
  FrequencyStep,
  HorizonStep,
  LabelField,
  MeasureStep,
  NameStep,
  RemindersField,
} from '@/features/habits/habit-form/habit-form-steps';
import {
  useCreateLabel,
  useGoals,
  useLabels,
} from '@/features/habits/habit-form/use-habit-form-data';
import { branchesOf } from '@/features/habits/habit-list/habit-groups';
import { type Habit, useHabit, useUpdateHabit } from '@/features/habits/use-habits';
import { useReminders, useSaveReminders } from '@/features/habits/use-reminders';
import type { IsoWeekday } from '@/features/onboarding/first-habit';
import { describeError } from '@/shared/api/describe-error';
import { useEnums } from '@/shared/api/enums';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';
import { todayIn } from '@/shared/lib/dates';
import { useQueryClient } from '@tanstack/react-query';

function nameIn(item: { name_es: string | null; name_en: string | null }, locale: string): string {
  const english = locale.startsWith('en');
  return (english ? item.name_en : item.name_es) ?? item.name_es ?? item.name_en ?? '';
}

/** A titled part of the edit form. */
function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap={4}>
      <Text as="h2" variant="heading2">
        {title}
      </Text>
      {children}
    </Stack>
  );
}

/**
 * `/habits/:id/edit` (flow 07, step 2): the flow 06 fields that can change, with the fixed ones
 * read-only (R26). Rule fields apply from the next period (R6); a newer server copy keeps the
 * person's changes on screen for review (`stale_update`).
 */
export function HabitEditPage() {
  const { t, i18n } = useTranslation(['habitForm', 'habitDetail', 'categories']);
  const locale = i18n.language;
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const habit = useHabit(id);
  const reminders = useReminders(id);
  const tree = useLifeTree();
  const labels = useLabels();
  const goals = useGoals();
  const me = useMe();
  const enums = useEnums();
  const online = useOnline();
  const update = useUpdateHabit();
  const createLabel = useCreateLabel();
  const saveReminders = useSaveReminders();

  const [draft, setDraft] = useState<HabitDraft>();
  const [base, setBase] = useState<Habit>();
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [titleError, setTitleError] = useState<string>();
  const [measureErrors, setMeasureErrors] = useState<{ minimum?: string; target?: string }>({});
  const [labelError, setLabelError] = useState<string>();
  const [existingLabel, setExistingLabel] = useState<string>();
  const [confirmingDays, setConfirmingDays] = useState(false);

  const branch = useMemo(
    () => (habit.data ? branchesOf(tree.data ?? []).get(habit.data.subcategory) : undefined),
    [habit.data, tree.data],
  );

  useEffect(() => {
    if (draft || !habit.data || !branch || !reminders.data) return;
    setBase(habit.data);
    setDraft(
      draftFromHabit(
        habit.data,
        branch.subcategory,
        reminders.data.map((reminder) => reminder.local_time.slice(0, 5)),
      ),
    );
  }, [draft, habit.data, branch, reminders.data]);

  const user = me.data;
  const today = user ? todayIn(user.timezone) : '';
  const limits = enums.data?.limits;
  const problems: DraftProblem[] = draft && today ? draftProblems(draft, today) : [];
  const show = (problem: DraftProblem) => tried && problems.includes(problem);
  const change = (patch: Partial<HabitDraft>) => {
    setMeasureErrors({});
    setDraft((value) => (value ? { ...value, ...patch } : value));
  };
  const back = () => void navigate(`/habits/${id}`);

  if (habit.isError)
    return (
      <PageTemplate title={t('habitDetail:edit')}>
        <Banner
          tone="error"
          title={t('habitDetail:page.failedTitle')}
          dismissLabel={t('habitDetail:page.dismiss')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void habit.refetch()}
            >
              {t('habitDetail:page.retry')}
            </Button>
          }
        >
          {describeError(habit.error)}
        </Banner>
      </PageTemplate>
    );

  if (!draft || !base || !branch)
    return (
      <PageTemplate title={t('habitDetail:edit')}>
        <SkeletonRegion label={t('habitDetail:page.loading')}>
          <HabitCardSkeleton />
        </SkeletonRegion>
      </PageTemplate>
    );

  const quit = base.kind === 'negative';
  const goal = goals.data?.find((item) => item.id === base.goal);
  const blockedReason = !online ? t('edit.offlineReason') : undefined;

  const save = async (confirmed = false) => {
    setTried(true);
    if (problems.length > 0) return;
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
      const saved = await update.mutateAsync({ id, body: toHabitUpdate(draft, base, confirmed) });
      await saveReminders(id, reminders.data ?? [], [...draft.reminders]);
      setConfirmingDays(false);
      toast(t('edit.saved'), { tone: 'success' });
      void navigate(`/habits/${saved.id}`, { replace: true });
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
      } else if (field('title')) {
        setTitleError(
          field('title') === 'title_has_digits'
            ? t('create.errors.titleDigits')
            : error.fieldErrors.title?.[0]?.message,
        );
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

  return (
    <PageTemplate title={t('habitDetail:edit')} description={base.title}>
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
          <Banner
            tone="warning"
            title={t('create.offlineTitle')}
            dismissLabel={t('create.dismiss')}
            action={null}
          >
            {t('edit.offline')}
          </Banner>
        ) : null}
        {stale ? (
          <Banner
            tone="warning"
            title={t('edit.staleTitle')}
            dismissLabel={t('create.dismiss')}
            onDismiss={() => setStale(false)}
            action={null}
          >
            {t('edit.stale')}
          </Banner>
        ) : null}
        {saveError ? (
          <Banner
            tone="error"
            title={t('create.failedTitle')}
            dismissLabel={t('create.dismiss')}
            onDismiss={() => setSaveError(undefined)}
            action={null}
          >
            {saveError}
          </Banner>
        ) : null}

        <ListSection title={t('edit.fixed')} headingLevel="h2" footer={t('edit.fixedReason')}>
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
          <ListRow
            as="li"
            title={t('create.measure.repeatable')}
            value={base.repeatable ? t('edit.yes') : t('edit.no')}
          />
        </ListSection>

        <Part title={t('edit.parts.name')}>
          <NameStep
            draft={draft}
            update={change}
            show={show}
            titleError={titleError}
            onTitleChange={() => setTitleError(undefined)}
          />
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
        </Part>

        <Banner
          tone="info"
          title={t('edit.rulesTitle')}
          dismissLabel={t('create.dismiss')}
          action={null}
        >
          {quit ? t('edit.rulesQuit') : t('edit.rules')}
        </Banner>

        <Part title={t('edit.parts.frequency')}>
          <FrequencyStep
            draft={draft}
            update={change}
            show={show}
            weekStart={((user?.week_start_day ?? 0) + 1) as IsoWeekday}
            today={today}
          />
        </Part>

        <Part title={t('edit.parts.measure')}>
          <MeasureStep draft={draft} update={change} show={show} fixed errors={measureErrors} />
        </Part>

        <Part title={t('edit.parts.horizon')}>
          <HorizonStep draft={draft} update={change} show={show} goal={goal} fixed />
        </Part>

        <Part title={t('edit.parts.reminders')}>
          <RemindersField draft={draft} update={change} />
        </Part>

        <Stack direction="horizontal" gap={3} wrap>
          <Button
            type="submit"
            icon={Check}
            {...(saving ? busy(true, t('create.saving')) : blockedBy(blockedReason))}
          >
            {t('edit.save')}
          </Button>
          <Button type="button" variant="secondary" icon={X} onClick={back}>
            {t('edit.cancel')}
          </Button>
        </Stack>
      </Stack>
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
    </PageTemplate>
  );
}
