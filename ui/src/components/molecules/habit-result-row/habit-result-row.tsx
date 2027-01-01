import {
  CircleCheck,
  CircleDashed,
  CircleX,
  type LucideIcon,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

export type HabitResultRowElement = 'div' | 'li';

/** The `result` of a habit in a report, as the API's `ReportHabitResult` sends it. */
export type HabitResultRowResult = 'approved' | 'approved_target' | 'failed' | 'not_evaluated';

/** The names of the facts under the bar, in the product's language. */
export interface HabitResultRowLabels {
  /** Names the occurrences met at the target, such as "At target". */
  atTarget: string;
  /** Names the average per due occurrence, such as "Average". */
  average: string;
  /** Names the longest run of the period, such as "Best streak". */
  bestStreak: string;
  /** Names the occurrences that were due, such as "Due". */
  due: string;
  /** Names the occurrences met, such as "Met". */
  met: string;
  /** Names the total in the habit's unit, such as "Total". */
  total: string;
}

/** The figures of an evaluated habit, from the API's `ReportHabit`. */
export interface HabitResultRowFigures {
  /** The occurrences met at the target (`at_target`). */
  atTarget: number;
  /** The total per due occurrence (`average_value`), in the habit's unit; `null` leaves it out. */
  average: number | null;
  /** The longest run of the period (`best_streak`). */
  bestStreak: number;
  /** The occurrences that were due (`due`). */
  due: number;
  /** The occurrences met (`met`). */
  met: number;
  /** The total of the period (`total_value`), in the habit's unit. */
  total: number;
}

/** A freeze that protected a day of the habit in the period (`protected_by_freeze`). */
export type HabitResultRowFreezeProps =
  | {
      /** Says a freeze protected a day of the habit, such as "Freeze used". Required with it. */
      freezeLabel?: never;
      /** A streak freeze protected a day of the habit in the period (`protected_by_freeze`). */
      protectedByFreeze?: false;
    }
  | {
      freezeLabel: string;
      protectedByFreeze: true;
    };

/** An evaluated habit shows its compliance and figures; a habit not evaluated shows neither. */
export type HabitResultRowResultProps =
  | {
      /** The share of the due occurrences met (`compliance_pct`), from 0 to 100. */
      compliance: number;
      /**
       * The compliance line from the formatted percentage, such as
       * `(percent) => \`${percent} compliance\``; it is shown and read as the bar's value.
       */
      complianceText: (percent: string) => string;
      /** The figures of the habit in the period. Required unless the habit is not evaluated. */
      figures: HabitResultRowFigures;
      /** The names of the figures, in the product's language. Required with `figures`. */
      labels: HabitResultRowLabels;
      /** The habit's result in the period. */
      result: 'approved' | 'approved_target' | 'failed';
    }
  | {
      compliance?: never;
      complianceText?: never;
      figures?: never;
      labels?: never;
      /**
       * `not_evaluated`: the habit's frequency is longer than the report, so it has no compliance,
       * no figures and stays out of every group.
       */
      result: 'not_evaluated';
    };

export type HabitResultRowProps = HabitResultRowFreezeProps &
  HabitResultRowResultProps &
  TitleActionProps & {
    /** `li` inside a list (`ul`) of habits, `div` elsewhere. */
    as?: HabitResultRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** The habit's category colour, drawn as a dot before the name. */
    color?: CategoryColor;
    /** A second line under the name, such as the habit's branch, goal and label. */
    description?: string;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** The BCP 47 locale every number is formatted in with `Intl.NumberFormat`, such as `es-CO`. */
    locale: string;
    /**
     * The options of `Intl.NumberFormat` for the total and the average, such as `{ style: 'unit',
     * unit: 'minute' }`; the counts and the streak are plain numbers.
     */
    numberFormat?: Intl.NumberFormatOptions;
    /** The result in words, such as "Approved at target", "Approved", "Failed" or "Not evaluated". */
    resultLabel: string;
    /** The name of the habit, passed by the product, such as "Read 20 pages". */
    title: string;
    /** The unit written after the total and the average, such as "pages", in the product's language. */
    unit?: string;
  };

const resultStyles: Record<
  HabitResultRowResult,
  { bar: ProgressBarTone; icon: LucideIcon; tone: StatusPillTone }
> = {
  approved: { bar: 'success', icon: CircleCheck, tone: 'success' },
  approved_target: { bar: 'achievement', icon: Trophy, tone: 'gold' },
  failed: { bar: 'warning', icon: CircleX, tone: 'danger' },
  not_evaluated: { bar: 'action', icon: CircleDashed, tone: 'neutral' },
};

/**
 * One habit of a report: its name, its result for the period in words, the compliance bar and the
 * due, met, at target, total, average and best streak figures. A habit whose frequency is longer
 * than the report is not evaluated, so it shows only its name and its result. With `onTitleClick`
 * its name is a button that opens the detail of the habit.
 */
export function HabitResultRow(props: HabitResultRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    description,
    divider = false,
    locale,
    numberFormat,
    result,
    resultLabel,
    title,
    unit,
  } = props;
  const { bar, icon, tone } = resultStyles[result];
  const count = new Intl.NumberFormat(locale);
  const measure = new Intl.NumberFormat(locale, numberFormat);
  const format = (value: number) => {
    const number = measure.format(value);
    return unit ? `${number} ${unit}` : number;
  };

  const percent =
    props.result === 'not_evaluated'
      ? undefined
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
          Math.min(Math.max(props.compliance, 0), 100) / 100,
        );
  const facts =
    props.result === 'not_evaluated'
      ? []
      : [
          { label: props.labels.due, value: count.format(props.figures.due) },
          { label: props.labels.met, value: count.format(props.figures.met) },
          { label: props.labels.atTarget, value: count.format(props.figures.atTarget) },
          { label: props.labels.total, value: format(props.figures.total) },
          ...(props.figures.average === null
            ? []
            : [{ label: props.labels.average, value: format(props.figures.average) }]),
          { label: props.labels.bestStreak, value: count.format(props.figures.bestStreak) },
        ];

  return (
    <Root
      data-result={result}
      className={cn(
        'flex list-none flex-col gap-3 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-stack gap-y-2">
        <div className="flex min-w-0 items-start gap-2">
          {color && (
            <span className="flex h-(--mk-text-style-label-line-height) flex-none items-center">
              <CategoryDot color={color} />
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <Text as="span" variant="label" className="break-words">
              {props.onTitleClick ? (
                <TitleButton title={title} hint={props.titleHint} onClick={props.onTitleClick} />
              ) : (
                title
              )}
            </Text>
            {description && (
              <Text as="span" variant="caption" tone="muted">
                {description}
              </Text>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          <StatusPill icon={icon} tone={tone}>
            {resultLabel}
          </StatusPill>
          {props.protectedByFreeze && (
            <StatusPill icon={ShieldCheck} tone="info">
              {props.freezeLabel}
            </StatusPill>
          )}
        </div>
      </div>
      {props.result !== 'not_evaluated' && percent !== undefined && (
        <>
          <div className="flex items-center gap-stack">
            <ProgressBar
              label={title}
              value={Math.min(Math.max(props.compliance, 0), 100)}
              max={100}
              size="sm"
              tone={bar}
              valueText={props.complianceText(percent)}
            />
            <Text
              as="span"
              variant="bodySm"
              data-part="compliance"
              className="flex-none whitespace-nowrap tabular-nums"
            >
              {props.complianceText(percent)}
            </Text>
          </div>
          <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
            {facts.map((fact) => (
              <div key={fact.label} className="flex gap-1">
                <dt className="text-style-caption text-fg-muted">{fact.label}</dt>
                <dd className="m-0 text-style-caption text-fg tabular-nums">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Root>
  );
}
