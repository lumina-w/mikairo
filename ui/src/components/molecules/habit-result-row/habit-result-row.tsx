import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Hourglass,
  type LucideIcon,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text, type TextTone, toneClasses } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { MarkedBar, type MarkedBarTone } from '@/lib/marked-bar';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

export type HabitResultRowElement = 'div' | 'li';

/** The `result` of a habit in a report, as the API's `ReportHabitResult` sends it. */
export type HabitResultRowResult = 'approved' | 'approved_target' | 'failed' | 'not_evaluated';

/** Whether the period of the report is over, so a habit under its minimum can no longer reach it. */
export type HabitResultRowPeriod = 'closed' | 'open';

/** The share of the due occurrences the habit needs to be approved. */
export interface HabitResultRowMinimum {
  /** The minimum in words, read after the compliance as the bar's value, such as "minimum 90%". */
  text: string;
  /** Where the mark falls on the bar, from 0 to 100. */
  value: number;
}

/** The names of the figures under the bar, in the product's language. */
export interface HabitResultRowLabels {
  /** Read after the occurrences met at the target, such as "at target". */
  atTarget: string;
  /** Names the average per due occurrence, such as "Average". */
  average: string;
  /** Names the longest run of the period, such as "Best streak". */
  bestStreak: string;
  /**
   * @deprecated The due occurrences show with the ones met (`metText`), so this name is ignored; it
   * goes once the product stops passing it.
   */
  due?: string;
  /** Read after the occurrences met, such as "met". */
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
      /**
       * The met over the due occurrences from their formatted numbers, such as
       * `(met, due) => \`${met} of ${due}\``; "6/7" by default.
       */
      metText?: (met: string, due: string) => string;
      /** Marks on the bar the share the habit needs to be approved. */
      minimum?: HabitResultRowMinimum;
      /**
       * `open` while the period runs: a habit still under its minimum is `warning`, not `danger`, and
       * `resultLabel` says so in words, such as "In progress". `closed` by default.
       */
      period?: HabitResultRowPeriod;
      /** The habit's result in the period. */
      result: 'approved' | 'approved_target' | 'failed';
    }
  | {
      compliance?: never;
      complianceText?: never;
      figures?: never;
      labels?: never;
      metText?: never;
      minimum?: never;
      period?: never;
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
  { bar: MarkedBarTone; icon: LucideIcon; text: TextTone; tone: StatusPillTone }
> = {
  approved: { bar: 'success', icon: CircleCheck, text: 'success', tone: 'success' },
  approved_target: { bar: 'achievement', icon: Trophy, text: 'success', tone: 'gold' },
  failed: { bar: 'danger', icon: CircleX, text: 'danger', tone: 'danger' },
  not_evaluated: { bar: 'action', icon: CircleDashed, text: 'muted', tone: 'neutral' },
};

/** A habit under its minimum while the period still runs. */
const pendingStyle = {
  bar: 'warning',
  icon: Hourglass,
  text: 'warning',
  tone: 'warning',
} as const;

/**
 * One habit of a report: its name, its result for the period in words, the compliance bar with the
 * minimum marked, its total in large figures, the occurrences met in the colour of the result with the
 * ones at target under them, and its average and best streak in a muted line. A habit whose frequency is longer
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
  const { bar, icon, text, tone } =
    result === 'failed' && props.period === 'open' ? pendingStyle : resultStyles[result];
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
            <MarkedBar
              role="progressbar"
              aria-label={title}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(Math.max(props.compliance, 0), 100)}
              aria-valuetext={[props.complianceText(percent), props.minimum?.text]
                .filter(Boolean)
                .join(', ')}
              mark={props.minimum?.value}
              tone={bar}
              value={props.compliance}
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
          <div className="grid grid-cols-2 items-start gap-x-4">
            <dl className="m-0 flex flex-col-reverse justify-end">
              <dt className="text-style-caption text-fg-muted">{props.labels.total}</dt>
              <dd
                data-part="total"
                className="m-0 text-style-heading-3 break-words text-fg tabular-nums"
              >
                {format(props.figures.total)}
              </dd>
            </dl>
            <dl className="m-0 flex flex-col gap-1">
              <Count
                name={props.labels.met}
                value={(props.metText ?? ((met, due) => `${met}/${due}`))(
                  count.format(props.figures.met),
                  count.format(props.figures.due),
                )}
                tone={text}
              />
              <Count name={props.labels.atTarget} value={count.format(props.figures.atTarget)} />
            </dl>
          </div>
          <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-style-caption text-fg-muted">
            {props.figures.average !== null && (
              <div className="flex gap-1">
                <dt>{props.labels.average}</dt>
                <dd className="m-0 tabular-nums">{format(props.figures.average)}</dd>
              </div>
            )}
            <div className="flex gap-1">
              <dt>{props.labels.bestStreak}</dt>
              <dd className="m-0 tabular-nums">{count.format(props.figures.bestStreak)}</dd>
            </div>
          </dl>
        </>
      )}
    </Root>
  );
}

/** A count with its name after it: bold in the colour of the result with `tone`, muted without. */
function Count({ name, tone, value }: { name: string; tone?: TextTone; value: string }) {
  return (
    <div className="flex flex-row-reverse flex-wrap items-baseline justify-end gap-x-1">
      <dt className="text-style-caption text-fg-muted">{name}</dt>
      <dd
        data-part={tone ? 'met' : undefined}
        className={cn(
          'm-0 tabular-nums',
          tone ? cn('text-style-label', toneClasses[tone]) : 'text-style-caption text-fg',
        )}
      >
        {value}
      </dd>
    </div>
  );
}
