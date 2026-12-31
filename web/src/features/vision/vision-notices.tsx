import { Stack } from '@mikairo/ui';
import { useState } from 'react';
import { BalanceBanner } from '@/features/vision/balance-banner';
import { ReviewBanner } from '@/features/vision/review-banner';
import { balanceYearOn, useBalance, type VisionBalance } from '@/features/vision/use-balance';
import { useCurrentReview } from '@/features/vision/use-review';
import type { LocalDate } from '@/shared/lib/dates';

/** Whether a balance still asks for something: a text, or an open objective to carry. */
function isPending({ achieved, dropped, editable, learned, open }: VisionBalance): boolean {
  if (!editable || achieved.length + dropped.length + open.length === 0) return false;
  return !learned || open.some((objective) => !objective.carried_to);
}

/**
 * What the time of the year asks for: the quarterly review (flow 25) and the balance of the year
 * (flow 28), side by side where they fit. It takes no space when there is nothing to do.
 */
export function VisionNotices({ today, online }: { today: LocalDate; online: boolean }) {
  const review = useCurrentReview(online);
  const year = balanceYearOn(today);
  const balance = useBalance(year ?? 0, online && year !== undefined).data;
  const [hidden, setHidden] = useState({ balance: false, review: false });
  const reviewing = review && !hidden.review && review.decided < review.total;
  const closing = balance && !hidden.balance && isPending(balance);
  if (!reviewing && !closing) return null;
  return (
    <Stack direction="horizontal" gap={3} wrap>
      {reviewing ? (
        <ReviewBanner
          review={review}
          onDismiss={() => setHidden((value) => ({ ...value, review: true }))}
        />
      ) : null}
      {closing ? (
        <BalanceBanner
          balance={balance}
          onDismiss={() => setHidden((value) => ({ ...value, balance: true }))}
        />
      ) : null}
    </Stack>
  );
}
