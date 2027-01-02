import { Pagination, SessionRow, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { useHistoryFilter } from '@/features/habits/habit-detail/use-history-filter';
import { isClosed } from '@/features/sessions/session-blocks';
import { usePages } from '@/shared/hooks/use-pages';
import { db } from '@/shared/offline/db';

const PAGE_ROWS = 10;

/** How much of each closed session's plan got done, from the device's own plan rows. */
async function pastSessions(habitId: string) {
  const sessions = (await db.focus_sessions.where('habit').equals(habitId).toArray())
    .filter(isClosed)
    .sort((a, b) => b.started_at.localeCompare(a.started_at));
  return Promise.all(
    sessions.map(async (session) => {
      const rows = (
        await db.session_plan_items.where('session').equals(session.id).toArray()
      ).filter((row) => !row.is_deleted);
      const done = rows.filter((row) => row.done).length;
      return { session, progress: rows.length ? Math.round((done / rows.length) * 100) : null };
    }),
  );
}

/** The habit's past session plans under its Plan tab (flow 16, step 8). */
export function HabitSessionPlans({ habitId, title }: { habitId: string; title: string }) {
  const { t, i18n } = useTranslation('habitDetail');
  const me = useMe();
  const sessions = useLiveQuery(() => pastSessions(habitId), [habitId]) ?? [];
  const { filtered, filter } = useHistoryFilter({
    rows: sessions,
    kindOf: ({ session }) => session.status,
    label: t('history.byStatus'),
    nameOf: (status) => t(`plan.sessions.status.${status}`),
    onChange: () => goTo(1),
  });
  const { shown, pagination, goTo } = usePages(filtered, PAGE_ROWS, t('history.sessionPages'));
  if (sessions.length === 0) return null;
  return (
    <Stack as="section" gap={2} aria-labelledby={`${habitId}-sessions`}>
      <Text as="h3" variant="title" id={`${habitId}-sessions`}>
        {t('plan.sessions.title')}
      </Text>
      {filter}
      <Stack as="ul" gap={1} aria-labelledby={`${habitId}-sessions`}>
        {shown.map(({ session, progress }, index) => (
          <SessionRow
            key={session.id}
            as="li"
            divider={index > 0}
            habit={title}
            startedAt={session.started_at}
            endedAt={session.ended_at}
            focusedSeconds={session.focused_seconds}
            status={session.status}
            statusLabel={t(`plan.sessions.status.${session.status}`)}
            planProgress={progress}
            planLabel={(percent) => t('plan.sessions.planPercent', { percent })}
            noPlanLabel={t('plan.sessions.noPlan')}
            locale={i18n.language}
            timeZone={me.data?.timezone}
            asChild
          >
            <RouterLink to={`/sessions/${session.id}/summary`} />
          </SessionRow>
        ))}
      </Stack>
      <Pagination {...pagination} />
    </Stack>
  );
}
