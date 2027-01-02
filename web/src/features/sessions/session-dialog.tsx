import {
  Banner,
  Button,
  Link,
  RadioCardGroup,
  Skeleton,
  SkeletonRegion,
  Stack,
  StepDialog,
  Text,
} from '@mikairo/ui';
import { Check, ChevronRight, Play, Timer } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink } from 'react-router';
import { blockedBy } from '@/features/habits/habit-form/form-helpers';
import { useSessionStore } from '@/features/sessions/session-store';
import { useActiveSession } from '@/features/sessions/use-active-session';
import { useSessionSetup } from '@/features/sessions/use-session-setup';
import { useSessionSummary } from '@/features/sessions/use-session-summary';

type Step = 'focus' | 'habit' | 'prepare' | 'summary';

/**
 * A focus session over the current screen, from its preparation to its summary (flow 16). The
 * session store says which step it is on: closing the dialog leaves the session going, opening it
 * again shows it as it is, and one that ends on its own (its cycles or its block are over) shows
 * its summary. Every step but the first leads to its page.
 */
export function SessionDialog({
  habits,
  onClose,
}: {
  /** The habits the session can count for; with more than one, it asks which. */
  habits: readonly { id: string; title: string }[];
  onClose: () => void;
}) {
  const { t } = useTranslation('sessions');
  const restored = useSessionStore((store) => store.restored);
  const restore = useSessionStore((store) => store.restore);
  const running = useSessionStore((store) => store.active);
  const several = habits.length > 1;
  const [answer, setAnswer] = useState('');
  const [habitId, setHabitId] = useState(several ? '' : (habits[0]?.id ?? ''));
  const [sessionId, setSessionId] = useState(running?.id ?? '');
  // Remembered, so the summary is the one of the session this dialog showed.
  if (running && running.id !== sessionId) setSessionId(running.id);

  useEffect(() => {
    if (!restored) void restore();
  }, [restored, restore]);

  const habitTitle = habits.find((habit) => habit.id === habitId)?.title ?? '';
  const setup = useSessionSetup({ habitId, habitTitle, inDialog: true });
  // A larger one leaves its own buttons in another part of the dialog at 1280 by 720.
  const active = useActiveSession({ size: 'md' });
  const summary = useSessionSummary(sessionId);

  const step: Step = active ? 'focus' : sessionId ? 'summary' : habitId ? 'prepare' : 'habit';
  const steps: readonly Step[] = [
    ...(several ? (['habit'] as const) : []),
    'prepare',
    'focus',
    'summary',
  ];
  const other = running && !habits.some((habit) => habit.id === running.habitId);
  const loading = (
    <SkeletonRegion label={t('dialog.loading')}>
      <Skeleton />
      <Skeleton />
    </SkeletonRegion>
  );

  const pageLink = (to: string) => (
    <Stack direction="horizontal">
      <Link asChild variant="standalone">
        <RouterLink to={to} onClick={onClose}>
          {t('dialog.openPage')}
        </RouterLink>
      </Link>
    </Stack>
  );

  const waiting = setup.ready && restored ? undefined : t('dialog.loading');
  const views: Record<
    Step,
    { banner?: ReactNode; content: ReactNode; action: ReactNode; submit: () => void }
  > = {
    habit: {
      content: (
        <RadioCardGroup
          legend={t('dialog.whichHabit')}
          columns={2}
          value={answer}
          onValueChange={setAnswer}
          options={habits.map((habit) => ({ value: habit.id, label: habit.title }))}
        />
      ),
      action: (
        <Button
          type="submit"
          icon={ChevronRight}
          {...blockedBy(answer ? undefined : t('dialog.pickHabit'))}
        >
          {t('dialog.next')}
        </Button>
      ),
      submit: () => setHabitId(answer),
    },
    prepare: {
      banner: setup.notices,
      content: waiting ? (
        loading
      ) : (
        <>
          {setup.timer}
          {setup.plan}
          {pageLink(`/sessions/setup?habit=${habitId}`)}
        </>
      ),
      action: (
        <Button type="submit" icon={Play} {...(waiting ? blockedBy(waiting) : setup.blocked)}>
          {t('setup.start')}
        </Button>
      ),
      submit: () => {
        if (!waiting && !setup.blocked.disabled) void setup.start();
      },
    },
    focus: {
      banner: (
        <>
          {other ? (
            <Banner tone="info" title={t('reasons.running')} action={null}>
              {t('list.runningBody', { habit: running.habitTitle })}
            </Banner>
          ) : null}
          {active?.notices}
        </>
      ),
      content: (
        <>
          <Stack align="center" gap={3}>
            {active?.timer}
            <Text as="p" variant="bodySm" tone="muted">
              {t('dialog.keepsRunning')}
            </Text>
          </Stack>
          {active?.plan}
          {pageLink('/sessions/active')}
        </>
      ),
      action: (
        <Button type="submit" variant="secondary" icon={Timer}>
          {t('dialog.stay')}
        </Button>
      ),
      submit: onClose,
    },
    summary: {
      content: summary ? (
        <>
          {summary.figures}
          {summary.pending}
          {pageLink(`/sessions/${sessionId}/summary`)}
          {summary.noteField}
        </>
      ) : (
        loading
      ),
      action: (
        <Button type="submit" icon={Check}>
          {t('dialog.done')}
        </Button>
      ),
      submit: () => {
        if (summary?.noteChanged) void summary.saveNote();
        onClose();
      },
    },
  };
  const view = views[step];
  const position = steps.indexOf(step) + 1;
  const covered = step === 'prepare' ? setup.covered : (active?.covered ?? false);

  return createPortal(
    <>
      <StepDialog
        open={!covered}
        title={running?.habitTitle ?? (habitTitle || t('dialog.title'))}
        closeLabel={t('dialog.close')}
        onClose={onClose}
        progress={{
          name: t('dialog.steps'),
          label: t('dialog.progress', {
            step: position,
            total: steps.length,
            name: t(`dialog.names.${step}`),
          }),
          step: position,
          total: steps.length,
        }}
        {...(step === 'prepare' && several
          ? { back: { label: t('dialog.back'), onBack: () => setHabitId('') } }
          : {})}
        banner={view.banner}
        actions={view.action}
        onSubmit={(event) => {
          event.preventDefault();
          if (step !== 'habit' || answer) view.submit();
        }}
      >
        {view.content}
      </StepDialog>
      {step === 'prepare' ? setup.overlays : active?.overlays}
    </>,
    document.body,
  );
}
