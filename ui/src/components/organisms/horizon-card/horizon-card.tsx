import { CircleAlert, CircleCheck, CircleDashed, Hourglass, type LucideIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Card } from '@/components/atoms/card/card';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';

/** The `result` of a horizon, as the API's `HorizonResult` sends it. */
export type HorizonCardResult = 'approved' | 'dropped' | 'failed' | 'open';

export type HorizonCardHeadingLevel = 2 | 3;

/** The compliance of the horizon (`compliance_pct`); a dropped horizon has none. */
export interface HorizonCardCompliance {
  /** The share of the due occurrences met so far, from 0 to 100. */
  value: number;
  /** The share the horizon needs to be approved, 90 by the 90% rule. */
  threshold: number;
  /**
   * The compliance in words, shown beside the bar and read as its value, such as "84 % of 90 %
   * needed".
   */
  text: string;
}

export interface HorizonCardProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The compliance so far; left out for a dropped horizon, which is never evaluated. */
  compliance?: HorizonCardCompliance;
  /** The dates of the horizon, formatted by the product, such as "1 Dec to 30 Dec". */
  dates: string;
  /** A line under the dates, such as "Day 12 of 30" while open or "Closed on 30 Dec". */
  detail?: string;
  /** The heading level of the title, from its place in the page; 2 by default. */
  headingLevel?: HorizonCardHeadingLevel;
  /**
   * What follows a closed horizon, such as a Banner that offers to archive the habit when the API
   * sets `archive_offered_at`. The app never archives by itself.
   */
  offer?: ReactNode;
  /** The result of the horizon. */
  result: HorizonCardResult;
  /** The result in words, such as "In progress", "Approved", "Failed" or "Dropped". */
  resultLabel: string;
  /** The name of the horizon, such as "30 day horizon" or "Goal horizon". */
  title: string;
}

const resultStyles: Record<
  HorizonCardResult,
  { bar: ProgressBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  approved: { bar: 'success', icon: CircleCheck, tone: 'success' },
  dropped: { bar: 'action', icon: CircleDashed, tone: 'neutral' },
  failed: { bar: 'warning', icon: CircleAlert, tone: 'warning' },
  open: { bar: 'action', icon: Hourglass, tone: 'info' },
};

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

/**
 * The implementation horizon of a habit: its result in a pill, its name and dates, the compliance
 * against the 90% needed on a bar with the threshold marked, and, once it closes approved, the
 * offer the product passes to archive the habit.
 */
export function HorizonCard({
  className,
  compliance,
  dates,
  detail,
  headingLevel = 2,
  offer,
  result,
  resultLabel,
  title,
}: HorizonCardProps) {
  const titleId = useId();
  const { bar, icon, tone } = resultStyles[result];

  return (
    <Card as="section" aria-labelledby={titleId} padding="md" className={className}>
      <div data-result={result} className="flex flex-col gap-4">
        <header className="flex flex-col items-start gap-2">
          <StatusPill icon={icon} tone={tone}>
            {resultLabel}
          </StatusPill>
          <div className="flex flex-col gap-0.5">
            <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="heading3">
              {title}
            </Text>
            <Text variant="bodySm" tone="muted" className="tabular-nums">
              {dates}
            </Text>
            {detail && (
              <Text variant="caption" tone="muted" className="tabular-nums">
                {detail}
              </Text>
            )}
          </div>
        </header>
        {compliance && (
          <div className="flex items-center gap-stack">
            <ProgressBar
              label={title}
              max={100}
              minimum={clamp(compliance.threshold)}
              tone={bar}
              value={clamp(compliance.value)}
              valueText={compliance.text}
            />
            <Text
              as="span"
              variant="bodySm"
              data-part="compliance"
              className="flex-none whitespace-nowrap tabular-nums"
            >
              {compliance.text}
            </Text>
          </div>
        )}
        {offer}
      </div>
    </Card>
  );
}
