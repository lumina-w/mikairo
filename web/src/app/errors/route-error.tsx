import { Button, ErrorTemplate } from '@mikairo/ui';
import { useQueryClient } from '@tanstack/react-query';
import { Flag, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, Navigate, useLocation, useRouteError } from 'react-router';
import { PageLoader } from '@/app/layout/page-loader';
import { forgetSession, isSignedOut } from '@/features/account/use-me';
import { env } from '@/app/env/env';
import { isApiError } from '@/shared/api/problem';
import { errorReference } from '@/shared/lib/error-reference';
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
    <ErrorTemplate
      tone="streak"
      code={t('general.code')}
      title={t('general.title')}
      body={t('general.body')}
      reference={t('general.ref', { status, ref: reference })}
      productName={env.appName}
      documentTitle={`${t('general.title')} · ${env.appName}`}
      mainId="main"
      actions={
        <>
          <Button icon={RefreshCw} fullWidth onClick={() => window.location.reload()}>
            {t('general.reload')}
          </Button>
          {mailto ? (
            <Button
              variant="secondary"
              icon={Flag}
              fullWidth
              onClick={() => window.location.assign(mailto)}
            >
              {t('general.report')}
            </Button>
          ) : null}
        </>
      }
    />
  );
}
