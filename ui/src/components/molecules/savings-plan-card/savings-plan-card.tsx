import {
  CalendarClock,
  CalendarX2,
  CircleCheck,
  CircleDot,
  Clock,
  type LucideIcon,
  TrendingUp,
} from 'lucide-react';
import { cloneElement, type ReactElement, type ReactNode } from 'react';
import { Card } from '@/components/atoms/card/card';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type SavingsPlanCardElement = 'div' | 'li';
export type SavingsPlanCardHeadingLevel = 2 | 3;

/** How the plan goes today, as the API's `SavingsState` sends it. */
export type SavingsPlanCardState =
  'ahead' | 'behind' | 'complete' | 'not_started' | 'on_time' | 'overdue';

export interface SavingsPlanCardProps {
  /** An action of the plan under its figures, such as a small Button that records a contribution. */
  action?: ReactNode;
  /** `li` inside a list (`ul`) of plans, `div` elsewhere. */
  as?: SavingsPlanCardElement;
  /** Extra classes for layout, such as a margin; never to restyle the card. */
  className?: string;
  /** What the current period asks for or already has, in words, such as "This month: $200,000". */
  contribution?: string;
  /** What is saved of the total, in words, such as "$500,000 of $2,400,000". */
  figure: string;
  /** The heading level of the name, from its place in the page; 3 by default. */
  headingLevel?: SavingsPlanCardHeadingLevel;
  /** The router link or the anchor that opens the plan; it takes the name as its text. */
  link: ReactElement<{ className?: string; children?: string }>;
  /** The name of the plan, as the person wrote it. */
  name: string;
  /** One more line, such as "At this pace, ready on 15 December". */
  note?: string;
  /** How much of the total is saved, from 0 to 100. */
  progress: number;
  /** How the plan goes today; it sets the icon and the colour of the pill and of the bar. */
  state: SavingsPlanCardState;
  /** The state in words, with its amount when it has one, such as "$300,000 ahead". */
  stateLabel: string;
}

const states: Record<
  SavingsPlanCardState,
  { bar: ProgressBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  ahead: { bar: 'success', icon: TrendingUp, tone: 'success' },
  behind: { bar: 'warning', icon: Clock, tone: 'warning' },
  complete: { bar: 'success', icon: CircleCheck, tone: 'success' },
  not_started: { bar: 'action', icon: CalendarClock, tone: 'neutral' },
  on_time: { bar: 'action', icon: CircleDot, tone: 'info' },
  overdue: { bar: 'warning', icon: CalendarX2, tone: 'warning' },
};

const clamp = (value: number) => (Number.isFinite(value) ? Math.min(Math.max(value, 0), 100) : 0);

/**
 * A savings plan: its name, what is saved of the total, what the current period asks for and how
 * it goes. The whole card opens the plan through one link; its action stays apart.
 */
export function SavingsPlanCard({
  action,
  as = 'div',
  className,
  contribution,
  figure,
  headingLevel = 3,
  link,
  name,
  note,
  progress,
  state,
  stateLabel,
}: SavingsPlanCardProps) {
  const { bar, icon, tone } = states[state];
  return (
    <Card
      as={as}
      padding="sm"
      className={cn(
        'relative min-w-0 list-none transition-control focus-within:border-action hover:border-action',
        className,
      )}
    >
      <div data-state={state} className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Text as={`h${headingLevel}`} variant="title" className="min-w-0 break-words">
            {cloneElement(link, {
              // The link covers the card, so all of it opens the plan.
              className:
                'text-fg no-underline after:absolute after:inset-0 after:content-[""] hover:text-fg',
              children: name,
            })}
          </Text>
          <StatusPill icon={icon} tone={tone}>
            {stateLabel}
          </StatusPill>
        </div>
        <Text as="span" variant="bodySm" className="tabular-nums" data-part="figure">
          {figure}
        </Text>
        <ProgressBar
          label={name}
          value={clamp(progress)}
          max={100}
          size="sm"
          tone={bar}
          valueText={figure}
        />
        {contribution && (
          <Text as="span" variant="bodySm" className="tabular-nums">
            {contribution}
          </Text>
        )}
        {note && (
          <Text as="span" variant="caption" tone="muted">
            {note}
          </Text>
        )}
        {/* Above the link that covers the card. */}
        {action && <div className="relative flex self-start">{action}</div>}
      </div>
    </Card>
  );
}
