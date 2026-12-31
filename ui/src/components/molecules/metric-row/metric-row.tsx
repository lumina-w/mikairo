import { CircleCheck, Plus, Trophy } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/atoms/button/button';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

export type MetricRowElement = 'div' | 'li';
export type MetricRowSize = 'lg' | 'md';
export type MetricRowReached = 'minimum' | 'none' | 'target';

/** The names of the facts under the bar, in the product's language. */
export interface MetricRowLabels {
  /** Names the minimum that still counts, such as "Minimum". */
  minimum: string;
  /** Names the starting value of an outcome metric, such as "Start". Required with `start`. */
  start?: string;
  /** Names the target, such as "Target". */
  target: string;
}

/** What the current value reached, from the API's `reached_minimum` and `reached_target`. */
export type MetricRowReachedProps =
  | {
      /** `none` (the default) until the minimum, then `minimum`, then `target`. */
      reached?: 'none';
      /** The status in words, such as "Minimum reached". Required unless `reached` is `none`. */
      reachedLabel?: never;
    }
  | {
      /** `none` (the default) until the minimum, then `minimum`, then `target`. */
      reached: 'minimum' | 'target';
      /** The status in words, such as "Minimum reached". Required unless `reached` is `none`. */
      reachedLabel: string;
    };

/** The current value, or none yet, such as a process metric before its first log. */
export type MetricRowValueProps =
  | {
      /** Says there is no value yet, such as "No value yet". Required when `value` is `null`. */
      noValueLabel?: never;
      /** The current value in the metric's unit, from `current_value`; `null` when none yet. */
      value: number;
    }
  | {
      /** Says there is no value yet, such as "No value yet". Required when `value` is `null`. */
      noValueLabel: string;
      /** The current value in the metric's unit, from `current_value`; `null` when none yet. */
      value: null;
    };

/** The "Add value" button of an outcome metric, left out for a process metric. */
export type MetricRowAddProps =
  | {
      /** Blocks "Add value" while it stays focusable, such as offline. Pair it with its reason. */
      addDisabled?: never;
      /** Why a value cannot be added now, shown in a Tooltip, such as "You are offline". */
      addDisabledReason?: never;
      /** The visible text of the button, such as "Add value"; the title completes its name. */
      addValueLabel?: never;
      /** Runs on "Add value", such as opening the ReadingSheet; left out, there is no button. */
      onAddValue?: never;
    }
  | {
      addDisabled?: false;
      addDisabledReason?: never;
      addValueLabel: string;
      onAddValue: () => void;
    }
  | {
      addDisabled: true;
      addDisabledReason: string;
      addValueLabel: string;
      onAddValue: () => void;
    };

export type MetricRowProps = MetricRowReachedProps &
  MetricRowValueProps &
  MetricRowAddProps & {
    /** `li` inside a list (`ul`) of metrics, `div` elsewhere. */
    as?: MetricRowElement;
    /** Extra classes for layout, such as a margin; never to restyle the row. */
    className?: string;
    /** Dims the bar of a closed goal, whose values no longer change. */
    closed?: boolean;
    /** A second line under the title, such as where a process metric comes from. */
    description?: string;
    /** Draws a `border` line above the row unless it is the first child of its container. */
    divider?: boolean;
    /** The names of the start, the minimum and the target, in the product's language. */
    labels: MetricRowLabels;
    /** The BCP 47 locale every number is formatted in with `Intl.NumberFormat`, such as `es-CO`. */
    locale: string;
    /** The minimum that still counts, in the metric's unit; drawn as a marker on the bar. */
    minimum: number;
    /**
     * The options of `Intl.NumberFormat` for every value, such as `{ style: 'currency', currency:
     * 'COP' }` for money or `{ style: 'unit', unit: 'percent' }` for a 0 to 100 percentage.
     */
    numberFormat?: Intl.NumberFormatOptions;
    /** How far the metric has come, from 0 to 100, as the API's `progress_pct`. */
    progress: number;
    /** The progress in words for assistive technology, such as "72 kg, 40% of the way to 70 kg". */
    progressText: string;
    /**
     * The starting value of an outcome metric, from `start_value`; left out for a process
     * metric, whose bar starts at 0.
     */
    start?: number;
    /** `lg` writes the current value as a headline, for the one metric a page is about. */
    size?: MetricRowSize;
    /** The target, in the metric's unit. */
    target: number;
    /** The name of the metric, passed by the product, such as "Weight". */
    title: string;
    /** The unit written after each number, such as "kg" or "pages", in the product's language. */
    unit?: string;
  };

const toneOf: Record<MetricRowReached, ProgressBarTone> = {
  minimum: 'success',
  none: 'action',
  target: 'achievement',
};

/** Where the minimum falls on the bar, from 0 to 100, measured from the start towards the target. */
function minimumShare(minimum: number, target: number, start = 0) {
  if (target === start) return 100;
  return Math.min(Math.max((minimum - start) / (target - start), 0), 1) * 100;
}

/**
 * One metric of a goal: its title, the current value, a bar from the start to the target with the
 * minimum marked, and the start, minimum and target under it. An outcome metric adds an "Add
 * value" button; a process metric is computed, so it has none. It reaches its status in words, and
 * the bar's colour only repeats it.
 */
export function MetricRow(props: MetricRowProps) {
  const {
    as: Root = 'div',
    className,
    closed = false,
    description,
    divider = false,
    labels,
    locale,
    minimum,
    numberFormat,
    progress,
    progressText,
    size = 'md',
    start,
    target,
    title,
    unit,
  } = props;
  const reached = props.reached ?? 'none';
  const id = useId();
  const titleId = `${id}-title`;
  const addId = `${id}-add`;
  const formatter = new Intl.NumberFormat(locale, numberFormat);
  const format = (value: number) => {
    const number = formatter.format(value);
    return unit ? `${number} ${unit}` : number;
  };

  const blocked = props.addDisabled
    ? { disabled: true as const, disabledReason: props.addDisabledReason }
    : {};

  const facts: { label: string; value: number }[] = [
    ...(start !== undefined && labels.start ? [{ label: labels.start, value: start }] : []),
    { label: labels.minimum, value: minimum },
    { label: labels.target, value: target },
  ];

  return (
    <Root
      data-reached={reached}
      className={cn(
        'flex list-none flex-col gap-3 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-stack">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Text as="span" variant="label" id={titleId}>
            {title}
          </Text>
          {description && (
            <Text as="span" variant="caption" tone="muted">
              {description}
            </Text>
          )}
        </div>
        {props.reached !== undefined && props.reached !== 'none' && (
          <StatusPill icon={props.reached === 'target' ? Trophy : CircleCheck} tone="success">
            {props.reachedLabel}
          </StatusPill>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-stack">
        {props.value === null ? (
          <Text as="span" variant="bodySm" tone="muted" data-part="value">
            {props.noValueLabel}
          </Text>
        ) : (
          <Text
            as="span"
            variant={size === 'lg' ? 'heading1' : 'title'}
            data-part="value"
            className="tabular-nums"
          >
            {format(props.value)}
          </Text>
        )}
        {props.onAddValue && (
          <Button
            id={addId}
            aria-labelledby={`${addId} ${titleId}`}
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={props.onAddValue}
            {...blocked}
          >
            {props.addValueLabel}
          </Button>
        )}
      </div>
      <ProgressBar
        label={title}
        value={progress}
        max={100}
        minimum={minimumShare(minimum, target, start)}
        tone={toneOf[reached]}
        valueText={progressText}
        disabled={closed}
      />
      <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
        {facts.map((fact) => (
          <div key={fact.label} className="flex gap-1">
            <dt className="text-style-caption text-fg-muted">{fact.label}</dt>
            <dd className="m-0 text-style-caption text-fg tabular-nums">{format(fact.value)}</dd>
          </div>
        ))}
      </dl>
    </Root>
  );
}
