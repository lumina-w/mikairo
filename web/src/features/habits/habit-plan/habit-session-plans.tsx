import { Pagination, SessionRow, Stack, Text } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { useMe } from '@/features/account/use-me';
import type { FocusSession } from '@/features/habits/use-habit-detail';
import { isClosed } from '@/features/sessions/session-blocks';
import { HistoryFilter } from '@/shared/filters/history-filter';
import { usePages } from '@/shared/hooks/use-pages';
import { db } from '@/shared/offline/db';

const PAGE_ROWS = 10;

/** How a closed session can end, as the filter lists them. */
const STATUSES = ['completed', 'interrupted'] as const;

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
  const [picked, setPicked] = useState<FocusSession['status']>();
  const options = STATUSES.filter((status) =>
    sessions.some(({ session }) => session.status === status),
  );
  // A status that goes away with its last session filters nothing.
  const status = options.find((value) => value === picked);
  const filtered = sessions.filter(({ session }) => !status || session.status === status);
  const { shown, pagination, goTo } = usePages(filtered, PAGE_ROWS, t('history.sessionPages'));
  if (sessions.length === 0) return null;
  return (
    <Stack as="section" gap={2} aria-labelledby={`${habitId}-sessions`}>
      <Text as="h3" variant="title" id={`${habitId}-sessions`}>
        {t('plan.sessions.title')}
      </Text>
      {options.length > 1 ? (
        <HistoryFilter
          label={t('history.byStatus')}
          allLabel={t('history.all')}
          options={options.map((value) => ({
            value,
            label: t(`plan.sessions.status.${value}`),
          }))}
          value={status}
          onChange={(value) => {
            setPicked(value);
            goTo(1);
          }}
        />
      ) : null}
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
