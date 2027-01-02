import { Dialog, Stack, Text, toast } from '@mikairo/ui';
import { LogOut, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';
import {
  askToLeave,
  type LeavableTimer,
  releaseNotices,
  useNoticesHeld,
  useTimerLocked,
  useTimerLockStore,
} from '@/app/layout/timer-lock-store';
import { useWallet } from '@/features/gamification/use-wallet';
import { useNow } from '@/features/sessions/use-now';
import { useOnline } from '@/shared/hooks/use-online';

/** Leaving is free before this, as the server counts it. */
const FREE_MS = 60_000;

/**
 * The focus lock of the shell (flows 09 and 16): while a timer registered with `useLockTimer` is
 * open nobody navigates away, the notices wait and every way out without saving asks the same.
 */
export function TimerLock() {
  const locked = useTimerLocked();
  const held = useNoticesHeld();
  const question = useTimerLockStore((store) => store.question);
  useEffect(() => {
    if (!held) releaseNotices();
  }, [held]);
  // Signed out or expired, nobody is left to answer.
  useEffect(() => () => useTimerLockStore.setState({ question: null }), []);
  return (
    <>
      {locked ? <NavigationLock /> : null}
      {question ? (
        <LeaveWarning
          timer={question.timer}
          onLeft={() => {
            question.onLeft?.();
            useTimerLockStore.setState({ question: null });
          }}
          onStay={() => {
            question.onStay?.();
            useTimerLockStore.setState({ question: null });
          }}
        />
      ) : null}
    </>
  );
}

/** Asks before Back or a link. The app's own redirects replace the address and go through. */
function NavigationLock() {
  const blocker = useBlocker(({ historyAction }) => historyAction !== 'REPLACE');
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    askToLeave({ onLeft: () => blocker.proceed(), onStay: () => blocker.reset() });
  }, [blocker]);
  return null;
}

/** What leaving loses, in time and in coins. */
function LeaveWarning({
  timer,
  onLeft,
  onStay,
}: {
  timer: LeavableTimer;
  onLeft: () => void;
  onStay: () => void;
}) {
  const { t } = useTranslation('common');
  const [leaving, setLeaving] = useState(false);
  const online = useOnline();
  const now = useNow(true);
  const coins = useWallet().data?.focus_leave_coins;
  const free = coins === 0 || now - Date.parse(timer.startedAt) < FREE_MS;
  const when = online ? 'now' : 'later';
  const cost = free
    ? t(coins === 0 ? 'timerLock.cost.none' : 'timerLock.cost.free')
    : coins === undefined
      ? t(`timerLock.cost.unknown.${when}`)
      : t(`timerLock.cost.known.${when}`, { count: coins });

  const leave = async () => {
    setLeaving(true);
    try {
      await timer.leave();
    } catch {
      setLeaving(false);
      toast(t('timerLock.failed'), { tone: 'info' });
      return;
    }
    toast(t('timerLock.left'));
    onLeft();
  };

  return createPortal(
    <Dialog
      open
      size="sm"
      title={t('timerLock.title')}
      closeLabel={t('timerLock.close')}
      onClose={onStay}
      actions={[
        { icon: Timer, variant: 'primary', label: t('timerLock.stay'), onSelect: onStay },
        {
          icon: LogOut,
          variant: 'danger',
          label: t('timerLock.leave'),
          onSelect: () => void leave(),
          ...(leaving ? { loadingReason: t('timerLock.leaving') } : {}),
        },
      ]}
    >
      <Stack gap={2}>
        <Text as="p">{t('timerLock.time')}</Text>
        <Text as="p">{cost}</Text>
      </Stack>
    </Dialog>,
    document.body,
  );
}
