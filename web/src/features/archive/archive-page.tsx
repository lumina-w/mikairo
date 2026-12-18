import { StreakPill } from '@/shared/ui/atoms/streak-pill';
import { Stack } from '@/shared/ui/atoms/stack';
import { ContentSection } from '@/shared/ui/molecules/content-section';
import { Archive, Sprout } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useCategories } from '@/features/categories/use-categories';
import {
  useArchiveHabit,
  useHabits,
  useUpdateHabit,
  type Habit,
} from '@/features/habits/use-habits';
import { usePendingHabits } from '@/features/today/use-today';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, todayIn, type WeekStartDay } from '@/shared/lib/dates';
import { unitSymbolKey } from '@/shared/lib/format';
import { checkinLabel, quickAddsOf } from '@/shared/lib/habit-presentation';
import {
  r3DayStatus,
  r3LocalProgress,
  r4DayStatus,
  r9NextMilestone,
  stepFor,
  type LocalProgress,
} from '@/shared/lib/rules';
import { Button } from '@/shared/ui/atoms/button';
import type { HabitStatus } from '@/shared/ui/atoms/status-pill';
import { Switch } from '@/shared/ui/atoms/switch';
import { ArchiveEmptyArt } from '@/shared/ui/molecules/app-illustrations';
import { Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { HabitCard, type HabitCardData } from '@/shared/ui/organisms/habit-card';
import { toast } from '@/shared/ui/organisms/toast-store';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import {
  logsFromArchive,
  useArchiveLogActions,
  useArchivedLogs,
} from '@/features/archive/use-archive-logging';

/**
 * Card variant of an archived habit. Sessions list active habits only, so a
 * calendar-linked habit gets the control of its unit instead of "Start session".
 */
function cardKind(habit: Habit): HabitCardData['kind'] {
  if (habit.kind === 'negative') return 'negative';
  if (habit.unit === 'check') return habit.checkins_per_day > 1 ? 'multi' : 'check';
  return 'quantity';
}

/** Same status rules as the Today card (R3, R4), from the local progress. */
function statusOf(habit: Habit, progress: LocalProgress): HabitStatus {
  if (habit.kind === 'negative') return r4DayStatus(progress.negativeStatus);
  if (progress.metTarget) return 'goal-met';
  if (progress.metMinimum) return 'min-met';
  return r3DayStatus(progress.dayValue, habit.minimum, habit.target);
}

/**
 * Archive (12a): consolidated habits (R8) and the ones archived by hand,
 * each with its streak, the "Keep logging" switch (`keep_logging`) and
 * "Reactivate in Today" (unarchive). Both are online only. An archived habit
 * never appears in Today; with the switch on it keeps accepting logs and
 * sessions and keeps its streak, with it off its evaluation is paused (R8).
 * With the switch on, the habit is logged here with the Today card controls
 * (owner decision of 10-11-2026): offline, through the outbox, with the
 * progress of the open period computed by the rule mirror.
 */
export function ArchivePage() {
  const { t, i18n } = useTranslation(['archive', 'common', 'today']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const habits = useHabits({ status: 'archived' });
  const categories = useCategories();
  const unarchive = useArchiveHabit();
  const update = useUpdateHabit();
  const locale = i18n.language;
  const zone = me.data?.timezone ?? 'UTC';
  const weekStartDay = (me.data?.week_start_day ?? 0) as WeekStartDay;
  const date = todayIn(zone);
  const loggable = useMemo(
    () => (habits.data ?? []).filter(logsFromArchive).map((habit) => habit.id),
    [habits.data],
  );
  const logs = useArchivedLogs(loggable, date);
  const actions = useArchiveLogActions(date, logs);
  const pending = usePendingHabits();
  const [relapse, setRelapse] = useState<Habit | null>(null);
  const [justReached, setJustReached] = useState<string | null>(null);

  if (habits.isError) throw habits.error;
  if (!habits.data) return <PageSkeleton />;

  const categoryName = (habit: Habit) =>
    categories.data?.find((category) => category.id === habit.category)?.name ?? '';
  /** "Category · consolidated on 9 Nov 2026"; without the category on the logging card, which shows its tag. */
  const subtitle = (habit: Habit, category = categoryName(habit)) => {
    const archivedOn = habit.archived_at
      ? formatInstant(habit.archived_at, zone, locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '';
    const key = habit.archived_reason === 'auto_consolidated' ? 'consolidatedOn' : 'archivedOn';
    return t(key, { category, date: archivedOn }).replace(/^ · /, '');
  };
  const reactivate = (habit: Habit) =>
    unarchive.mutate(
      { id: habit.id, archive: false },
      {
        onSuccess: () => toast.success(t('reactivated', { habit: habit.title })),
        onError: () => toast.error(t('common:networkError')),
      },
    );

  const setKeepLogging = (habit: Habit, keep_logging: boolean) =>
    update.mutate(
      { id: habit.id, body: { keep_logging, updated_at: habit.updated_at } },
      {
        onSuccess: () =>
          toast.success(
            t(keep_logging ? 'keepLoggingOn' : 'keepLoggingOff', { habit: habit.title }),
          ),
        onError: () => toast.error(t('common:networkError')),
      },
    );

  const progressOf = (habit: Habit) =>
    r3LocalProgress(
      habit,
      logs.filter((log) => log.habit === habit.id),
      date,
      weekStartDay,
    );
  const streakOf = (habit: Habit, progress: LocalProgress) =>
    progress.negativeStatus === 'relapse' ? 0 : habit.current_streak;

  function toCard(habit: Habit, progress: LocalProgress): HabitCardData {
    const kind = cardKind(habit);
    const category = categories.data?.find((c) => c.id === habit.category);
    const key = unitSymbolKey[habit.unit];
    const minimum = habit.minimum ?? (kind === 'negative' ? 1 : 0);
    const streak = streakOf(habit, progress);
    return {
      id: habit.id,
      title: habit.title,
      kind,
      category: category ? { name: category.name, color: category.color } : null,
      description: subtitle(habit, ''),
      unitLabel: key ? t(`common:units.${key}`) : undefined,
      min: minimum,
      goal: habit.target ?? minimum,
      value:
        kind === 'check' || kind === 'multi' ? progress.checkinsDone.length : progress.dayValue,
      streak,
      segments:
        kind === 'multi'
          ? Array.from({ length: habit.checkins_per_day }, (_, i) => ({
              label: checkinLabel(habit.checkin_labels, i),
              done: progress.checkinsDone.includes(i + 1),
            }))
          : undefined,
      quickAdds: kind === 'quantity' ? quickAddsOf(habit.kind, habit.quick_adds) : undefined,
      period:
        habit.frequency !== 'daily' && habit.times_per_period != null
          ? {
              type: habit.frequency === 'monthly' ? 'month' : 'week',
              target: habit.times_per_period,
              done: progress.qualifyingDays ?? 0,
            }
          : undefined,
      nextMilestone: kind === 'negative' ? r9NextMilestone(streak) : null,
      negativeWhat: habit.title,
    };
  }

  async function onLog(habit: Habit, progress: LocalProgress, delta: number) {
    const before = statusOf(habit, progress);
    const kind = cardKind(habit);
    if (kind === 'check') await actions.toggleCheckin(habit, 1);
    else await actions.logQuantity(habit, delta);
    const minimum = habit.minimum ?? 0;
    const next = kind === 'check' ? (delta > 0 ? 1 : 0) : progress.dayValue + delta;
    if (before !== 'min-met' && before !== 'goal-met' && minimum > 0 && next >= minimum) {
      setJustReached(habit.id);
      toast.success(t('common:toast.minMet', { habit: habit.title }));
    }
  }

  function logging(habit: Habit) {
    const progress = progressOf(habit);
    return (
      <HabitCard
        habit={toCard(habit, progress)}
        status={statusOf(habit, progress)}
        pendingSync={pending.has(habit.id)}
        justReached={justReached === habit.id}
        detailsHref={`/habits/${habit.id}`}
        step={stepFor(habit.unit)}
        headingLevel={habit.archived_reason === 'auto_consolidated' ? 2 : 3}
        onLog={(delta) => void onLog(habit, progress, delta)}
        onToggleSegment={(index) => void actions.toggleCheckin(habit, index + 1)}
        onCleanDay={() => void actions.setNegative(habit, 'clean')}
        onRelapse={() => setRelapse(habit)}
      />
    );
  }

  const consolidated = habits.data.filter((h) => h.archived_reason === 'auto_consolidated');
  const manual = habits.data.filter((h) => h.archived_reason !== 'auto_consolidated');
  // With the switch on, the Today card takes the place of the title row; the
  // rows keep their positions (null slots) so the switch keeps its focus.
  const card = (habit: Habit) => (
    <Stack key={habit.id} gap="2">
      {logsFromArchive(habit) ? logging(habit) : null}
      <ListSection>
        {logsFromArchive(habit) ? null : (
          <ListRow
            icon={
              habit.archived_reason === 'auto_consolidated' ? (
                <Sprout size={18} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Archive size={18} strokeWidth={1.75} aria-hidden="true" />
              )
            }
            iconTone={habit.archived_reason === 'auto_consolidated' ? 'success' : 'neutral'}
            title={habit.title}
            subtitle={subtitle(habit)}
            to={`/habits/${habit.id}`}
            trailing={
              habit.current_streak > 0 ? (
                <StreakPill>{t('streakDays', { count: habit.current_streak })}</StreakPill>
              ) : undefined
            }
          />
        )}
        <ListRow
          title={t('keepLogging')}
          subtitle={t('keepLoggingHelp')}
          trailing={
            <Switch
              aria-label={`${t('keepLogging')}: ${habit.title}`}
              checked={habit.keep_logging}
              disabled={!online || (update.isPending && update.variables.id === habit.id)}
              onCheckedChange={(checked) => setKeepLogging(habit, checked)}
            />
          }
        />
        <ListRow
          title={t('reactivate')}
          trailing={
            <Button
              size={40}
              variant="secondary"
              disabled={!online}
              loading={unarchive.isPending && unarchive.variables.id === habit.id}
              aria-label={`${t('reactivateBtn')}: ${habit.title}`}
              onClick={() => reactivate(habit)}
            >
              {t('reactivateBtn')}
            </Button>
          }
        />
      </ListSection>
    </Stack>
  );

  return (
    <Page title={t('title')} description={t('subtitle')}>
      {!online ? <Banner variant="offline">{t('offlineBanner')}</Banner> : null}
      {habits.data.length === 0 ? (
        <EmptyState
          illustration={<ArchiveEmptyArt />}
          title={t('empty.title')}
          body={t('empty.body')}
          action={<Button onClick={() => void navigate('/today')}>{t('empty.cta')}</Button>}
        />
      ) : (
        <Stack gap="4" width="medium">
          {consolidated.map(card)}
          {manual.length ? (
            <ContentSection id="archive-manual" variant="caption" title={t('manualTitle')}>
              {manual.map(card)}
            </ContentSection>
          ) : null}
        </Stack>
      )}
      <ConfirmDialog
        open={Boolean(relapse)}
        destructive
        title={t('today:relapseDialog.title')}
        body={t('today:relapseDialog.body', { count: relapse?.current_streak ?? 0 })}
        confirmLabel={t('today:relapseDialog.confirm')}
        onCancel={() => setRelapse(null)}
        onConfirm={() => {
          if (relapse) void actions.setNegative(relapse, 'relapse');
          setRelapse(null);
        }}
      />
    </Page>
  );
}
