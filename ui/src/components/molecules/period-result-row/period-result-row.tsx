import { Check, CircleCheck, CircleX, type LucideIcon, ShieldCheck, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { StreakFlame, type StreakFlameUnit } from '@/components/atoms/streak-flame/streak-flame';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/**
 * The `state` of a period, as the API's `ResultState` sends it: a day ends in `failed`, `minimum`,
 * `partial` or `target`; a longer horizon in `failed`, `approved` or `approved_target`.
 */
export type PeriodResultState =
  'approved' | 'approved_target' | 'failed' | 'minimum' | 'partial' | 'target';

/** A freeze that protected the period (`protected_by_freeze`). */
export type PeriodResultRowFreezeProps =
  | {
      /** Says a freeze protected the period, such as "Freeze used". Required with it. */
      freezeLabel?: never;
      /** A streak freeze kept the streak through this period (`protected_by_freeze`). */
      protectedByFreeze?: false;
    }
  | {
      freezeLabel: string;
      protectedByFreeze: true;
    };

/** The streak after the period (`streak_after`), drawn as a StreakFlame. */
export interface PeriodResultRowStreak {
  /** The streak length after the period, in `unit`. */
  count: number;
  /** The accessible name of the streak, such as "5 day streak after this day". */
  label: string;
  /** What the streak counts, from the habit's frequency; `days` by default. */
  unit?: StreakFlameUnit;
}

export type PeriodResultRowProps = PeriodResultRowFreezeProps & {
  /**
   * One action on the period at the end of the row, such as a secondary `sm` Button "Protect with
   * a freeze" on a failed day a freeze can still protect; left out, the row is text alone.
   */
  action?: ReactNode;
  /** `li` inside a list (`ul`) of periods, `div` elsewhere. */
  as?: 'div' | 'li';
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /**
   * The compliance of a longer horizon, formatted by the product from `compliance_pct` and the
   * occurrences, such as "4 of 5 days · 80 %"; left out for a day.
   */
  compliance?: string;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /** The BCP 47 locale the streak number is formatted in, such as `es-CO`. */
  locale?: string;
  /**
   * A second caption line under the total, passed by the product in its language, such as the
   * deadline of the `action`: "You can protect it until Wed 10 Dec, 23:59".
   */
  note?: string;
  /** The period, formatted by the product from `period_start` and `period_end`, such as "Mon 8 Dec". */
  period: string;
  /** The result of the period. */
  state: PeriodResultState;
  /** The result in words, such as "Target", "Partial" or "Approved at target". */
  stateLabel: string;
  /** The streak after the period; left out when the habit keeps no streak in this horizon. */
  streak?: PeriodResultRowStreak;
  /** The total of the period with its unit, formatted by the product from `total_value`, such as "2,100 ml". */
  total: string;
};

const stateStyles: Record<PeriodResultState, { icon: LucideIcon; tone: StatusPillTone }> = {
  approved: { icon: CircleCheck, tone: 'success' },
  approved_target: { icon: Trophy, tone: 'gold' },
  failed: { icon: CircleX, tone: 'danger' },
  minimum: { icon: Check, tone: 'success' },
  partial: { icon: CircleCheck, tone: 'success' },
  target: { icon: Trophy, tone: 'gold' },
};

/**
 * One evaluated period of a habit in its history: the period and its total, the compliance of a
 * longer horizon, the result in a pill, a freeze pill when a freeze kept the streak, and the
 * streak after the period, then the one action the product may pass, such as protecting the day,
 * with its deadline in `note`.
 */
export function PeriodResultRow(props: PeriodResultRowProps) {
  const {
    action,
    as: Root = 'div',
    className,
    compliance,
    divider = false,
    locale,
    note,
    period,
    state,
    stateLabel,
    streak,
    total,
  } = props;
  const { icon, tone } = stateStyles[state];

  return (
    <Root
      data-slot="period-result-row"
      data-state={state}
      className={cn(
        'flex list-none flex-wrap items-center justify-between gap-x-stack gap-y-2 px-4 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <Text as="span" variant="label">
          {period}
        </Text>
        <Text as="span" variant="caption" tone="muted" className="tabular-nums">
          {[total, compliance].filter(Boolean).join(' · ')}
        </Text>
        {note && (
          <Text as="span" variant="caption" tone="muted" data-part="note">
            {note}
          </Text>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill icon={icon} tone={tone}>
          {stateLabel}
        </StatusPill>
        {props.protectedByFreeze && (
          <StatusPill icon={ShieldCheck} tone="info">
            {props.freezeLabel}
          </StatusPill>
        )}
        {streak && (
          <StreakFlame
            count={streak.count}
            label={streak.label}
            locale={locale}
            unit={streak.unit}
          />
        )}
      </div>
      {action && (
        <div data-part="action" className="flex shrink-0">
          {action}
        </div>
      )}
    </Root>
  );
}
