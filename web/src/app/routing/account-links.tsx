import { Navigate, useLocation, useParams } from 'react-router';

/**
 * Links that mikairo-back writes in its emails and allauth redirects
 * (`HEADLESS_FRONTEND_URLS`, allauth default paths) mapped to the screens of
 * the design routes. The key travels as a query parameter from here on.
 */
export function VerifyEmailLink() {
  const { key = '' } = useParams();
  return <Navigate to={`/verify-email?key=${encodeURIComponent(key)}`} replace />;
}

export function ResetPasswordLink() {
  const { key = '' } = useParams();
  return <Navigate to={`/reset-password?key=${encodeURIComponent(key)}`} replace />;
}

/** Provider errors and a pending provider signup go to the Google return screen, query included. */
export function ProviderLink({ next }: { next?: string }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  if (next && !params.has('next')) params.set('next', next);
  return <Navigate to={`/auth/google?${params.toString()}`} replace />;
}
