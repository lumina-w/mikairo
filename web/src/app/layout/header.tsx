import type { ReactNode } from 'react';
import { useWallet } from '@/features/gamification/use-wallet';
import { useOnline } from '@/shared/hooks/use-online';
import { useSyncStore } from '@/shared/offline/sync-store';
import { HeaderBar } from '@/shared/ui/organisms/header-bar';
import { useWeekLabel } from './use-week-label';

/** Header container: wires the account, wallet and sync state into the HeaderBar organism. */
export function Header({
  miniTimer,
  onSyncClick,
}: {
  miniTimer?: ReactNode;
  onSyncClick?: () => void;
}) {
  const week = useWeekLabel();
  const wallet = useWallet();
  const online = useOnline();
  const sync = useSyncStore();
  return (
    <HeaderBar
      weekTitle={week?.title}
      weekRange={week?.range}
      coins={wallet.data?.balance ?? 0}
      sync={{ state: sync.state, online, pendingCount: sync.pendingCount }}
      miniTimer={miniTimer}
      onSyncClick={onSyncClick}
    />
  );
}
