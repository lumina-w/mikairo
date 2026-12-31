import { Breadcrumb, Button, PageTemplate, Stack } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { useSessionStore } from '@/features/sessions/session-store';
import { useSessionSetup } from '@/features/sessions/use-session-setup';
import { db } from '@/shared/offline/db';

/**
 * `/sessions/setup?habit=` (flow 16): the timer, on the default preset, and the plan of the session, which opens
 * with the items the previous session left pending, marked moved (decision 4). Starting works
 * offline (decision 6); online the session is attached to the startable block.
 */
export function SessionSetupPage() {
  const { t } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const habitId = params.get('habit') ?? '';
  const habit = useLiveQuery(async () => (await db.habits.get(habitId)) ?? null, [habitId]);
  const setup = useSessionSetup({ habitId, habitTitle: habit?.title ?? '' });
  const active = useSessionStore((store) => store.active);

  if (!habitId || habit === null) return <Navigate to="/sessions" replace />;
  if (active) return <Navigate to="/sessions/active" replace />;
  if (habit === undefined || !setup.ready) return <PageLoader />;

  return (
    <PageTemplate
      title={t('setup.title')}
      description={habit.title}
      breadcrumb={
        <Breadcrumb
          label={t('trail')}
          items={[
            { label: t('title'), link: <Link to="/sessions" /> },
            {
              label: t('setup.title'),
              link: <Link to={`/sessions/setup?habit=${habitId}`} />,
              current: true,
            },
          ]}
        />
      }
    >
      <Stack gap={6}>
        {setup.notices}
        {setup.block}
        {setup.timer}
        {setup.plan}
        <Stack direction="horizontal">
          <Button
            type="button"
            icon={Play}
            {...setup.blocked}
            onClick={() =>
              void setup.start().then(() => navigate('/sessions/active', { replace: true }))
            }
          >
            {t('setup.start')}
          </Button>
        </Stack>
      </Stack>
      {setup.overlays}
    </PageTemplate>
  );
}
