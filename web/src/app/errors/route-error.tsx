import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { isRouteErrorResponse, Navigate, useLocation, useRouteError } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { forgetSession, isSignedOut } from '@/features/account/use-me';
import { NotFoundPage } from '@/app/errors/not-found-page';
import { ProblemPage } from '@/app/errors/problem-page';

/** Error boundary of the router (artboard 16d): the sign in for an ended session, else a page per kind. */
export function RouteError() {
  const error = useRouteError();
  const client = useQueryClient();
  const location = useLocation();
  const signedOut = isSignedOut(error);
  const [forgotten, setForgotten] = useState(false);
  useEffect(() => {
    if (signedOut) void forgetSession(client).then(() => setForgotten(true));
  }, [client, signedOut]);
  // A 401 a screen threw means the session is gone, not that the app broke. The cached account
  // goes first, or the sign in would send the person straight back here.
  if (signedOut && !forgotten) return <PageLoader whole />;
  if (signedOut) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  // A route the app does not know; a 404 the API answered is an item that no longer exists.
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;

  return <ProblemPage error={error} />;
}
