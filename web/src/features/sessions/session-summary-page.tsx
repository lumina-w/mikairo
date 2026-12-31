import { Breadcrumb, Button, PageTemplate, Stack } from '@mikairo/ui';
import { CalendarCheck, Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { useSessionSummary } from '@/features/sessions/use-session-summary';

/**
 * `/sessions/:id/summary` (flow 16, step 7): focused time, cycles, plan progress, the items left
 * pending (they move to the habit's next session) and an optional note, saved offline.
 */
export function SessionSummaryPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation('sessions');
  const navigate = useNavigate();
  const summary = useSessionSummary(id);

  if (!summary) return <PageLoader />;

  return (
    <PageTemplate
      title={t(`summary.status.${summary.status}`)}
      documentTitle={t('summary.title')}
      breadcrumb={
        <Breadcrumb
          label={t('trail')}
          items={[
            { label: t('title'), link: <Link to="/sessions" /> },
            {
              label: t(`summary.status.${summary.status}`),
              link: <Link to={`/sessions/${id}/summary`} />,
              current: true,
            },
          ]}
        />
      }
    >
      <Stack gap={5}>
        {summary.card(
          <Stack direction="horizontal" gap={2} wrap justify="end">
            <Button
              type="button"
              variant="secondary"
              icon={Timer}
              onClick={() => void navigate('/sessions')}
            >
              {t('summary.another')}
            </Button>
            <Button type="button" icon={CalendarCheck} onClick={() => void navigate('/today')}>
              {t('summary.backToToday')}
            </Button>
          </Stack>,
        )}
        <Stack
          as="form"
          gap={3}
          aria-label={t('summary.note')}
          onSubmit={(event) => {
            event.preventDefault();
            void summary.saveNote();
          }}
        >
          {summary.noteField}
          <Stack direction="horizontal" justify="end">
            <Button type="submit" variant="ghost">
              {t('summary.saveNote')}
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </PageTemplate>
  );
}
