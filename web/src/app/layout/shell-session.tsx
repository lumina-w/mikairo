import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { askToLeave, useLockTimer, useTimerLockStore } from '@/app/layout/timer-lock-store';
import { type ActiveSession, useSessionStore } from '@/features/sessions/session-store';
import { useTimerDialog } from '@/features/today/timer-dialog';
import { i18n } from '@/shared/i18n/i18n';

const SessionDialog = lazy(async () => {
  const [module] = await Promise.all([
    import('@/features/sessions/session-dialog'),
    i18n.loadNamespaces(['sessions', 'habitDetail', 'stopwatch']),
  ]);
  return { default: module.SessionDialog };
});

/**
 * The dialog of a focus session (flow 16), for every screen: a block asks for it before it starts,
 * and a session started on this device keeps it open and the app locked, also after a reload. It is
 * one dialog through both and through the summary, which stays, unlocked, until the person closes
 * it. A session left without saving has no summary. Its code and strings load only with it.
 */
export function ShellSession() {
  const active = useSessionStore((store) => store.active);
  const restored = useSessionStore((store) => store.restored);
  const left = useSessionStore((store) => store.left);
  const target = useTimerDialog((store) => store.target);
  const [last, setLast] = useState<ActiveSession | null>(null);
  // Remembered, so the summary of a session that ends on its own still has its habit.
  if (active && active.id !== last?.id) setLast(active);

  const close = () => {
    setLast(null);
    if (useTimerDialog.getState().target?.kind === 'session') useTimerDialog.getState().close();
  };
  useLockTimer({
    open: restored ? active !== null : undefined,
    startedAt: active ? new Date(active.startedAt).toISOString() : undefined,
    leave: async () => {
      await useSessionStore.getState().leave();
      close();
    },
  });

  const wasLeft = !active && last !== null && last.id === left;
  // It ended on its own while the person was asked: it is saved, so there is nothing to answer.
  const saved = !active && last !== null && !wasLeft;
  useEffect(() => {
    const { question } = useTimerLockStore.getState();
    if (!saved || !question?.locks) return;
    question.onStay?.();
    useTimerLockStore.setState({ question: null });
  }, [saved]);

  const running = active ?? last;
  const habits =
    target?.kind === 'session'
      ? target.habits
      : running
        ? [{ id: running.habitId, title: running.habitTitle }]
        : undefined;
  const shown = habits !== undefined && !wasLeft;
  const wasShown = useRef(false);
  // The dialog steps aside for a sheet and forgets where the focus was. After a reload nothing
  // opened it, so the focus goes to the page.
  useEffect(() => {
    if (wasShown.current && !shown) {
      const { opener } = useTimerDialog.getState();
      (opener?.isConnected ? opener : document.getElementById('main'))?.focus();
    }
    wasShown.current = shown;
  }, [shown]);

  if (!shown) return null;
  return (
    <Suspense fallback={null}>
      <SessionDialog habits={habits} onClose={close} onLeave={() => askToLeave()} />
    </Suspense>
  );
}
