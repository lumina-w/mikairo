import { Archive, CalendarSync, Check, CircleDot, type LucideIcon, X } from 'lucide-react';
import { CategoryDot, type CategoryColor } from '@/components/atoms/category-dot/category-dot';
import { ProgressBar, type ProgressBarTone } from '@/components/atoms/progress-bar/progress-bar';
import { StatusPill, type StatusPillTone } from '@/components/atoms/status-pill/status-pill';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { type TitleActionProps, TitleButton } from '@/lib/title-button';

export type GoalPaceRowElement = 'div' | 'li';

/** The `status` of a goal, as the API's `GoalStatus` sends it. */
export type GoalPaceRowStatus = 'active' | 'approved' | 'archived' | 'failed' | 'rescheduled';

/** The names of the two figures under the bar, in the product's language. */
export interface GoalPaceRowLabels {
  /** Names the pace expected at the period's end, such as "Expected". */
  expected: string;
  /** Names how far the goal has come, such as "Progress". */
  progress: string;
}

export type GoalPaceRowProps = TitleActionProps & {
  /** `li` inside a list (`ul`) of goals, `div` elsewhere. */
  as?: GoalPaceRowElement;
  /** Extra classes for layout, such as a margin or the indent of a shorter goal; never to restyle the row. */
  className?: string;
  /** The goal's category colour, drawn as a dot before the title. */
  color?: CategoryColor;
  /** Draws a `border` line above the row unless it is the first child of its container. */
  divider?: boolean;
  /**
   * The pace expected at the period's end (`expected_pct`), or today in a preview, from 0 to 100.
   * Drawn as the pace marker on the bar.
   */
  expected: number;
  /** The goal's horizon in words, such as "Monthly goal", shown under the title. */
  horizonLabel: string;
  /** The names of the progress and the expected pace, in the product's language. */
  labels: GoalPaceRowLabels;
  /** The BCP 47 locale the percentages are formatted in with `Intl.NumberFormat`, such as `es-CO`. */
  locale: string;
  /** The goal already reached its minimum, so it is never behind its pace, however low its progress. */
  minimumReached?: boolean;
  /** How far the goal has come (`progress_pct`), from 0 to 100. */
  progress: number;
  /**
   * The bar's value in words from the formatted percentages, such as `(progress, expected) =>
   * \`${progress}, expected ${expected}\``; read by assistive technology.
   */
  progressText: (progress: string, expected: string) => string;
  /** The goal's status (`status`). */
  status: GoalPaceRowStatus;
  /** The status in words, such as "Active", "Approved", "Failed", "Archived" or "Rescheduled". */
  statusLabel: string;
  /** The goal's title, passed by the product, such as "Run a 10 km race". */
  title: string;
};

const statusStyles: Record<GoalPaceRowStatus, { icon: LucideIcon; tone: StatusPillTone }> = {
  active: { icon: CircleDot, tone: 'neutral' },
  approved: { icon: Check, tone: 'success' },
  archived: { icon: Archive, tone: 'neutral' },
  failed: { icon: X, tone: 'danger' },
  rescheduled: { icon: CalendarSync, tone: 'neutral' },
};

const clamp = (value: number) => Math.min(Math.max(value, 0), 100);

/** The points under the expected pace from which an active goal counts as behind. */
const BEHIND_POINTS = 10;

/** The bar's colour: an active goal behind its pace fills in `warning`, a closed one in its result. */
function toneOf(status: GoalPaceRowStatus, behind: boolean): ProgressBarTone {
  if (status === 'approved') return 'success';
  if (status === 'failed') return 'warning';
  if (behind) return 'warning';
  return 'action';
}

/**
 * One goal of a report: its title and horizon, its status in words and a bar of its progress with
 * the expected pace marked on it, with both percentages under the bar. Whether the goal is behind
 * its pace is read from the two numbers; the bar's colour only repeats it. With `onTitleClick` its
 * title is a button that opens the detail of the goal.
 */
export function GoalPaceRow(props: GoalPaceRowProps) {
  const {
    as: Root = 'div',
    className,
    color,
    divider = false,
    expected,
    horizonLabel,
    labels,
    locale,
    minimumReached = false,
    progress,
    progressText,
    status,
    statusLabel,
    title,
  } = props;
  const { icon, tone } = statusStyles[status];
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const progressPercent = percent.format(clamp(progress) / 100);
  const expectedPercent = percent.format(clamp(expected) / 100);
  const behind = status === 'active' && !minimumReached && expected - progress > BEHIND_POINTS;
  const facts = [
    { label: labels.progress, value: progressPercent },
    { label: labels.expected, value: expectedPercent },
  ];

  return (
    <Root
      data-status={status}
      data-behind={behind || undefined}
      className={cn(
        'flex list-none flex-col gap-3 py-3',
        divider && 'border-border not-first:border-t',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-stack">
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
            <Text as="span" variant="caption" tone="muted">
              {horizonLabel}
            </Text>
          </div>
        </div>
        <StatusPill icon={icon} tone={tone}>
          {statusLabel}
        </StatusPill>
      </div>
      <ProgressBar
        label={title}
        value={clamp(progress)}
        max={100}
        pace={clamp(expected)}
        size="sm"
        tone={toneOf(status, behind)}
        valueText={progressText(progressPercent, expectedPercent)}
        disabled={status === 'archived' || status === 'rescheduled'}
      />
      <dl className="m-0 flex flex-wrap gap-x-4 gap-y-1">
        {facts.map((fact) => (
          <div key={fact.label} className="flex gap-1">
            <dt className="text-style-caption text-fg-muted">{fact.label}</dt>
            <dd className="m-0 text-style-caption text-fg tabular-nums">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </Root>
  );
}
