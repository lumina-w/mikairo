import {
  Banner,
  KpiCard,
  ListRow,
  ListSection,
  ProgressBar,
  Stack,
  StatusPill,
  Text,
} from '@mikairo/ui';
import { CircleCheck, CircleDashed, CircleX, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { reviewAddress } from '@/features/vision/review-address';
import { ReviewLink } from '@/features/vision/review-link';
import type { Review, ReviewItem } from '@/features/vision/use-review';
import { useVisionText } from '@/features/vision/vision-format';
import { PHONE_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { formatLocalDate } from '@/shared/lib/dates';

/** The first view of the review: how the quarter ended and what was decided for each objective. */
export function ReviewSummary({
  review,
  online,
  onShow,
}: {
  review: Review;
  online: boolean;
  /** Shows the objective of an address of this review. */
  onShow: (address: string) => void;
}) {
  const { t, i18n } = useTranslation('vision');
  const text = useVisionText();
  const phone = useMediaQuery(PHONE_QUERY);
  const locale = i18n.language;
  const editable = review.editable && online;
  const decided = review.objectives.filter((item) => item.decision).length;
  const total = review.objectives.length;
  const date = formatLocalDate(review.closes_on, locale, { day: 'numeric', month: 'long' });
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
    <>
      {!editable ? (
        <Banner tone="info" title={t('review.readOnly')} action={null}>
          {online ? t('review.closed', { date }) : t('review.offline')}
        </Banner>
      ) : decided === total ? (
        <Banner tone="success" title={t('review.done')} action={null}>
          {t('review.doneBody', { date })}
        </Banner>
      ) : null}
      <Stack as="section" gap={2} aria-label={t('review.howItWent')}>
        <Text as="h3" variant="eyebrow" tone="muted">
          {t('review.howItWent')}
        </Text>
        <Stack direction="horizontal" gap={2} wrap={phone}>
          <KpiCard
            icon={CircleCheck}
            iconTone="action"
            fill={!phone}
            label={t('review.reached')}
            locale={locale}
            value={review.reached}
          />
          <KpiCard
            icon={CircleX}
            iconTone="warning"
            fill={!phone}
            label={t('review.missed')}
            locale={locale}
            value={review.missed}
          />
          <KpiCard
            icon={TrendingUp}
            iconTone="action"
            fill={!phone}
            label={t('cover.progressLabel')}
            locale={locale}
            value={review.progress_pct / 100}
            numberFormat={{ style: 'percent', maximumFractionDigits: 0 }}
            delta={t('review.expected', { expected: text.percent(review.expected_pct) })}
          />
        </Stack>
      </Stack>
      <Stack gap={2}>
        <Text as="p" variant="label" aria-hidden="true">
          {t('review.progress', { decided, total })}
        </Text>
        <ProgressBar
          label={t('review.progressLabel')}
          valueText={t('review.progress', { decided, total })}
          value={decided}
          max={total}
        />
      </Stack>
      <ListSection headingLevel="h3" title={t('board.list')}>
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
              {editable ? (
                <ReviewLink
                  to={reviewAddress(review.year, review.quarter, objective.id)}
                  onShow={onShow}
                />
              ) : (
                <Link to={`/vision/objectives/${objective.id}`} />
              )}
            </ListRow>
          );
        })}
      </ListSection>
    </>
  );
}
