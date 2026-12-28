import {
  Banner,
  Button,
  EmptyState,
  HabitCardSkeleton,
  ListRow,
  ListSection,
  PageTemplate,
  ProgressBar,
  SkeletonRegion,
  Stack,
  StatusPill,
  Text,
} from '@mikairo/ui';
import { ArrowRight, CircleCheck, CircleDashed, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import { ReviewStep } from '@/features/vision/review-step';
import { type Review, type ReviewItem, useReview } from '@/features/vision/use-review';
import { useVisionText } from '@/features/vision/vision-format';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { useOnline } from '@/shared/hooks/use-online';
import { formatLocalDate, todayIn, type WeekStartDay } from '@/shared/lib/dates';

/** How the quarter ended and each objective with what was decided. */
function ReviewSummary({ review, onOpen }: { review: Review; onOpen: (id: string) => void }) {
  const { t } = useTranslation('vision');
  const text = useVisionText();
  const next = review.objectives.find((item) => !item.decision);
  const decided = review.objectives.filter((item) => item.decision).length;
  const total = review.objectives.length;
  const resultOf = (item: ReviewItem) =>
    item.checkpoints
      .map(({ checkpoint, result }) =>
        t('review.result', {
          period: text.checkpointName(checkpoint),
          result: t(`checkpoint.state.${result === 'pending' ? 'open' : result}`),
        }),
      )
      .join('. ') || t('review.noCheckpointShort');
  return (
    <Stack gap={6}>
      <Stack gap={3}>
        <Text as="p" variant="label" aria-hidden="true">
          {t('review.progress', { decided, total })}
        </Text>
        <ProgressBar
          label={t('review.progressLabel')}
          valueText={t('review.progress', { decided, total })}
          value={decided}
          max={total}
        />
        {review.editable && next ? (
          <Stack direction="horizontal">
            <Button type="button" icon={ArrowRight} onClick={() => onOpen(next.objective.id)}>
              {t(decided > 0 ? 'review.continue' : 'review.start')}
            </Button>
          </Stack>
        ) : null}
      </Stack>
      <ListSection title={t('review.howItWent')}>
        <ListRow
          as="li"
          divider
          title={t('review.reached')}
          description={t('review.checkpoints', { count: review.reached })}
        />
        <ListRow
          as="li"
          divider
          title={t('review.missed')}
          description={t('review.checkpoints', { count: review.missed })}
        />
        <ListRow
          as="li"
          divider
          title={t('cover.progressLabel')}
          description={t('card.pace', {
            progress: text.percent(review.progress_pct),
            expected: text.percent(review.expected_pct),
          })}
        />
      </ListSection>
      <ListSection title={t('board.list')}>
        {review.objectives.map((item) => {
          const { objective, decision } = item;
          return (
            <ListRow
              key={objective.id}
              as="li"
              divider
              title={objective.title}
              description={
                decision?.note
                  ? t('review.withNote', { result: resultOf(item), note: decision.note })
                  : resultOf(item)
              }
              trailing={
                <StatusPill
                  icon={decision ? CircleCheck : CircleDashed}
                  tone={decision ? 'success' : 'neutral'}
                >
                  {t(decision ? `review.decided.${decision.decision}` : 'review.undecided')}
                </StatusPill>
              }
              control="chevron"
              asChild
            >
              <Link
                to={
                  review.editable
                    ? `?objective=${objective.id}`
                    : `/vision/objectives/${objective.id}`
                }
              />
            </ListRow>
          );
        })}
      </ListSection>
    </Stack>
  );
}

/**
 * `/vision/review/:year/:quarter` (flow 25): the quarterly review. A summary, then one objective at
 * a time (`?objective=`), the ones that did not reach their checkpoint first. Each decision is
 * saved on its own; once its time is over, or without a connection, it can only be read.
 */
export function ReviewPage() {
  const { t, i18n } = useTranslation(['vision', 'common']);
  const params = useParams();
  const [search, setSearch] = useSearchParams();
  const navigate = useNavigate();
  const me = useMe();
  const online = useOnline();
  const text = useVisionText();
  const year = Number(params.year);
  const quarter = Number(params.quarter);
  const valid = /^\d{4}$/.test(params.year ?? '') && /^[1-4]$/.test(params.quarter ?? '');
  const today = todayIn(me.data?.timezone ?? 'UTC');
  const review = useReview(
    year,
    quarter,
    today,
    (me.data?.week_start_day ?? 0) as WeekStartDay,
    online && valid && Boolean(me.data),
  );
  if (!valid) return <Navigate to="/vision" replace />;

  const { data, error } = review;
  const editable = Boolean(data?.editable) && online;
  const items = data?.objectives ?? [];
  const position = editable
    ? items.findIndex((item) => item.objective.id === search.get('objective'))
    : -1;
  const item = items[position];
  const open = (id: string | undefined) => {
    setSearch(id ? { objective: id } : {});
    window.scrollTo({ top: 0 });
  };
  /** The next objective without a decision after this one, going round once. */
  const after = () =>
    [...items.slice(position + 1), ...items.slice(0, position)].find((row) => !row.decision)
      ?.objective.id;
  const day = (date: string) =>
    formatLocalDate(date, i18n.language, { day: 'numeric', month: 'long' });

  let body;
  if (data && items.length > 0)
    body = (
      <Stack gap={5}>
        {!editable ? (
          <Banner
            tone="info"
            title={t('review.readOnly')}
            dismissLabel={t('dismiss')}
            action={null}
          >
            {online ? t('review.closed', { date: day(data.closes_on) }) : t('review.offline')}
          </Banner>
        ) : !item && items.every((row) => row.decision) ? (
          <Banner tone="success" title={t('review.done')} dismissLabel={t('dismiss')} action={null}>
            {t('review.doneBody', { date: day(data.closes_on) })}
          </Banner>
        ) : null}
        {item ? (
          <ReviewStep
            key={item.objective.id}
            review={data}
            item={item}
            today={today}
            onSaved={() => open(after())}
            onSkip={() => open(items[position + 1]?.objective.id)}
            onBack={() => open(undefined)}
          />
        ) : (
          <ReviewSummary review={{ ...data, editable }} onOpen={open} />
        )}
      </Stack>
    );
  else if (data || data === null || (isApiError(error) && [404, 422].includes(error.status)))
    body = (
      <EmptyState
        illustration="empty-dashboard"
        title={t('review.nothing')}
        action={
          <Button type="button" icon={ArrowRight} onClick={() => void navigate('/vision')}>
            {t('review.toVision')}
          </Button>
        }
      >
        {isApiError(error) && error.code === 'review_not_open'
          ? t('errors.review_not_open')
          : t('review.nothingBody')}
      </EmptyState>
    );
  else if (error)
    body = (
      <Banner
        tone="error"
        title={t('review.failed')}
        dismissLabel={t('dismiss')}
        action={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => void review.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {describeError(error)}
      </Banner>
    );
  else
    body = (
      <SkeletonRegion label={t('loading')}>
        <HabitCardSkeleton />
      </SkeletonRegion>
    );

  const title = t('review.title');
  return (
    <PageTemplate
      title={title}
      documentTitle={t('common:pageTitle', { page: title })}
      description={
        item
          ? t('review.step', { step: position + 1, total: items.length })
          : t('review.period', {
              period: text.periodName({ span: 'quarter', number: quarter }),
              year,
            })
      }
      wrapActions
      actions={
        <Button type="button" variant="ghost" onClick={() => void navigate(`/vision?year=${year}`)}>
          {t('detail.back')}
        </Button>
      }
    >
      {body}
    </PageTemplate>
  );
}
