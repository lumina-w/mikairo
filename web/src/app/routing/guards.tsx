import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { forgetSession, isSignedOut, needsOnboarding, useMe } from '@/features/account/use-me';
import { PageLoader } from '@/app/layout/page-loader';
import { useAccountPreferences } from '@/app/layout/use-account-preferences';
import { safeNext } from '@/shared/lib/safe-next';

/**
 * Private routes: the cached `/me` opens the app offline; only an explicit
 * 401 sends the user to sign in (frontend architecture: Routes). The account's language and theme
 * apply from here, so the screens outside the shell (onboarding, policy renewal) follow them too.
 */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  const client = useQueryClient();
  const signedOut = isSignedOut(me.error);
  useAccountPreferences();
  const stale = signedOut && me.data !== undefined;
  useEffect(() => {
    if (stale) void forgetSession(client);
  }, [client, stale]);
  if (signedOut) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (me.data) return children ?? <Outlet />;
  if (me.isPending) return <PageLoader whole />;
  throw me.error;
}

/** Public auth routes redirect to the requested page (or Today) when a session exists. */
export function RequireGuest({ children }: { children?: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  const client = useQueryClient();
  const stale = isSignedOut(me.error) && me.data !== undefined;
  useEffect(() => {
    if (stale) void forgetSession(client);
  }, [client, stale]);
  // A stale account being checked again may be signed out already: stay until the answer.
  const checking = me.isStale && me.isFetching;
  if (me.data && !isSignedOut(me.error) && !checking) {
    const next = new URLSearchParams(location.search).get('next');
    return <Navigate to={safeNext(next ?? '/today')} replace />;
  }
  return children ?? <Outlet />;
}

/**
 * App routes for a signed-in user: an account that has not finished the
 * onboarding (`onboarding_completed_at` null) is sent to its first step
 * (design decision 2). Used inside RequireAuth, so `/me` is known here.
 */
export function RequireOnboarded({ children }: { children?: ReactNode }) {
  const me = useMe();
  if (me.data && needsOnboarding(me.data)) return <Navigate to="/welcome" replace />;
  return children ?? <Outlet />;
}
