import {
  CircleCheck,
  CircleX,
  Coins,
  Flame,
  Hourglass,
  ListChecks,
  type LucideIcon,
  Percent,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Card } from '@/components/atoms/card/card';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { KpiCard } from '@/components/molecules/kpi-card/kpi-card';
import { InfoPopover, type InfoPopoverProps } from '@/lib/info-popover';
import { MarkedBar, type MarkedBarTone } from '@/lib/marked-bar';

/** The group's result by the R29 rule, as the API's `GroupResult.result`. */
export type GroupResultCardResult = 'approved' | 'approved_target' | 'failed';

/** Whether the period is over, so a group under its minimum can no longer reach it. */
export type GroupResultCardPeriod = 'closed' | 'open';

export type GroupResultCardHeadingLevel = 2 | 3;

export interface GroupResultCardProps {
  /** What the average percentage measures, such as "Average"; it is information only. */
  averageLabel: string;
  /** A line under the average, such as "Of the habits' percentages". */
  averageDetail?: string;
  /** Explains how the average is worked out: an info button in its figure opens it. */
  averageInfo?: InfoPopoverProps;
  /** The average of the habits' compliance percentages (`average_pct`), from 0 to 100. */
  averagePct: number;
  /** The longest streak of the group's habits in the period (`best_streak`), in days. */
  bestStreak: number;
  /** A line under the best streak, such as the habit that holds it. */
  bestStreakDetail?: string;
  /** What the best streak measures, such as "Best streak". */
  bestStreakLabel: string;
  /** Extra content under the figures, such as a Banner for habits not evaluated. */
  children?: ReactNode;
  /** Extra classes for layout, such as a width or a margin; never to restyle the card. */
  className?: string;
  /** The coins the group's habits earned in the period (`coins`); it may be negative. */
  coins: number;
  /** A line under the coins, such as "Freezes excluded". */
  coinsDetail?: string;
  /** What the coins figure counts, such as "Coins earned". */
  coinsLabel: string;
  /**
   * A line under the compliance, from the pooled occurrences, such as "27 of 30 due, 27 required"
   * (`met`, `due`, `required`, `at_target`).
   */
  complianceDetail?: string;
  /** Explains how the compliance is worked out: an info button in its figure opens it. */
  complianceInfo?: InfoPopoverProps;
  /** What the compliance measures, such as "Compliance". */
  complianceLabel: string;
  /** The share of the due occurrences met (`compliance_pct`), from 0 to 100. */
  compliancePct: number;
  /** One sentence under the title, such as the period or the filters that form the group. */
  description?: string;
  /** A line under the freezes, such as "2 left". */
  freezesDetail?: string;
  /** What the freezes figure counts, such as "Freezes used". */
  freezesLabel: string;
  /** The streak freezes applied in the period (`freezes_used`). */
  freezesUsed: number;
  /** The habits of the group that were approved (`habits_approved`). */
  habitsApproved: number;
  /**
   * A line under the habits approved, such as "Of 6, 1 not evaluated" (`habits`,
   * `habits_not_evaluated`).
   */
  habitsDetail?: string;
  /** What the habits figure counts, such as "Habits approved". */
  habitsLabel: string;
  /** The level of the title, `2` on its own page or `3` inside a section; `2` by default. */
  headingLevel?: GroupResultCardHeadingLevel;
  /** The BCP 47 locale of the figures, such as `es-CO`. */
  locale: string;
  /**
   * The compliance the group needs, from 0 to 100, such as 90: the compliance also shows as a bar in
   * the colour of the result, with a mark there. Say it in words in `complianceDetail`, since the bar
   * is hidden from assistive technology.
   */
  minimumPct?: number;
  /**
   * `open` while the period runs: a group still under its minimum is `warning`, not `danger`, and
   * `resultLabel` says so in words, such as "In progress". `closed` by default.
   */
  period?: GroupResultCardPeriod;
  /** The group's result. */
  result: GroupResultCardResult;
  /** Explains what each result means: an info button beside the result opens it. */
  resultInfo?: InfoPopoverProps;
  /** The result in words, such as "Approved at target", "Approved" or "Failed". */
  resultLabel: string;
  /** What the group is, such as "All habits" or "Health, build"; it names the card. */
  title: string;
}

const resultStyles: Record<
  GroupResultCardResult | 'pending',
  { bar: MarkedBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  approved: { bar: 'success', icon: CircleCheck, tone: 'success' },
  approved_target: { bar: 'achievement', icon: Trophy, tone: 'gold' },
  failed: { bar: 'danger', icon: CircleX, tone: 'danger' },
  pending: { bar: 'warning', icon: Hourglass, tone: 'warning' },
};

const percentFormat: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };
const dayFormat: Intl.NumberFormatOptions = { style: 'unit', unit: 'day', unitDisplay: 'long' };

const count = (value: number) => (Number.isFinite(value) ? Math.max(value, 0) : 0);

/**
 * The result of a group of habits in a report, such as the summary of the current filter: the
 * result by pooled occurrences (R29) in a pill, then a grid of KpiCards with the compliance, the
 * average of the habits' percentages, the habits approved, the best streak, the freezes used and
 * the coins earned. It is information only: a group pays no coins and changes no habit, so the
 * card has no actions, and only its optional info buttons take the focus.
 */
export function GroupResultCard({
  averageDetail,
  averageInfo,
  averageLabel,
  averagePct,
  bestStreak,
  bestStreakDetail,
  bestStreakLabel,
  children,
  className,
  coins,
  coinsDetail,
  coinsLabel,
  complianceDetail,
  complianceInfo,
  complianceLabel,
  compliancePct,
  description,
  freezesDetail,
  freezesLabel,
  freezesUsed,
  habitsApproved,
  habitsDetail,
  habitsLabel,
  headingLevel = 2,
  locale,
  minimumPct,
  period = 'closed',
  result,
  resultInfo,
  resultLabel,
  title,
}: GroupResultCardProps) {
  const titleId = useId();
  const { bar, icon, tone } =
    resultStyles[result === 'failed' && period === 'open' ? 'pending' : result];

  return (
    <Card as="section" aria-labelledby={titleId} padding="md" className={className}>
      <div data-result={result} className="flex flex-col gap-4">
        <header className="flex flex-col items-start gap-2">
          <div className="flex items-center gap-1">
            <StatusPill icon={icon} tone={tone}>
              {resultLabel}
            </StatusPill>
            {resultInfo && <InfoPopover {...resultInfo} />}
          </div>
          <Text as={headingLevel === 2 ? 'h2' : 'h3'} id={titleId} variant="heading3">
            {title}
          </Text>
          {description && (
            <Text variant="bodySm" tone="muted">
              {description}
            </Text>
          )}
        </header>
        {minimumPct !== undefined && (
          <MarkedBar
            aria-hidden="true"
            data-part="compliance-bar"
            mark={minimumPct}
            tone={bar}
            value={count(compliancePct)}
          />
        )}
        <div className="@container">
          <div data-part="figures" className="grid grid-cols-2 gap-3 @lg:grid-cols-3">
            <KpiCard
              icon={Target}
              iconTone="action"
              info={complianceInfo}
              label={complianceLabel}
              locale={locale}
              numberFormat={percentFormat}
              value={count(compliancePct) / 100}
              delta={complianceDetail}
            />
            <KpiCard
              icon={Percent}
              info={averageInfo}
              label={averageLabel}
              locale={locale}
              numberFormat={percentFormat}
              value={count(averagePct) / 100}
              delta={averageDetail}
            />
            <KpiCard
              icon={ListChecks}
              iconTone="action"
              label={habitsLabel}
              locale={locale}
              value={count(habitsApproved)}
              delta={habitsDetail}
            />
            <KpiCard
              icon={Flame}
              iconTone="streak"
              label={bestStreakLabel}
              locale={locale}
              numberFormat={dayFormat}
              value={count(bestStreak)}
              delta={bestStreakDetail}
            />
            <KpiCard
              icon={ShieldCheck}
              iconTone="reward"
              label={freezesLabel}
              locale={locale}
              value={count(freezesUsed)}
              delta={freezesDetail}
            />
            <KpiCard
              variant="coins"
              icon={Coins}
              iconTone="reward"
              label={coinsLabel}
              locale={locale}
              value={Number.isFinite(coins) ? coins : 0}
              delta={coinsDetail}
            />
          </div>
        </div>
        {children}
      </div>
    </Card>
  );
}
