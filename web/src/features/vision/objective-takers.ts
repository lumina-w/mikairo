import { isOpen } from '@/features/vision/objective-status';
import type { Objective } from '@/features/vision/use-vision';
import type { VisionPeriod } from '@/features/vision/vision-periods';

/** The objectives that can take a period: in progress, without it and with a deadline that reaches it. */
export const takersOf = (objectives: readonly Objective[], { span, start }: VisionPeriod) =>
  objectives.filter(
    (row) =>
      isOpen(row.status) &&
      row.deadline >= start &&
      !row.checkpoints.some((item) => item.span === span && item.period_start === start),
  );
