import { AppLink } from '@/shared/ui/molecules/app-link';
import { ResponsiveVisibility } from '@/shared/ui/atoms/responsive-visibility';
import { ListItem } from '@/shared/ui/atoms/list-item';
import { Stack } from '@/shared/ui/atoms/stack';
import { SplitLayout } from '@/shared/ui/templates/split-layout';
import { SideColumn } from '@/shared/ui/templates/side-column';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Plus, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useCategories } from '@/features/categories/use-categories';
import { useFreezeOffers } from '@/features/gamification/use-gamification';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import {
  noticePayload,
  noticeTarget,
  useReadNotification,
} from '@/features/notifications/use-notifications';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, hourIn, weekInfo, type WeekStartDay } from '@/shared/lib/dates';
import { formatPercent, unitSymbolKey } from '@/shared/lib/format';
import { r3DayStatus, r4DayStatus, r9NextMilestone, stepFor } from '@/shared/lib/rules';
import { Button } from '@/shared/ui/atoms/button';
import { TodaySummary } from '@/shared/ui/organisms/today-summary';
import { CalendarBlockList } from '@/shared/ui/organisms/calendar-block-list';
import { HabitSection } from '@/shared/ui/organisms/habit-section';
import type { HabitStatus } from '@/shared/ui/atoms/status-pill';
import { EmptyTodayIllustration } from '@/shared/ui/atoms/svg.gen';
import { ActionBanner, Banner } from '@/shared/ui/molecules/banner';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { HabitCard, type HabitCardData } from '@/shared/ui/organisms/habit-card';
import { WeekStrip } from '@/shared/ui/organisms/week-strip';
import { toast } from '@/shared/ui/organisms/toast-store';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { checkinLabel, quickAddsOf, showsInToday } from '@/shared/lib/habit-presentation';
import {
  useHabitPresentation,
  useLogActions,
  usePendingHabits,
  useToday,
  type TodayHabit,
} from '@/features/today/use-today';

function cardKind(item: TodayHabit): HabitCardData['kind'] {
  if (item.habit.kind === 'negative') return 'negative';
  if (item.habit.link_type === 'calendar') return 'calendar';
  if (item.habit.unit === 'check') return item.today.checkins_per_day > 1 ? 'multi' : 'check';
  return 'quantity';
}

function statusOf(item: TodayHabit): HabitStatus {
  if (item.habit.kind === 'negative') return r4DayStatus(item.today.negative_status);
  if (item.period.met_target) return 'goal-met';
  if (item.period.met_minimum) return 'min-met';
  return r3DayStatus(item.today.total_value, item.period.minimum, item.period.target);
}

/** Today (artboards 1b to 1e, 3o to 3q): summary, calendar blocks, habits to build and to quit. Works offline. */
export function TodayPage() {
  const { t, i18n } = useTranslation(['today', 'common', 'report', 'shop']);
  const navigate = useNavigate();
  const online = useOnline();
  const me = useMe();
  const today = useToday();
  const categories = useCategories();
  const pending = usePendingHabits();
  const presentation = useHabitPresentation();
  const actions = useLogActions(today.data?.date);
  const [relapse, setRelapse] = useState<TodayHabit | null>(null);
  const [justReached, setJustReached] = useState<string | null>(null);
  const [mountedAt] = useState(() => Date.now());
  const freezeOffer = useFreezeOffers(mountedAt)?.[0];
  const reportNotice = useQuery({
    queryKey: queryKeys.notifications.list({ unread: true }),
    queryFn: () => unwrap(api.GET('/notifications', { params: { query: { unread: true } } })),
    select: (page) => page.results.find((notification) => notification.type === 'weekly_report'),
    enabled: online,
  });
  const readNotice = useReadNotification();
  const reportTarget = reportNotice.data ? noticeTarget(reportNotice.data) : null;
  const reportStart = reportNotice.data ? noticePayload(reportNotice.data).week_start : null;
  const reportWeek =
    typeof reportStart === 'string'
      ? weekInfo(reportStart, (me.data?.week_start_day ?? 0) as WeekStartDay).number
      : null;
  const locale = i18n.language;
  const timezone = me.data?.timezone ?? 'UTC';

  const sections = useMemo(() => {
    const items = (today.data?.habits ?? []).filter(
      (item) => item.is_due_today && showsInToday(item.habit),
    );
    const build = items
      .filter((item) => item.habit.kind === 'positive')
      .sort((a, b) => b.priority - a.priority);
    const done = build.filter((item) => item.period.met_minimum);
    return {
      pending: build.filter((item) => !item.period.met_minimum),
      done,
      quit: items.filter((item) => item.habit.kind === 'negative'),
    };
  }, [today.data]);

  if (today.isPending)
    return <PageSkeleton label={t('common:a11y.loadingPage', { page: t('common:nav.today') })} />;
  if (today.isError) throw today.error;
  const data = today.data;
  const hour = hourIn(timezone);
  const greeting = t(
    hour < 12 ? 'greeting.morning' : hour < 19 ? 'greeting.afternoon' : 'greeting.evening',
    { name: me.data?.display_name ?? '' },
  );
  const due = data.summary.due;
  const ratio = due > 0 ? data.summary.met / due : 0;

  function toCard(item: TodayHabit): HabitCardData {
    const category = categories.data?.find((c) => c.id === item.habit.category);
    const key = unitSymbolKey[item.habit.unit];
    const kind = cardKind(item);
    const minimum = item.period.minimum ?? (kind === 'negative' ? 1 : 0);
    const block = item.calendar_block;
    const extra = presentation.get(item.habit.id);
    const periodType =
      item.period.period_start === item.period.period_end
        ? null
        : item.period.required_days
          ? item.period.period_end.slice(0, 7) === item.period.period_start.slice(0, 7) &&
            Number(item.period.period_end.slice(8)) - Number(item.period.period_start.slice(8)) > 7
            ? 'month'
            : 'week'
          : null;
    return {
      id: item.habit.id,
      title: item.habit.title,
      kind,
      category: category
        ? { name: category.name, color: category.color }
        : item.habit.category_color
          ? { name: '', color: item.habit.category_color }
          : null,
      unitLabel: key ? t(`common:units.${key}`) : undefined,
      min: minimum,
      goal: item.period.target ?? minimum,
      value:
        kind === 'check' || kind === 'multi'
          ? item.today.checkins_done.length
          : item.today.total_value,
      streak: item.streak.current,
      segments:
        kind === 'multi'
          ? Array.from({ length: item.today.checkins_per_day }, (_, i) => ({
              label: checkinLabel(extra?.checkin_labels, i),
              done: item.today.checkins_done.includes(i + 1),
            }))
          : undefined,
      quickAdds: kind === 'quantity' ? quickAddsOf(item.habit.kind, extra?.quick_adds) : undefined,
      calendarBlock: block
        ? {
            label: t('card.todayBlock', {
              start: formatInstant(block.start_at, timezone, locale, {
                hour: 'numeric',
                minute: '2-digit',
              }),
              end: formatInstant(block.end_at, timezone, locale, {
                hour: 'numeric',
                minute: '2-digit',
              }),
            }),
            live: block.in_progress,
          }
        : undefined,
      period:
        periodType && item.period.required_days
          ? {
              type: periodType,
              target: item.period.required_days,
              done: item.period.qualifying_days ?? 0,
            }
          : undefined,
      nextMilestone: kind === 'negative' ? r9NextMilestone(item.streak.current) : null,
      negativeWhat: item.habit.title,
    };
  }

  async function onLog(item: TodayHabit, delta: number) {
    const before = statusOf(item);
    const kind = cardKind(item);
    if (kind === 'check') await actions.toggleCheckin(item, 1);
    else await actions.logQuantity(item, delta);
    const minimum = item.period.minimum ?? 0;
    const next = kind === 'check' ? (delta > 0 ? 1 : 0) : item.today.total_value + delta;
    if (before !== 'min-met' && before !== 'goal-met' && minimum > 0 && next >= minimum) {
      setJustReached(item.habit.id);
      toast.success(t('common:toast.minMet', { habit: item.habit.title }));
    }
  }

  function renderCard(item: TodayHabit) {
    const card = toCard(item);
    const status = statusOf(item);
    return (
      <ListItem key={item.habit.id}>
        <HabitCard
          habit={card}
          status={status}
          atRisk={item.period.at_risk}
          pendingSync={pending.has(item.habit.id)}
          justReached={justReached === item.habit.id}
          detailsHref={`/habits/${item.habit.id}`}
          step={stepFor(item.habit.unit)}
          onLog={(delta) => void onLog(item, delta)}
          onToggleSegment={(index) => void actions.toggleCheckin(item, index + 1)}
          onCleanDay={() => void actions.setNegative(item, 'clean')}
          onRelapse={() => setRelapse(item)}
          onStartSession={() => void navigate(`/sessions?habit=${item.habit.id}`)}
          onOpenSession={() => void navigate('/sessions/active')}
        />
      </ListItem>
    );
  }

  const blocks = data.calendar_blocks;
  const summary = (
    <TodaySummary
      ratio={ratio}
      title={t('summary.title', { done: data.summary.met, total: due })}
      description={`${data.summary.pending > 0 ? t('summary.pending', { count: data.summary.pending }) : due > 0 ? t('summary.allDone') : t('summary.none')}${due > 0 ? ` · ${formatPercent(ratio, locale)}` : ''}`}
    />
  );
  const blockList =
    blocks.length > 0 ? (
      <CalendarBlockList
        blocks={blocks}
        title={t('blocks.title')}
        actionLabel={t('card.startSession')}
        timezone={timezone}
        locale={locale}
        onStart={(habit, instance) => void navigate(`/sessions?habit=${habit}&block=${instance}`)}
      />
    ) : null;

  return (
    <Page
      title={t('common:nav.today')}
      heading={greeting}
      actions={
        <Button
          variant="outline"
          icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
          disabled={!online}
          onClick={() => void navigate('/habits/new')}
        >
          {t('common:actions.create')}
        </Button>
      }
    >
      {!online ? <Banner variant="offline">{t('common:sync.offlineBanner')}</Banner> : null}
      {reportNotice.data && reportTarget ? (
        <ActionBanner
          icon={BarChart3}
          title={t('reportBanner.title', { number: reportWeek ?? data.week.number })}
          description={t('reportBanner.body')}
          onClick={() => {
            if (reportNotice.data) readNotice.mutate(reportNotice.data.id);
            void navigate(reportTarget);
          }}
        />
      ) : null}
      {freezeOffer ? (
        <Banner
          variant="warning"
          title={t('shop:offers.todayTitle', { habit: freezeOffer.habitTitle })}
          action={{ label: t('shop:shield.apply'), onClick: () => void navigate('/shop') }}
        >
          {t('shop:shield.available', {
            deadline: formatInstant(freezeOffer.period.freeze_deadline ?? '', timezone, locale, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
            }),
          })}
        </Banner>
      ) : null}
      {data.habits
        .filter((item) => item.habit.calendar_link_broken && showsInToday(item.habit))
        .map((item) => (
          <BrokenLinkNotice
            key={item.habit.id}
            habitId={item.habit.id}
            habitTitle={item.habit.title}
          />
        ))}
      {data.habits.filter((item) => showsInToday(item.habit)).length === 0 ? (
        <EmptyState
          illustration={<EmptyTodayIllustration />}
          title={t('empty.title')}
          body={t('empty.body')}
          action={
            <Button
              size={48}
              icon={<Plus size={18} strokeWidth={1.75} aria-hidden="true" />}
              onClick={() => void navigate('/habits/new')}
            >
              {t('empty.cta')}
            </Button>
          }
          secondaryAction={
            <AppLink to="/settings/import" variant="actionIcon">
              <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
              {t('empty.import')}
            </AppLink>
          }
        />
      ) : (
        <SplitLayout variant="default">
          <Stack minWidth gap="6">
            <ResponsiveVisibility show="mobile" stacked>
              {summary}
              {blockList}
            </ResponsiveVisibility>
            {sections.pending.length + sections.done.length > 0 ? (
              <HabitSection
                id="build-title"
                title={t('sections.build')}
                note={
                  sections.pending.length > 0
                    ? t('sections.pendingCount', { count: sections.pending.length })
                    : undefined
                }
                items={sections.pending.map(renderCard)}
                secondaryTitle={t('sections.doneToday')}
                secondaryItems={sections.done.map(renderCard)}
              />
            ) : null}
            {sections.quit.length > 0 ? (
              <HabitSection
                id="quit-title"
                title={t('sections.quit')}
                items={sections.quit.map(renderCard)}
              />
            ) : null}
          </Stack>
          <SideColumn sticky label={t('summary.title', { done: data.summary.met, total: due })}>
            {summary}
            {blockList}
            <WeekStrip days={data.week_days} today={data.date} locale={locale} />
          </SideColumn>
        </SplitLayout>
      )}
      <ConfirmDialog
        open={Boolean(relapse)}
        destructive
        title={t('relapseDialog.title')}
        body={t('relapseDialog.body', { count: relapse?.streak.current ?? 0 })}
        confirmLabel={t('relapseDialog.confirm')}
        onCancel={() => setRelapse(null)}
        onConfirm={() => {
          if (relapse) void actions.setNegative(relapse, 'relapse');
          setRelapse(null);
        }}
      />
    </Page>
  );
}
