import { AppShell as AppShellLayout } from '@mikairo/ui';
import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { markNavigated } from '@/app/routing/route-focus';
import { PageLoader } from '@/app/layout/page-loader';
import { AppBottomNav } from '@/app/layout/app-bottom-nav';
import { AppSideNav } from '@/app/layout/app-side-nav';
import { FormDialogHost } from '@/app/layout/form-dialog-host';
import { Header } from '@/app/layout/header';
import { MilestoneQueue } from '@/app/layout/milestone-queue';
import { SessionRunner, ShellMiniTimer } from '@/app/layout/session-runner';
import { ShellStopwatch } from '@/app/layout/shell-stopwatch';
import { useMiniTimerShown } from '@/app/layout/use-mini-timer-shown';
import { useStopwatchShown } from '@/app/layout/use-stopwatch-shown';
import { ShellAlertBanner } from '@/app/layout/shell-alert-banner';
import { useToasterPlacement } from '@/app/layout/toaster-placement';
import { SessionExpired } from '@/app/layout/session-expired';
import { useSessionExpired } from '@/app/layout/use-session-expired';
import { useSyncEngine } from '@/app/layout/use-sync-engine';
import { UpdatePrompt } from '@/app/layout/update-prompt';
import { useHabitReminders } from '@/app/layout/use-habit-reminders';
import { useRejectedChanges } from '@/app/layout/use-rejected-changes';
import { useReportAlert } from '@/app/layout/use-report-alert';
import { useMe } from '@/features/account/use-me';
import { SensitiveConsentBanner } from '@/features/privacy/sensitive-consent-banner';

/** Signed-in shell container: route focus management plus the library AppShell. */
export function AppShell() {
  const location = useLocation();
  const lastPath = useRef(location.pathname);
  useSyncEngine();
  useRejectedChanges();
  useReportAlert();
  useHabitReminders();
  const navigate = useNavigate();
  const me = useMe();
  const focusTimer = useMiniTimerShown();
  const stopwatchTimer = useStopwatchShown();
  const miniTimer = focusTimer || stopwatchTimer;
  const setToasterPlacement = useToasterPlacement((state) => state.setPlacement);
  const session = useSessionExpired();

  // The one Toaster (app root) sits above the bottom nav here, and above the mini timer too.
  useEffect(() => {
    setToasterPlacement(miniTimer ? 'miniTimer' : 'bottomNav');
    return () => setToasterPlacement('edge');
  }, [miniTimer, setToasterPlacement]);

  // Only a real route change moves focus to the new page heading (safe under StrictMode re-runs).
  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    markNavigated();
  }, [location.pathname]);

  if (session.expired) return <SessionExpired onSignIn={session.signIn} />;

  return (
    <AppShellLayout
      sideNav={
        <AppSideNav
          profile={
            me.data ? { displayName: me.data.display_name, email: me.data.email } : undefined
          }
        />
      }
      header={
        <Header
          onSyncClick={() => void navigate('/settings/sync')}
          miniTimer={
            <>
              <ShellMiniTimer placement="header" />
              <ShellStopwatch placement="header" />
            </>
          }
        />
      }
      bottomNav={<AppBottomNav />}
      miniTimer={
        focusTimer ? (
          <ShellMiniTimer placement="floating" />
        ) : stopwatchTimer ? (
          <ShellStopwatch placement="floating" />
        ) : undefined
      }
      overlays={
        <>
          <FormDialogHost />
          <SessionRunner />
          <UpdatePrompt />
          <MilestoneQueue />
        </>
      }
    >
      <ShellAlertBanner />
      <SensitiveConsentBanner />
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </AppShellLayout>
  );
}
