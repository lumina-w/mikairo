import {
  Banner,
  Button,
  CalendarBlockCard,
  type CalendarBlockCardLiveProps,
  EmptyState,
  ListRow,
  ListSection,
  SessionRow,
  Skeleton,
  SkeletonRegion,
  Stack,
  StatusPill,
  type StatusPillTone,
  Text,
} from '@mikairo/ui';
import {
  CalendarClock,
  CalendarPlus,
  CircleCheck,
  CircleDot,
  CircleMinus,
  type LucideIcon,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { Habit } from '@/features/habits/use-habits';
import { BrokenLinkNotice } from '@/features/integrations/broken-link-notice';
import {
  useCalendarIntegration,
  useConnectGoogleCalendar,
} from '@/features/integrations/use-calendar';
import {
  blockProgress,
  blocksOf,
  type BlockState,
  nextBlock,
  type SessionBlock,
  type StartableBlock,
  startableBlock,
} from '@/features/sessions/session-blocks';
import { SessionHistory } from '@/features/sessions/session-history';
import { useSessionStore } from '@/features/sessions/session-store';
import { useNow } from '@/features/sessions/use-now';
import {
  DAYS_AHEAD,
  useDayEvents,
  useUpcomingEvents,
} from '@/features/sessions/use-session-blocks';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, todayIn } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const stateMarks: Record<BlockState, { icon: LucideIcon; tone: StatusPillTone }> = {
  done: { icon: CircleCheck, tone: 'success' },
  live: { icon: CircleDot, tone: 'info' },
  missed: { icon: CircleMinus, tone: 'neutral' },
  pending: { icon: CalendarClock, tone: 'neutral' },
};

/**
 * `/sessions` (flow 16): what can start now, every block of today with its minutes focused
 * against the planned ones, its closed sessions, the next block of the other habits, and the
 * sessions of the days before. The running one is only in the notice on top.
 */
export function SessionsPage() {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const openForm = useOpenForm();
  const online = useOnline();
  const me = useMe();
  const integration = useCalendarIntegration();
  const connect = useConnectGoogleCalendar();
  const active = useSessionStore((store) => store.active);
  const connected = integration.data?.connected === true;
  const stored = useLiveQuery(
    async () =>
      (await db.habits.toArray())
        .filter((habit) => habit.status === 'active' && habit.link_type === 'calendar')
        .sort((a, b) => a.sort_order - b.sort_order),
    [],
  );
  const habits = stored ?? [];
  // Also the archived ones: a session of today keeps the name of its habit.
  const titles = useLiveQuery(
    async () => new Map((await db.habits.toArray()).map((habit) => [habit.id, habit.title])),
    [],
  );
  const titleOf = (id: string) => titles?.get(id) ?? '';
  const storedSessions = useLiveQuery(() => db.focus_sessions.toArray(), []);
  const sessions = storedSessions ?? [];
  // The blocks turn live, and end, while the page is open.
  const now = useNow(habits.length > 0);
  const locale = i18n.language;
  const timeZone = me.data?.timezone ?? 'UTC';
  const today = todayIn(timeZone);
  const readable = connected && online && me.data !== undefined;
  const day = useDayEvents(today, { enabled: readable });
  const upcoming = useUpcomingEvents(today, readable);

  if (integration.isPending && online) return <PageLoader />;

  if (!connected && online) {
    return (
      <MainPage
        title={t('title')}
        description={t('subtitle')}
        emptyState={{
          illustration: 'sessions-locked-calendar',
          title: t('locked.title'),
          children: t('locked.body'),
          action: (
            <Button
              type="button"
              icon={CalendarPlus}
              {...(connect.isPending ? blockedBy(t('list.connecting')) : {})}
              onClick={() => connect.mutate()}
            >
              {t('locked.cta')}
            </Button>
          ),
        }}
      />
    );
  }

  const prepare = (habit: Habit) => void navigate(`/sessions/setup?habit=${habit.id}`);
  const startButton = (habit: Habit, reason?: string) => (
    <Button
      type="button"
      icon={Play}
      {...blockedBy(active ? t('reasons.running') : reason)}
      onClick={() => prepare(habit)}
    >
      {t('list.prepare')}
    </Button>
  );

  // R15 preconditions the client can check; the server answers the same codes.
  const broken = habits.filter((habit) => habit.calendar_link_broken);
  const linked = habits.filter((habit) => !habit.calendar_link_broken);
  const usable = linked.filter((habit) => habit.unit === 'minutes');
  const unmeasured = linked.filter((habit) => habit.unit !== 'minutes');
  const ids = usable.map((habit) => habit.id);
  const failed = online && ((day.isError && !day.data) || (upcoming.isError && !upcoming.data));
  const loading = online && !failed && (!day.data || !upcoming.data);
  const known = day.data !== undefined && !loading;
  const todayBlocks = blocksOf(day.data ?? [], ids, now);
  const allBlocks = [...todayBlocks, ...blocksOf(upcoming.data ?? [], ids, now)];

  const startable: { habit: Habit; found: StartableBlock }[] = [];
  const others: { habit: Habit; next: SessionBlock | undefined }[] = [];
  for (const habit of usable) {
    const found = startableBlock(habit.id, todayBlocks, now);
    if (found) startable.push({ habit, found });
    else others.push({ habit, next: nextBlock(habit.id, allBlocks, now) });
  }
  const startOf = (block?: SessionBlock) =>
    block ? Date.parse(block.start_at) : Number.MAX_SAFE_INTEGER;
  others.sort((a, b) => startOf(a.next) - startOf(b.next));

  const nextLine = (next: SessionBlock | undefined) => {
    if (next)
      return t('list.next', {
        when: formatInstant(next.start_at, timeZone, locale, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          hour: 'numeric',
          minute: '2-digit',
        }),
      });
    // Offline, without the calendar on the device, the server finds the block on the sync.
    if (!known) return t('list.offlineStart');
    return upcoming.data ? t('list.noNext', { count: DAYS_AHEAD }) : t('list.nextUnknown');
  };
  const hours = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone });

  const closed = sessions
    .filter((session) => !session.is_deleted && session.status !== 'in_progress')
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const dayOf = (session: (typeof closed)[number]) =>
    todayIn(timeZone, new Date(session.started_at));
  const todaySessions = closed.filter((session) => dayOf(session) === today);
  const pastSessions = closed.filter((session) => dayOf(session) < today);
  if (stored?.length === 0 && storedSessions && closed.length === 0 && !active)
    return (
      <MainPage
        title={t('title')}
        description={t('subtitle')}
        emptyState={{
          illustration: 'empty-sessions',
          title: t('noHabitsTitle'),
          children: t('noHabits'),
          action: (
            <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
              {t('noHabitsAction')}
            </Button>
          ),
        }}
      />
    );
  return (
    <MainPage title={t('title')} description={t('subtitle')}>
      <Stack gap={6}>
        {active ? (
          <Banner
            tone="info"
            title={t('reasons.running')}
            dismissLabel={t('list.dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={Play}
                onClick={() => void navigate('/sessions/active')}
              >
                {t('list.openRunning')}
              </Button>
            }
          >
            {t('list.runningBody', { habit: active.habitTitle })}
          </Banner>
        ) : null}
        {broken.map((habit) => (
          <BrokenLinkNotice key={habit.id} habitId={habit.id} habitTitle={habit.title} />
        ))}
        {failed ? (
          <Banner
            tone="error"
            title={t('list.failedTitle')}
            dismissLabel={t('list.dismiss')}
            action={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={RefreshCw}
                onClick={() => void Promise.all([day.refetch(), upcoming.refetch()])}
              >
                {t('list.retry')}
              </Button>
            }
          >
            {t('list.failed')}
          </Banner>
        ) : null}
        {loading ? (
          <SkeletonRegion label={t('list.loading')}>
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </SkeletonRegion>
        ) : null}
        {known ? (
          <Stack as="section" gap={3} aria-labelledby="sessions-now">
            <Text as="h2" variant="heading3" id="sessions-now">
              {t('list.now')}
            </Text>
            {startable.length === 0 ? (
              <Text tone="muted">{t('list.nothingNow')}</Text>
            ) : (
              <Stack as="ul" gap={3}>
                {startable.map(({ habit, found: { block, clash } }) => {
                  const live: CalendarBlockCardLiveProps = block.in_progress
                    ? { live: true, liveLabel: t('list.live') }
                    : {};
                  const reason = clash ? t('setup.clash', { title: clash }) : undefined;
                  return (
                    <CalendarBlockCard
                      key={habit.id}
                      as="li"
                      title={block.title}
                      start={block.start_at}
                      end={block.end_at}
                      habits={habit.title}
                      locale={locale}
                      timeZone={timeZone}
                      notice={reason}
                      {...live}
                      action={startButton(habit, reason)}
                    />
                  );
                })}
              </Stack>
            )}
          </Stack>
        ) : null}
        <Stack as="section" gap={3} aria-labelledby="sessions-today">
          <Text as="h2" variant="heading3" id="sessions-today">
            {t('history.today')}
          </Text>
          {known && todayBlocks.length === 0 ? <Text tone="muted">{t('blocks.none')}</Text> : null}
          {known && todayBlocks.length > 0 ? (
            <ListSection headingLevel="h3" title={t('blocks.title')}>
              {todayBlocks.map((block, index) => {
                const { state, focused, planned } = blockProgress(block, sessions, now);
                const { icon, tone } = stateMarks[state];
                return (
                  <ListRow
                    key={block.instance}
                    as="li"
                    divider={index > 0}
                    title={block.title}
                    description={[
                      ...block.habits.map(titleOf),
                      hours.formatRange(new Date(block.start_at), new Date(block.end_at)),
                      state === 'pending'
                        ? t('blocks.planned', { count: planned })
                        : t('blocks.focused', { focused, planned }),
                    ].join(' · ')}
                    trailing={
                      <StatusPill icon={icon} tone={tone}>
                        {t(`blocks.state.${state}`)}
                      </StatusPill>
                    }
                  />
                );
              })}
            </ListSection>
          ) : null}
          {todaySessions.length > 0 || !active ? (
            <Text as="h3" variant="label" id="sessions-done">
              {t('blocks.sessions')}
            </Text>
          ) : null}
          {todaySessions.length === 0 && active ? null : todaySessions.length === 0 ? (
            <EmptyState
              size="card"
              headingLevel={3}
              illustration="empty-sessions"
              title={t('history.empty.title')}
              action={null}
            >
              {t('history.empty.body')}
            </EmptyState>
          ) : (
            <Stack as="ul" gap={1} aria-labelledby="sessions-done">
              {todaySessions.map((session, index) => (
                <SessionRow
                  key={session.id}
                  as="li"
                  divider={index > 0}
                  habit={titleOf(session.habit)}
                  startedAt={session.started_at}
                  endedAt={session.ended_at}
                  focusedSeconds={session.focused_seconds}
                  status={session.status}
                  statusLabel={t(`list.status.${session.status}`)}
                  planProgress={session.plan_progress_pct}
                  planLabel={(percent) => t('list.planPercent', { percent })}
                  noPlanLabel={t('list.noPlan')}
                  locale={locale}
                  timeZone={timeZone}
                  asChild
                >
                  <RouterLink to={`/sessions/${session.id}/summary`} />
                </SessionRow>
              ))}
            </Stack>
          )}
        </Stack>
        {others.length > 0 && !loading && !failed ? (
          <ListSection title={t('list.others')}>
            {others.map(({ habit, next }, index) => {
              const row = {
                as: 'li' as const,
                divider: index > 0,
                title: habit.title,
                description: nextLine(next),
              };
              return known ? (
                <ListRow key={habit.id} {...row} />
              ) : (
                <ListRow key={habit.id} {...row} control="button" action={startButton(habit)} />
              );
            })}
          </ListSection>
        ) : null}
        {unmeasured.length > 0 ? (
          <ListSection title={t('list.unavailable')}>
            {unmeasured.map((habit, index) => (
              <ListRow
                key={habit.id}
                as="li"
                divider={index > 0}
                title={habit.title}
                description={t('reasons.unitNotTime')}
                control="button"
                action={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    {...blockedBy(online ? undefined : t('common:onlineOnly'))}
                    onClick={() => openForm(`/habits/${habit.id}/edit`)}
                  >
                    {t('list.editHabit')}
                  </Button>
                }
              />
            ))}
          </ListSection>
        ) : null}
        {storedSessions && me.data ? (
          <SessionHistory sessions={pastSessions} titleOf={titleOf} timeZone={timeZone} />
        ) : null}
      </Stack>
    </MainPage>
  );
}
