import { FormField, SessionSummaryCard, Stack, Text, toast } from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { planOf } from '@/features/sessions/session-plan';
import { db } from '@/shared/offline/db';
import { writeLocal } from '@/shared/offline/outbox';

/** The limit of the API (`FocusSessionUpdate.note`). */
const NOTE_MAX = 280;

export interface SessionSummaryView {
  status: 'completed' | 'interrupted';
  /** The habit, the figures and what was left pending, with the actions of its page. */
  card: (actions: ReactNode) => ReactNode;
  /** The figures alone, for a dialog that already names the habit. */
  figures: ReactNode;
  /** What was left pending, apart from the card so a dialog can split it in parts. */
  pending: ReactNode;
  noteField: ReactNode;
  /** Whether the note on screen is not the saved one. */
  noteChanged: boolean;
  saveNote: () => Promise<void>;
}

/**
 * A closed session (flow 16, step 7): focused time, cycles, plan progress, the items left pending
 * (they move to the habit's next session) and an optional note, saved offline. Null until it is
 * read. Its own page and the dialog draw the same parts.
 */
export function useSessionSummary(id: string): SessionSummaryView | null {
  const { t, i18n } = useTranslation(['sessions', 'common']);
  const session = useLiveQuery(() => db.focus_sessions.get(id), [id]);
  const habit = useLiveQuery(
    async () => (session ? await db.habits.get(session.habit) : undefined),
    [session?.habit],
  );
  const rows = planOf(
    useLiveQuery(() => db.session_plan_items.where('session').equals(id).toArray(), [id]),
  );
  const [note, setNote] = useState<string | null>(null);

  if (session === undefined) return null;
  const status = session.status === 'interrupted' ? 'interrupted' : 'completed';
  const done = rows.filter((row) => row.done).length;
  const draft = note ?? session.note ?? '';
  const written = draft.trim() || null;

  const left = rows.filter((row) => !row.done).map((row) => ({ id: row.id, title: row.title }));
  const summary = (page?: { actions: ReactNode }) => (
    <SessionSummaryCard
      title={t(`summary.status.${status}`)}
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
      pendingItems={page ? left : []}
      noteLabel={t('summary.note')}
      note={session.note ?? undefined}
      {...(page ? { description: habit?.title, actions: page.actions } : {})}
    />
  );

  return {
    status,
    card: (actions) => summary({ actions }),
    figures: summary(),
    pending: left.length ? (
      <Stack as="section" gap={2} aria-labelledby="summary-pending">
        <Text as="h3" variant="label" id="summary-pending">
          {t('summary.pending')}
        </Text>
        <Text as="p" variant="bodySm" tone="muted">
          {t('summary.pendingBody')}
        </Text>
        <Stack as="ul" gap={1} aria-labelledby="summary-pending">
          {left.map((item) => (
            <Stack as="li" key={item.id}>
              <Text as="span" variant="bodySm">
                {item.title}
              </Text>
            </Stack>
          ))}
        </Stack>
      </Stack>
    ) : null,
    noteField: (
      <FormField
        type="multiline"
        rows={3}
        label={t('summary.note')}
        optionalLabel={t('summary.optional')}
        placeholder={t('summary.notePlaceholder')}
        maxLength={NOTE_MAX}
        counterLabel={(count, max) => t('plan.counter', { length: count, max })}
        errorMessages={{}}
        value={draft}
        onChange={(event) => setNote(event.target.value)}
      />
    ),
    noteChanged: written !== session.note,
    saveNote: async () => {
      await writeLocal('focus_session', 'upsert', {
        ...session,
        note: written,
        updated_at: new Date().toISOString(),
      });
      toast(t('summary.noteSaved'), { tone: 'success' });
    },
  };
}
