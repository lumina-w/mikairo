import {
  Banner,
  Button,
  CalendarBlockCard,
  type CalendarBlockCardLiveProps,
  EmptyState,
  ListRow,
  ListSection,
  SessionRow,
  Stack,
  Text,
} from '@mikairo/ui';
import { CalendarPlus, Play, Plus } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { PageLoader } from '@/app/layout/page-loader';
import { useMe } from '@/features/account/use-me';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import type { Habit } from '@/features/habits/use-habits';
import {
  useCalendarIntegration,
  useConnectGoogleCalendar,
} from '@/features/integrations/use-calendar';
import { useSessionStore } from '@/features/sessions/session-store';
import { useNow } from '@/features/sessions/use-now';
import { useStartableBlocks } from '@/features/sessions/use-startable-block';
import { useOpenForm } from '@/shared/hooks/use-form-dialog';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant, todayIn } from '@/shared/lib/dates';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';

type Block = components['schemas']['CalendarEventInstance'];

/** R15 preconditions the client can check; the server answers the same codes. */
function unavailableReason(habit: Habit): 'unitNotTime' | 'linkBroken' | null {
  if (habit.calendar_link_broken) return 'linkBroken';
  if (habit.unit !== 'minutes') return 'unitNotTime';
  return null;
}

/**
 * `/sessions` (flow 16): the calendar habits whose block is in progress or starts within 5
 * minutes, the others with why they cannot start, and today's sessions.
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
  const sessions = useLiveQuery(() => db.focus_sessions.toArray(), []) ?? [];
  const blocks = useStartableBlocks(
    habits.map((habit) => habit.id),
    connected && online,
  );
  // A block that starts within 5 minutes turns live while the page is open.
  const now = useNow(connected && online);
  const locale = i18n.language;
  const timeZone = me.data?.timezone ?? 'UTC';
  const today = todayIn(timeZone);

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
  const startButton = (habit: Habit) => (
    <Button
      type="button"
      icon={Play}
      {...(active ? blockedBy(t('reasons.running')) : {})}
      onClick={() => prepare(habit)}
    >
      {t('list.prepare')}
    </Button>
  );

  const startable: { habit: Habit; block: Block }[] = [];
  const others: { habit: Habit; reason: string }[] = [];
  habits.forEach((habit, index) => {
    const unavailable = unavailableReason(habit);
    const block = blocks[index]?.data?.instance ?? null;
    if (unavailable) others.push({ habit, reason: t(`reasons.${unavailable}`) });
    else if (!online) others.push({ habit, reason: t('list.offlineStart') });
    else if (block) startable.push({ habit, block });
    else others.push({ habit, reason: t('list.noBlock') });
  });

  const todaySessions = sessions
    .filter(
      (session) =>
        !session.is_deleted &&
        formatInstant(session.started_at, timeZone, 'en-CA', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }) === today,
    )
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  if (stored?.length === 0 && todaySessions.length === 0 && !active)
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
  const titleOf = (id: string) => habits.find((habit) => habit.id === id)?.title ?? '';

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
        <Stack as="section" gap={3} aria-labelledby="sessions-now">
          <Text as="h2" variant="heading3" id="sessions-now">
            {t('list.now')}
          </Text>
          {habits.length === 0 ? (
            <Text tone="muted">{t('noHabits')}</Text>
          ) : startable.length === 0 ? (
            <Text tone="muted">{t('list.nothingNow')}</Text>
          ) : (
            <Stack as="ul" gap={3}>
              {startable.map(({ habit, block }) => {
                const live: CalendarBlockCardLiveProps =
                  Date.parse(block.start_at) <= now
                    ? { live: true, liveLabel: t('list.live') }
                    : {};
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
                    {...live}
                    action={startButton(habit)}
                  />
                );
              })}
            </Stack>
          )}
        </Stack>
        {others.length ? (
          <ListSection title={t('list.others')}>
            {others.map(({ habit, reason }, index) =>
              online || unavailableReason(habit) ? (
                <ListRow
                  key={habit.id}
                  as="li"
                  divider={index > 0}
                  title={habit.title}
                  description={reason}
                />
              ) : (
                <ListRow
                  key={habit.id}
                  as="li"
                  divider={index > 0}
                  title={habit.title}
                  description={reason}
                  control="button"
                  action={startButton(habit)}
                />
              ),
            )}
          </ListSection>
        ) : null}
        <Stack as="section" gap={3} aria-labelledby="sessions-today">
          <Text as="h2" variant="heading3" id="sessions-today">
            {t('history.today')}
          </Text>
          {todaySessions.length === 0 ? (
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
            <Stack as="ul" gap={1} aria-label={t('history.today')}>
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
                  <RouterLink
                    to={
                      session.status === 'in_progress'
                        ? '/sessions/active'
                        : `/sessions/${session.id}/summary`
                    }
                  />
                </SessionRow>
              ))}
            </Stack>
          )}
        </Stack>
      </Stack>
    </MainPage>
  );
}
