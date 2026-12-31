import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  PageTemplate,
  SkeletonRegion,
  Stack,
  Text,
} from '@mikairo/ui';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import {
  Achieved,
  Areas,
  Dropped,
  Learned,
  StillOpen,
  YearFigures,
} from '@/features/vision/balance-sections';
import { CarryDialog } from '@/features/vision/carry-dialog';
import type { OpenedObjective } from '@/features/vision/objective-link';
import { ObjectiveSummaryDialog } from '@/features/vision/objective-summary-dialog';
import {
  type BalanceObjective,
  hasBalance,
  useBalance,
  type VisionBalance,
} from '@/features/vision/use-balance';
import { VisionTrail } from '@/features/vision/vision-trail';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, type LocalDate, todayIn } from '@/shared/lib/dates';

/** The balance in rows of two parts on a computer and one under the other on a phone. */
function Balance({
  balance,
  today,
  online,
}: {
  balance: VisionBalance;
  today: LocalDate;
  online: boolean;
}) {
  const { t, i18n } = useTranslation('vision');
  const [opened, setOpened] = useState<OpenedObjective>();
  const [carrying, setCarrying] = useState<BalanceObjective>();
  const until = formatLocalDate(balance.closes_on, i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const areas = balance.areas.filter((area) => area.active + area.planned + area.achieved > 0);
  // A part alone in its row takes all of it, with its own rows in two columns.
  const paired = areas.length > 0 && balance.open.length > 0;
  const middle = (
    <>
      {areas.length > 0 ? <Areas areas={areas} wide={!paired} /> : null}
      {balance.open.length > 0 ? (
        <StillOpen
          balance={balance}
          wide={!paired}
          blocked={online ? undefined : t('offlineReason')}
          onCarry={setCarrying}
          onOpen={setOpened}
        />
      ) : null}
    </>
  );
  return (
    <Stack gap={6}>
      {!online || !balance.editable ? (
        <Banner tone="info" title={t('review.readOnly')} dismissLabel={t('dismiss')} action={null}>
          {online ? t('balance.closed', { date: until }) : t('balance.offline')}
        </Banner>
      ) : (
        <Text tone="muted">
          {t(balance.final ? 'balance.until' : 'balance.moving', { date: until })}
        </Text>
      )}
      <Stack gap={6} columns={2}>
        <YearFigures balance={balance} />
        <Learned balance={balance} online={online} />
      </Stack>
      {paired ? (
        <Stack gap={6} columns={2}>
          {middle}
        </Stack>
      ) : (
        middle
      )}
      <Achieved objectives={balance.achieved} onOpen={setOpened} />
      {balance.dropped.length > 0 ? (
        <Dropped objectives={balance.dropped} onOpen={setOpened} />
      ) : null}
      {opened ? (
        <ObjectiveSummaryDialog
          objectiveId={opened.id}
          title={opened.title}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
      {carrying ? (
        <CarryDialog
          objective={carrying}
          year={balance.year + 1}
          today={today}
          onClose={() => setCarrying(undefined)}
        />
      ) : null}
    </Stack>
  );
}

/**
 * `/vision/:year/balance` (flow 28, step 8): what the year leaves, what the user learned and the
 * open objectives to take to the next one. Written from 1 December to 31 March, read afterwards.
 */
export function BalancePage() {
  // The summary uses the last two: loaded late, they would blank the page as it opens.
  const { t } = useTranslation(['vision', 'common', 'habitForm', 'today']);
  const params = useParams();
  const navigate = useNavigate();
  const me = useMe();
  const online = useOnline();
  const year = Number(params.year);
  const valid = /^\d{4}$/.test(params.year ?? '');
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const ready = Boolean(me.data);
  const started = valid && hasBalance(year, today);
  const { data, error, refetch } = useBalance(year, online && ready && started);
  if (!valid) return <Navigate to="/vision" replace />;

  let body;
  if (data) body = <Balance balance={data} today={today} online={online} />;
  else if (ready && (!started || data === null))
    body = (
      <EmptyState
        illustration="empty-dashboard"
        title={t(started ? 'balance.nothing' : 'balance.notYet')}
        action={
          <Button type="button" icon={ArrowRight} onClick={() => void navigate('/vision')}>
            {t('review.toVision')}
          </Button>
        }
      >
        {t(started ? 'balance.nothingBody' : 'balance.notYetBody')}
      </EmptyState>
    );
  else if (error || (ready && !online))
    body = (
      <Banner
        tone={error ? 'error' : 'info'}
        title={t('balance.failed')}
        dismissLabel={t('dismiss')}
        action={
          online ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => void refetch()}
            >
              {t('retry')}
            </Button>
          ) : null
        }
      >
        {error ? describeError(error) : t('offlineReason')}
      </Banner>
    );
  else
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );

  const title = t('balance.title', { year });
  return (
    <PageTemplate
      title={title}
      documentTitle={t('common:pageTitle', { page: title })}
      breadcrumb={
        <VisionTrail year={year} steps={[{ label: title, to: `/vision/${year}/balance` }]} />
      }
    >
      {body}
    </PageTemplate>
  );
}
