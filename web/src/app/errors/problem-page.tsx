import { Button, ErrorTemplate, type ErrorTemplateTone } from '@mikairo/ui';
import {
  CalendarCheck,
  CloudOff,
  Flag,
  Hourglass,
  Lock,
  RefreshCw,
  SearchX,
  Sparkles,
  Timer,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { env } from '@/app/env/env';
import {
  errorKind,
  supportReference,
  waitWords,
  type ErrorKind,
} from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { reportMailto } from '@/shared/lib/support-mail';

type PageKind = Exclude<ErrorKind, 'sessionExpired'>;

/** Each kind's icon, tone and way out; a failure on our side also offers to report it. */
const pages: Record<
  PageKind,
  {
    icon: LucideIcon;
    tone?: ErrorTemplateTone;
    way: 'today' | 'retry' | 'reload' | 'update';
    report?: true;
  }
> = {
  itemGone: { icon: SearchX, way: 'today' },
  forbidden: { icon: Lock, way: 'today' },
  rateLimited: { icon: Hourglass, way: 'retry' },
  server: { icon: TriangleAlert, tone: 'streak', way: 'retry', report: true },
  unavailable: { icon: CloudOff, tone: 'streak', way: 'retry' },
  offline: { icon: WifiOff, way: 'retry' },
  timeout: { icon: Timer, way: 'retry' },
  newVersion: { icon: Sparkles, way: 'update' },
  unexpected: { icon: TriangleAlert, tone: 'streak', way: 'reload', report: true },
};

const wayIcons = { today: CalendarCheck, retry: RefreshCw, reload: RefreshCw, update: RefreshCw };

/**
 * The full page of a failure no screen can recover from, chosen by its kind (16d). It never shows
 * an HTTP status, a code or the raw error: only words, and the API's request id as the support
 * reference when the failure came from the API.
 */
export function ProblemPage({ error }: { error: unknown }) {
  const { t } = useTranslation('errors');
  const navigate = useNavigate();
  const found = errorKind(error);
  const kind: PageKind = found === 'sessionExpired' ? 'unexpected' : found;
  const page = pages[kind];
  const requestId = supportReference(error);
  const wait = isApiError(error) ? error.retryAfterSeconds : undefined;
  const title = t(`pages.${kind}.title`);
  const body =
    kind === 'rateLimited' && wait
      ? t('pages.rateLimited.bodyWait', { wait: waitWords(wait) })
      : t(`pages.${kind}.body`);
  const mailto = page.report ? reportMailto(requestId) : null;
  const WayIcon = wayIcons[page.way];

  return (
    <ErrorTemplate
      icon={page.icon}
      tone={page.tone}
      title={title}
      body={body}
      reference={requestId ? { label: t('supportReference'), value: requestId } : undefined}
      productName={env.appName}
      documentTitle={`${title} · ${env.appName}`}
      mainId="main"
      actions={
        <>
          <Button
            icon={WayIcon}
            fullWidth
            onClick={() =>
              page.way === 'today' ? void navigate('/today') : window.location.reload()
            }
          >
            {t(`actions.${page.way}`)}
          </Button>
          {mailto ? (
            <Button
              variant="secondary"
              icon={Flag}
              fullWidth
              onClick={() => window.location.assign(mailto)}
            >
              {t('actions.report')}
            </Button>
          ) : null}
        </>
      }
    />
  );
}
