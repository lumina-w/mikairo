import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { useMe } from '@/features/account/use-me';
import {
  alertEnabled,
  closeLocalNotification,
  showLocalNotification,
} from '@/features/notifications/local-notifications';
import { useSessionStore } from '@/features/sessions/session-store';
import { useFollowBlock } from '@/features/sessions/use-follow-block';
import { BLOCK_WARNING_MS, useRunningSession } from '@/features/sessions/use-running-session';
import { useMiniTimerShown } from '@/app/layout/use-mini-timer-shown';
import { MiniTimer, toast } from '@mikairo/ui';

/** Apart from the alerts of the phases, so a break does not replace the warning. */
const BLOCK_NOTIFICATION = 'kairo-session-block';

/** On screen the toast is enough; the tag makes each alert of the session replace the last one. */
function notifyIfHidden(habitTitle: string, message: string): void {
  if (document.visibilityState === 'hidden')
    void showLocalNotification(habitTitle, message, 'kairo-session');
}

/**
 * Keeps the session going on every screen: restores it after a reload,
 * announces phase changes and its end (toast, and a local notification when the page is
 * hidden and the account's `notify_focus_phase_end` is on) and closes it as completed when the
 * planned cycles or its block end. With the page hidden, it also warns shortly before the block
 * ends.
 */
export function SessionRunner() {
  const { t } = useTranslation('sessions');
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const restore = useSessionStore((store) => store.restore);
  const restored = useSessionStore((store) => store.restored);
  const end = useSessionStore((store) => store.end);
  const { state, habitTitle, blockEnded, blockLeftMs } = useRunningSession();
  const blockEnd = useSessionStore((store) => store.active?.blockEnd ?? null);
  const warnedEnd = useRef<number | null>(null);
  const endChecked = useFollowBlock();
  const lastPhase = useRef<string | null>(null);
  const me = useMe();
  const phaseAlerts = alertEnabled(me.data, 'notify_focus_phase_end');

  useEffect(() => {
    if (!restored) void restore();
  }, [restored, restore]);

  // However it ends, and on whatever screen, its time reaches the cached Today at once.
  useEffect(
    () =>
      useSessionStore.subscribe((store, before) => {
        const ended = store.active ? undefined : before.active?.id;
        if (!ended) return;
        void closeLocalNotification(BLOCK_NOTIFICATION);
        void import('@/features/today/session-in-today').then((today) =>
          today.addSessionToToday(client, ended),
        );
      }),
    [client],
  );

  // Once per end: a block made longer in the calendar warns again before its new one.
  useEffect(() => {
    if (!phaseAlerts || blockLeftMs === null || blockEnd === warnedEnd.current) return;
    if (blockLeftMs <= 0 || blockLeftMs > BLOCK_WARNING_MS) return;
    if (document.visibilityState !== 'hidden') return;
    warnedEnd.current = blockEnd;
    const minutes = Math.ceil(blockLeftMs / 60_000);
    void showLocalNotification(
      habitTitle,
      t('run.blockEnding', { count: minutes, minutes }),
      BLOCK_NOTIFICATION,
    );
  }, [phaseAlerts, blockLeftMs, blockEnd, habitTitle, t]);

  // Counting stops at the block's end (flow 16, decision 3); a session whose block ended while
  // the app was closed closes on the next open, with the time counted until then. The calendar is
  // read once more before, since the person may have made the block longer.
  useEffect(() => {
    if (!blockEnded || !endChecked) return;
    void end().then((result) => {
      if (!result) return;
      const message = t('blockClosed', { habit: habitTitle });
      toast(message, { tone: 'info' });
      if (phaseAlerts) notifyIfHidden(habitTitle, message);
      if (location.pathname === '/sessions/active')
        void navigate(`/sessions/${result.id}/summary`, { replace: true });
    });
  }, [blockEnded, endChecked, end, habitTitle, location.pathname, navigate, t, phaseAlerts]);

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
        const message = t('done', {
          minutes: Math.round(state.focusedSec / 60),
          habit: habitTitle,
        });
        toast(message);
        if (phaseAlerts) notifyIfHidden(habitTitle, message);
        if (result && location.pathname === '/sessions/active')
          void navigate(`/sessions/${result.id}/summary`, { replace: true });
      });
      return;
    }
    const message =
      state.phase === 'break' ? t('phaseBreak') : t('phaseFocus', { cycle: state.cycle });
    toast(message, { tone: 'info' });
    if (phaseAlerts) notifyIfHidden(habitTitle, message);
  }, [state, end, habitTitle, location.pathname, navigate, t, phaseAlerts]);

  return null;
}

/** Mini timer for the shell: floating above the bottom nav on mobile, inside the header on desktop. */
/** The running focus session on every screen but its own (Focus timer: MiniTimer). */
export function ShellMiniTimer({ placement }: { placement: 'floating' | 'header' }) {
  const { t, i18n } = useTranslation('sessions');
  const { state, habitTitle } = useRunningSession();
  const pause = useSessionStore((store) => store.pause);
  const resume = useSessionStore((store) => store.resume);
  const shown = useMiniTimerShown();
  if (!shown || !state || state.phase === 'done') return null;
  const phase = state.paused
    ? t('run.paused')
    : state.phase === 'focus'
      ? t('run.focus')
      : t('run.break');
  const cycle = t('run.cycle', { cycle: state.cycle, total: state.cycles });
  return (
    <MiniTimer
      asChild
      layout={placement}
      habit={habitTitle}
      phase={state.phase === 'break' ? 'break' : 'focus'}
      phaseLabel={`${phase} · ${cycle}`}
      paused={state.paused}
      time={state.remainingSec}
      rounding="ceil"
      timeLabel={t('run.timerAria', {
        phase,
        minutes: Math.floor(state.remainingSec / 60),
        seconds: state.remainingSec % 60,
        cycle: state.cycle,
        total: state.cycles,
      })}
      locale={i18n.language}
      pauseLabel={t('run.pause')}
      resumeLabel={t('run.resume')}
      onPause={() => void pause()}
      onResume={() => void resume()}
    >
      <Link to="/sessions/active" />
    </MiniTimer>
  );
}
