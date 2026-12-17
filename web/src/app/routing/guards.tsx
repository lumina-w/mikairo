import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { needsOnboarding, useMe } from '@/features/account/use-me';
import { isApiError } from '@/shared/api/problem';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { safeNext } from '@/shared/lib/safe-next';

/**
 * Private routes: the cached `/me` opens the app offline; only an explicit
 * 401 sends the user to sign in (frontend architecture: Routes).
 */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.data) return children ?? <Outlet />;
  if (me.isPending) return <PageSkeleton />;
  if (isApiError(me.error) && me.error.status === 401) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  throw me.error;
}

/** Public auth routes redirect to the requested page (or Today) when a session exists. */
export function RequireGuest({ children }: { children?: ReactNode }) {
  const me = useMe();
  const location = useLocation();
  if (me.data) {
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
  if (me.data && needsOnboarding(me.data)) return <Navigate to="/welcome/preferences" replace />;
  return children ?? <Outlet />;
}
