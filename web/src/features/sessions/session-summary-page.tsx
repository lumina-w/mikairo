import { Button, FormField, PageTemplate, SessionSummaryCard, Stack, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarCheck, Save, Timer } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { planOf } from '@/features/sessions/session-plan';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

const NOTE_MAX = 500;

/**
 * `/sessions/:id/summary` (flow 16, step 7): focused time, cycles, plan progress, the items left
 * pending (they move to the habit's next session) and an optional note, saved offline.
 */
export function SessionSummaryPage() {
  const { id = '' } = useParams();
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const navigate = useNavigate();
  const session = useLiveQuery(() => db.focus_sessions.get(id), [id]);
  const habit = useLiveQuery(
    async () => (session ? await db.habits.get(session.habit) : undefined),
    [session?.habit],
  );
  const rows = planOf(
    useLiveQuery(() => db.session_plan_items.where('session').equals(id).toArray(), [id]),
  );
  const [note, setNote] = useState<string | null>(null);

  if (session === undefined) return <PageLoader />;
  const status = session.status === 'interrupted' ? 'interrupted' : 'completed';
  const done = rows.filter((row) => row.done).length;
  const draft = note ?? session.note ?? '';

  const saveNote = async () => {
    await writeLocal('focus_session', 'upsert', {
      ...session,
      note: draft.trim() || null,
      updated_at: new Date().toISOString(),
    });
    toast(t('summary.noteSaved'), { tone: 'success' });
  };

  return (
    <PageTemplate title={t(`summary.status.${status}`)} documentTitle={t('summary.title')}>
      <Stack gap={5}>
        <SessionSummaryCard
          title={t(`summary.status.${status}`)}
          description={habit?.title}
          status={status}
          statusLabel={t(`list.status.${status}`)}
          locale={i18n.language}
          focusedSeconds={session.focused_seconds}
          focusedLabel={t('summary.focusMinutes')}
          cyclesCompleted={session.cycles_completed}
          cyclesLabel={t('summary.cyclesLabel')}
          cyclesDetail={t('summary.cyclesOf', {
            count: session.config.cycles,
            work: session.config.work_minutes,
            rest: session.config.break_minutes,
          })}
          plan={rows.length ? { done, planned: rows.length } : null}
          planLabel={t('setup.plan')}
          planValueText={(doneText, plannedText) =>
            t('run.planDoneText', { done: doneText, planned: plannedText })
          }
          noPlanLabel={t('list.noPlan')}
          pendingLabel={t('summary.pending')}
          pendingDescription={t('summary.pendingBody')}
          pendingItems={rows
            .filter((row) => !row.done)
            .map((row) => ({ id: row.id, title: row.title }))}
          noteLabel={t('summary.note')}
          note={session.note ?? undefined}
          actions={
            <Stack direction="horizontal" gap={2} wrap>
              <Button type="button" icon={CalendarCheck} onClick={() => void navigate('/today')}>
                {t('summary.backToToday')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                icon={Timer}
                onClick={() => void navigate('/sessions')}
              >
                {t('summary.another')}
              </Button>
            </Stack>
          }
        />
        <Stack
          as="form"
          gap={3}
          aria-label={t('summary.note')}
          onSubmit={(event) => {
            event.preventDefault();
            void saveNote();
          }}
        >
          <FormField
            type="multiline"
            rows={3}
            label={t('summary.note')}
            placeholder={t('summary.notePlaceholder')}
            maxLength={NOTE_MAX}
            counterLabel={(count, max) => t('plan.counter', { length: count, max })}
            errorMessages={{}}
            value={draft}
            onChange={(event) => setNote(event.target.value)}
          />
          <Stack direction="horizontal">
            <Button type="submit" variant="secondary" icon={Save}>
              {t('summary.saveNote')}
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </PageTemplate>
  );
}
