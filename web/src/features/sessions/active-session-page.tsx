import { Breadcrumb, Link as TextLink, PageTemplate, Stack } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { useSessionStore } from '@/features/sessions/session-store';
import { useActiveSession } from '@/features/sessions/use-active-session';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { db } from '@/shared/offline/db';

/**
 * `/sessions/active` (flow 16): the timer from timestamps (R16) and the session's plan, ticked as
 * the work gets done, with items added from the backlog or, online, written new (R27, R30), and a
 * link to the whole plan of its goal.
 */
export function ActiveSessionPage() {
  const { t } = useTranslation('sessions');
  const navigate = useNavigate();
  const restored = useSessionStore((store) => store.restored);
  const active = useSessionStore((store) => store.active);
  const habitId = active?.habitId ?? '';
  const goal = useLiveQuery(async () => (await db.habits.get(habitId))?.goal, [habitId]);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const session = useActiveSession({
    size: desktop ? 'xl' : 'lg',
    onFinished: (id) => void navigate(`/sessions/${id}/summary`, { replace: true }),
  });

  if (!restored) return <PageLoader />;
  if (!active || !session) return <Navigate to="/sessions" replace />;

  return (
    <PageTemplate
      title={active.habitTitle}
      documentTitle={t('run.documentTitle')}
      breadcrumb={
        <Breadcrumb
          label={t('trail')}
          items={[
            { label: t('title'), link: <Link to="/sessions" /> },
            { label: active.habitTitle, link: <Link to="/sessions/active" />, current: true },
          ]}
        />
      }
    >
      <Stack gap={6}>
        {session.notices}
        <Stack align="center">{session.timer}</Stack>
        {session.plan}
        {goal ? (
          <Stack direction="horizontal">
            <TextLink variant="standalone" asChild>
              <Link to={`/goals/${goal}?tab=plan`}>{t('run.fullPlan')}</Link>
            </TextLink>
          </Stack>
        ) : null}
      </Stack>
      {session.overlays}
    </PageTemplate>
  );
}
