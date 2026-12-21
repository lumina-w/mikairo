import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Navigate, useLocation, useRouteError } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { forgetSession, isSignedOut } from '@/features/account/use-me';
import { env } from '@/app/env/env';
import { isApiError } from '@/shared/api/problem';
import { errorReference } from '@/shared/lib/error-reference';
import { Button } from '@/shared/ui/atoms/button';
import { ActionLink } from '@/shared/ui/atoms/action-link';
import { ErrorPage } from '@/shared/ui/templates/error-page';
import { NotFoundPage } from '@/app/errors/not-found-page';

/** General error boundary of the router (artboard 16d). Never shows the raw error to the user. */
export function RouteError() {
  const error = useRouteError();
  const { t } = useTranslation('errors');
  const [reference] = useState(errorReference);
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

  const status = isRouteErrorResponse(error)
    ? error.status
    : isApiError(error)
      ? error.status
      : 500;
  if (status === 404) return <NotFoundPage />;

  const mailto = env.supportEmail
    ? `mailto:${env.supportEmail}?subject=${encodeURIComponent(`${env.appName} ${reference}`)}`
    : null;

  return (
    <ErrorPage
      tone="ember"
      code={t('general.code')}
      title={t('general.title')}
      body={t('general.body')}
      reference={t('general.ref', { status, ref: reference })}
      actions={
        <>
          <Button size={48} fullWidth onClick={() => window.location.reload()}>
            {t('general.reload')}
          </Button>
          {mailto ? (
            <ActionLink href={mailto} variant="secondary">
              {t('general.report')}
            </ActionLink>
          ) : null}
        </>
      }
    />
  );
}
