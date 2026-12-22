import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { alertEnabled, showLocalNotification } from '@/features/notifications/local-notifications';
import { useSessionStore } from '@/features/sessions/session-store';
import { useRunningSession } from '@/features/sessions/use-running-session';
import { MiniTimer } from '@/shared/ui/organisms/mini-timer';
import { useMiniTimerShown } from '@/app/layout/use-mini-timer-shown';
import { toast } from '@mikairo/ui';

/**
 * Keeps the session going on every screen: restores it after a reload,
 * announces phase changes (toast, and a local notification when the page is
 * hidden and the account's `notify_focus_phase_end` is on) and closes it as completed when the planned
 * cycles end.
 */
export function SessionRunner() {
  const { t } = useTranslation('sessions');
  const navigate = useNavigate();
  const location = useLocation();
  const restore = useSessionStore((store) => store.restore);
  const restored = useSessionStore((store) => store.restored);
  const end = useSessionStore((store) => store.end);
  const { state, habitTitle } = useRunningSession();
  const lastPhase = useRef<string | null>(null);
  const me = useMe();
  const phaseAlerts = alertEnabled(me.data, 'notify_focus_phase_end');

  useEffect(() => {
    if (!restored) void restore();
  }, [restored, restore]);

  useEffect(() => {
    if (!state) {
      lastPhase.current = null;
      return;
    }
    const key = `${state.phase}:${state.cycle}`;
    const previous = lastPhase.current;
    lastPhase.current = key;
    if (previous === null || previous === key) return;
    if (state.phase === 'done') {
      void end().then((result) => {
        toast(t('done', { minutes: Math.round(state.focusedSec / 60), habit: habitTitle }));
        if (result && location.pathname === '/sessions/active')
          void navigate(`/sessions/${result.id}/summary`, { replace: true });
      });
      return;
    }
    const message =
      state.phase === 'break' ? t('phaseBreak') : t('phaseFocus', { cycle: state.cycle });
    toast(message, { tone: 'info' });
    if (phaseAlerts && document.visibilityState === 'hidden')
      void showLocalNotification(habitTitle, message, 'kairo-session');
  }, [state, end, habitTitle, location.pathname, navigate, t, phaseAlerts]);

  return null;
}

/** Mini timer for the shell: floating above the bottom nav on mobile, inside the header on desktop. */
export function ShellMiniTimer({ placement }: { placement: 'floating' | 'header' }) {
  const { state, habitTitle } = useRunningSession();
  const pause = useSessionStore((store) => store.pause);
  const resume = useSessionStore((store) => store.resume);
  const shown = useMiniTimerShown();
  if (!shown || !state || state.phase === 'done') return null;
  return (
    <MiniTimer
      placement={placement}
      habitTitle={habitTitle}
      phase={state.phase}
      paused={state.paused}
      remainingSec={state.remainingSec}
      cycle={state.cycle}
      cycles={state.cycles}
      onTogglePause={() => void (state.paused ? resume() : pause())}
    />
  );
}
