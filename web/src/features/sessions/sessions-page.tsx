import {
  Banner,
  Button,
  EmptyState,
  ListRow,
  ListSection,
  Skeleton,
  SkeletonRegion,
  Stack,
  Tabs,
  Text,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarPlus, Play, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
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
import { BlockCards } from '@/features/sessions/block-cards';
import { PastSessionDialog } from '@/features/sessions/past-session-dialog';
import { SessionBlockDialog } from '@/features/sessions/session-block-dialog';
import { blockProgress, blocksOf, isClosed, nextBlock } from '@/features/sessions/session-blocks';
import { SessionHistory } from '@/features/sessions/session-history';
import { useSessionStore } from '@/features/sessions/session-store';
import { sessionWeek } from '@/features/sessions/session-week';
import { useBlockView } from '@/features/sessions/use-block-view';
import { useNow } from '@/features/sessions/use-now';
import {
  DAYS_AHEAD,
  useDayEvents,
  useUpcomingEvents,
  useWeekEvents,
} from '@/features/sessions/use-session-blocks';
import { WeekInsights } from '@/features/sessions/week-insights';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { blocksInOrder } from '@/features/today/today-order';
import { TodayTimer } from '@/features/today/today-timer';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, todayIn, weekInfo, weekRuleOf } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

const TABS = ['sessions', 'past'] as const;

/** How many upcoming blocks show before "See more". */
const UPCOMING = 4;

/**
 * `/sessions` (flow 16), in two tabs that the address keeps. Sessions: how the week goes, the
 * blocks of today and the next one of each habit. History: the sessions of the days before.
 * Everything opens in a dialog, and the dialog leads to its page.
 */
export function SessionsPage() {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const [params, setParams] = useSearchParams();
  const tab = params.get('view') === 'past' ? 'past' : 'sessions';
  const openForm = useOpenForm();
  const online = useOnline();
  const me = useMe();
  const integration = useCalendarIntegration();
  const connect = useConnectGoogleCalendar();
  const active = useSessionStore((store) => store.active);
  const showTimer = useTimerDialog((store) => store.show);
  const [openBlock, setOpenBlock] = useState<string>();
  const [openSession, setOpenSession] = useState<string>();
  const connected = integration.data?.connected === true;
  const stored = useLiveQuery(
    async () =>
      (await db.habits.toArray())
        .filter((habit) => habit.status === 'active' && habit.link_type === 'calendar')
        .sort((a, b) => a.sort_order - b.sort_order),
    [],
  );
  const habits = stored ?? [];
  // Also the archived ones: a past session keeps the name of its habit.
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
  const { start, end } = weekInfo(today, weekRuleOf(me.data));
  const readable = connected && online && me.data !== undefined;
  const day = useDayEvents(today, { enabled: readable });
  const upcoming = useUpcomingEvents(today, readable);
  const weekEvents = useWeekEvents({ start, end }, readable);

  // R15 preconditions the client can check; the server answers the same codes.
  const broken = habits.filter((habit) => habit.calendar_link_broken);
  const linked = habits.filter((habit) => !habit.calendar_link_broken);
  const usable = linked.filter((habit) => habit.unit === 'minutes');
  const unmeasured = linked.filter((habit) => habit.unit !== 'minutes');
  const ids = usable.map((habit) => habit.id);
  const failed = online && ((day.isError && !day.data) || (upcoming.isError && !upcoming.data));
  const loading = online && !failed && (!day.data || !upcoming.data || weekEvents.isPending);
  const known = day.data !== undefined && !loading;
  const todayBlocks = blocksOf(day.data ?? [], ids, now);
  const laterBlocks = blocksOf(upcoming.data ?? [], ids, now);
  const allBlocks = [...todayBlocks, ...laterBlocks];
  const viewOf = useBlockView({ blocks: allBlocks, sessions, titleOf, now, timeZone });

  if ((integration.isPending && online) || !storedSessions) return <PageLoader />;

  const closed = sessions
    .filter(isClosed)
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const dayOf = (session: (typeof closed)[number]) =>
    todayIn(timeZone, new Date(session.started_at));
  const pastSessions = closed.filter((session) => dayOf(session) < today);
  // The ones of a block are in its card; a session that started offline may have none.
  const looseSessions = closed.filter(
    (session) =>
      dayOf(session) === today &&
      !(known && todayBlocks.some((block) => block.instance === session.event_instance)),
  );

  const locked = {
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
  } as const;
  const noHabits = {
    illustration: 'empty-sessions',
    title: t('noHabitsTitle'),
    children: t('noHabits'),
    action: (
      <Button type="button" icon={Plus} onClick={() => openForm('/habits/new')}>
        {t('noHabitsAction')}
      </Button>
    ),
  } as const;
  const missing =
    !connected && online ? locked : stored?.length === 0 && !active ? noHabits : undefined;
  // With closed sessions the tabs stay, so the history is never out of reach.
  if (missing && closed.length === 0)
    return <MainPage title={t('title')} description={t('subtitle')} emptyState={missing} />;

  const goTo = (next: string) => {
    const moved = new URLSearchParams(params);
    if (next === 'past') moved.set('view', next);
    else moved.delete('view');
    setParams(moved, { replace: true });
  };

  const week =
    online && weekEvents.data
      ? sessionWeek({
          blocks: blocksOf(weekEvents.data, ids, now),
          sessions,
          habits: usable,
          start,
          end,
          timeZone,
          now,
        })
      : undefined;
  // Without the whole week the figures would be wrong, so they are left out, with the reason.
  const noWeek = !online
    ? t('week.offline')
    : weekEvents.isError && !failed
      ? t('week.failed')
      : undefined;

  const nexts = usable.map((habit) => ({ habit, next: nextBlock(habit.id, laterBlocks, now) }));
  // Two habits may share their next block: it shows once.
  const nextBlocks = laterBlocks.filter((block) =>
    nexts.some(({ next }) => next?.instance === block.instance),
  );
  const withoutNext = nexts.filter(({ next }) => !next).map(({ habit }) => habit);

  const todayDone = todayBlocks.filter(
    (block) => blockProgress(block, sessions, now).focused > 0,
  ).length;
  const opened = allBlocks.find((block) => block.instance === openBlock);
  const openedSession = closed.find((session) => session.id === openSession);

  // Offline, without the calendar on the device, the server finds the block on the sync.
  const startOffline = (habit: Habit) => (
    <Button
      type="button"
      size="sm"
      icon={Play}
      aria-label={t('blocks.actionOf', { action: t('blocks.start'), title: habit.title })}
      {...blockedBy(active ? t('reasons.running') : undefined)}
      onClick={() => showTimer({ kind: 'session', habits: [{ id: habit.id, title: habit.title }] })}
    >
      {t('blocks.start')}
    </Button>
  );

  const sessionsTab = missing ? (
    <EmptyState {...missing} />
  ) : (
    <Stack gap={6}>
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
              onClick={() =>
                void Promise.all([day.refetch(), upcoming.refetch(), weekEvents.refetch()])
              }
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
      {usable.length > 0 && week && !loading && !failed ? (
        <WeekInsights
          week={week}
          sessions={sessions}
          titleOf={titleOf}
          now={now}
          timeZone={timeZone}
        />
      ) : null}
      {usable.length > 0 && !week && noWeek ? (
        <Stack as="section" gap={1} aria-labelledby="sessions-week">
          <Text as="h2" variant="title" id="sessions-week">
            {t('week.title')}
          </Text>
          <Text tone="muted">{noWeek}</Text>
        </Stack>
      ) : null}
      {known && usable.length > 0 ? (
        <BlockCards
          title={t('history.today')}
          {...(todayBlocks.length > 0
            ? { progress: t('blocks.progress', { done: todayDone, count: todayBlocks.length }) }
            : {})}
          blocks={blocksInOrder(todayBlocks, now)}
          viewOf={viewOf}
          titleOf={titleOf}
          timeZone={timeZone}
          empty={t('blocks.none')}
          onOpen={(block) => setOpenBlock(block.instance)}
        />
      ) : null}
      {looseSessions.length > 0 ? (
        <ListSection title={t(known ? 'blocks.loose' : 'blocks.sessions')}>
          {looseSessions.map((session) => (
            <ListRow
              key={session.id}
              as="li"
              divider
              control="chevron"
              title={titleOf(session.habit)}
              description={[
                formatInstant(session.started_at, timeZone, locale, {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
                t(`list.status.${session.status}`),
              ].join(' · ')}
              value={t('past.minutes', { minutes: Math.floor(session.focused_seconds / 60) })}
              onClick={() => setOpenSession(session.id)}
            />
          ))}
        </ListSection>
      ) : null}
      {nextBlocks.length > 0 && known ? (
        <BlockCards
          title={t('list.others')}
          blocks={nextBlocks}
          viewOf={viewOf}
          titleOf={titleOf}
          timeZone={timeZone}
          dated
          limit={UPCOMING}
          onOpen={(block) => setOpenBlock(block.instance)}
        />
      ) : null}
      {withoutNext.length > 0 && !loading && !failed ? (
        <ListSection title={t(known ? 'list.withoutNext' : 'list.yourHabits')}>
          {withoutNext.map((habit) =>
            known ? (
              <ListRow
                key={habit.id}
                as="li"
                divider
                title={habit.title}
                description={
                  upcoming.data ? t('list.noNext', { count: DAYS_AHEAD }) : t('list.nextUnknown')
                }
              />
            ) : (
              <ListRow
                key={habit.id}
                as="li"
                divider
                title={habit.title}
                description={t('list.offlineStart')}
                control="button"
                action={startOffline(habit)}
              />
            ),
          )}
        </ListSection>
      ) : null}
      {unmeasured.length > 0 ? (
        <ListSection title={t('list.unavailable')}>
          {unmeasured.map((habit) => (
            <ListRow
              key={habit.id}
              as="li"
              divider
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
    </Stack>
  );
  const historyTab = me.data ? (
    <SessionHistory
      sessions={pastSessions}
      titleOf={titleOf}
      timeZone={timeZone}
      onOpen={(session) => setOpenSession(session.id)}
    />
  ) : null;

  return (
    <MainPage title={t('title')} description={t('subtitle')}>
      <Stack gap={4}>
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
                onClick={() =>
                  showTimer({
                    kind: 'session',
                    habits: [{ id: active.habitId, title: active.habitTitle }],
                  })
                }
              >
                {t('list.openRunning')}
              </Button>
            }
          >
            {t('list.runningBody', { habit: active.habitTitle })}
          </Banner>
        ) : null}
        <Tabs
          aria-label={t('tabs')}
          invalidLabel={t('tabsInvalid')}
          value={tab}
          onValueChange={goTo}
          items={TABS.map((item) => ({
            value: item,
            label: t(`views.${item}`),
            panel: item === tab ? (tab === 'past' ? historyTab : sessionsTab) : null,
          }))}
        />
      </Stack>
      {opened ? (
        <SessionBlockDialog
          block={opened}
          view={viewOf(opened)}
          sessions={closed.filter((session) => session.event_instance === opened.instance)}
          titleOf={titleOf}
          timeZone={timeZone}
          onClose={() => setOpenBlock(undefined)}
        />
      ) : null}
      {openedSession ? (
        <PastSessionDialog
          session={openedSession}
          habitTitle={titleOf(openedSession.habit)}
          timeZone={timeZone}
          onClose={() => setOpenSession(undefined)}
        />
      ) : null}
      <TodayTimer />
    </MainPage>
  );
}
