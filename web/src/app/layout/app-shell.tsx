import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { markNavigated } from '@/app/routing/route-focus';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { BottomNav } from '@/shared/ui/organisms/bottom-nav';
import { SideNav } from '@/shared/ui/organisms/side-nav';
import { ToastRegion } from '@/shared/ui/organisms/toast-region';
import { AppShellTemplate } from '@/shared/ui/templates/app-shell-template';
import { Header } from './header';
import { MilestoneQueue } from './milestone-queue';
import { SessionRunner, ShellMiniTimer } from './session-runner';
import { SessionExpired } from './session-expired';
import { SyncSheet } from './sync-sheet';
import { useSyncEngine } from './use-sync-engine';
import { UpdatePrompt } from './update-prompt';
import { useAccountPreferences } from './use-account-preferences';
import { useWeeklyReportAlert } from './use-weekly-report-alert';
import { useMe } from '@/features/account/use-me';

/** Signed-in shell container: route focus management plus the AppShell template. */
export function AppShell() {
  const location = useLocation();
  const lastPath = useRef(location.pathname);
  useAccountPreferences();
  useSyncEngine();
  useWeeklyReportAlert();
  const [syncOpen, setSyncOpen] = useState(false);
  const me = useMe();

  // Only a real route change moves focus to the new page heading (safe under StrictMode re-runs).
  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    markNavigated();
  }, [location.pathname]);

  return (
    <AppShellTemplate
      sideNav={
        <SideNav
          profile={
            me.data ? { displayName: me.data.display_name, email: me.data.email } : undefined
          }
        />
      }
      header={
        <Header
          onSyncClick={() => setSyncOpen(true)}
          miniTimer={<ShellMiniTimer placement="header" />}
        />
      }
      bottomNav={<BottomNav />}
      overlays={
        <>
          <SessionRunner />
          <ShellMiniTimer placement="floating" />
          <ToastRegion />
          <UpdatePrompt />
          <SyncSheet open={syncOpen} onClose={() => setSyncOpen(false)} />
          <MilestoneQueue />
          <SessionExpired />
        </>
      }
    >
      <Suspense fallback={<PageSkeleton />}>
        <Outlet />
      </Suspense>
    </AppShellTemplate>
  );
}
