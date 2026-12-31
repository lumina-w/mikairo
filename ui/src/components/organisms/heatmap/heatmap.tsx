import { type KeyboardEvent, useId, useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** The level of a day, as the API's heatmap sends it: 0 none, 1 under 50 %, 2 under 75 %, 3 under 90 %, 4 from 90 %. */
export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

/**
 * The level of a share of due occurrences met, from 0 to 1, with the thresholds the API uses for
 * its own heatmap levels, for a day the product rebuilds itself, such as from a calendar day's
 * `completion_rate` or a filtered report. It reads the whole percentage the person sees, and level 4
 * starts at the 90 % a month needs. No share, or none met, is level 0.
 */
export function heatmapLevel(share: number | null | undefined): HeatmapLevel {
  if (share == null || share <= 0) return 0;
  const percent = Math.round(share * 100);
  if (percent < 50) return 1;
  if (percent < 75) return 2;
  return percent < 90 ? 3 : 4;
}

/** One day of the heatmap, as the API's `ReportHeatmapDay` sends it. */
export interface HeatmapDay {
  /** The day, as an ISO date such as "2026-11-03". */
  date: string;
  /** The occurrences due that day; 0 marks a day with nothing scheduled, drawn dashed. */
  due: number;
  /** The level of the day, from the share met. */
  level: HeatmapLevel;
  /** The occurrences met that day. */
  met: number;
}

/** A day in words, written by the product in its language. */
export interface HeatmapDayText {
  /** The day, such as "Tuesday, 3 Nov". */
  date: string;
  /** What happened, such as "5 of 7 with the minimum · 71 %" or "Nothing scheduled". */
  value: string;
}

export type HeatmapSize = 'md' | 'sm';

export interface HeatmapProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** The days, oldest first, such as the 182 days of 26 weeks. */
  days: HeatmapDay[];
  /** Writes a day in words: its tooltip, its accessible name and its row in the table. */
  describe: (day: HeatmapDay) => HeatmapDayText;
  /** Names the heatmap and captions its table, such as "Last 26 weeks". */
  label: string;
  /** The words at both ends of the legend, such as "Less" and "More". */
  legend: { less: string; more: string };
  /** The largest cell: `sm` 10 px on the habit detail, `md` 14 px on wide reports; `sm` by default. */
  size?: HeatmapSize;
  /** The headers of the hidden table, such as "Day" and "Result". */
  tableHeaders: { date: string; value: string };
  /** The first day of the person's week, 0 for Sunday to 6 for Saturday; 1 by default. */
  weekStart?: number;
}

const levelClasses: Record<HeatmapLevel, string> = {
  0: 'bg-heatmap-0',
  1: 'bg-heatmap-1',
  2: 'bg-heatmap-2',
  3: 'bg-heatmap-3',
  4: 'bg-heatmap-4',
};

const sizes: Record<HeatmapSize, { cell: number; gap: string; radius: string }> = {
  md: { cell: 14, gap: 'gap-0.75', radius: 'rounded-[3px]' },
  sm: { cell: 10, gap: 'gap-0.5', radius: 'rounded-[2px]' },
};

const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();

interface Bubble {
  index: number;
  left: number;
  top: number;
}

/**
 * Days as a grid of weeks: one column per week, one row per weekday from the person's first day.
 * Each day paints its level from `heatmap-0` to `heatmap-4`; a day with nothing scheduled is
 * dashed. The grid is one tab stop: the arrow keys move a day or a week, and the day under the
 * pointer or the focus shows its tooltip. A visually hidden table repeats every day in words.
 */
export function Heatmap({
  className,
  days,
  describe,
  label,
  legend,
  size = 'sm',
  tableHeaders,
  weekStart = 1,
}: HeatmapProps) {
  const id = useId();
  const [focusIndex, setFocusIndex] = useState(Math.max(days.length - 1, 0));
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const { cell, gap, radius } = sizes[size];
  const lead = days.length > 0 ? (weekdayOf(days[0]!.date) - weekStart + 7) % 7 : 0;
  const columns = Math.max(Math.ceil((lead + days.length) / 7), 1);
  const texts = days.map(describe);
  const current = Math.min(focusIndex, Math.max(days.length - 1, 0));
  const cellId = (index: number) => `${id}-day-${index}`;

  const show = (index: number, element: HTMLElement) =>
    setBubble({
      index,
      left: element.offsetLeft + element.offsetWidth / 2,
      top: element.offsetTop,
    });

  const move = (event: KeyboardEvent<HTMLSpanElement>, index: number) => {
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const week = rtl ? -7 : 7;
    const steps: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowLeft: index - week,
      ArrowRight: index + week,
      ArrowUp: index - 1,
      End: days.length - 1,
      Home: 0,
    };
    if (event.key === 'Escape') {
      setBubble(null);
      return;
    }
    const next = steps[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = Math.min(Math.max(next, 0), days.length - 1);
    setFocusIndex(target);
    document.getElementById(cellId(target))?.focus();
  };

  const active = bubble ? texts[bubble.index] : undefined;

  return (
    <div data-slot="heatmap" className={cn('flex flex-col gap-2', className)}>
      <div className="relative w-full">
        <div
          role="group"
          aria-label={label}
          className={cn('grid grid-flow-col grid-rows-7', gap)}
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, ${cell}px))` }}
          onPointerLeave={() => setBubble(null)}
        >
          {Array.from({ length: lead }, (_, slot) => (
            <span key={`lead-${slot}`} aria-hidden="true" />
          ))}
          {days.map((day, index) => {
            const text = texts[index]!;
            return (
              // A focusable image that shows its tooltip: the arrows move the one tab stop between days.
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
              <span
                key={day.date}
                id={cellId(index)}
                role="img"
                aria-label={`${text.date}: ${text.value}`}
                tabIndex={index === current ? 0 : -1}
                data-level={day.due === 0 ? undefined : day.level}
                data-unscheduled={day.due === 0 ? '' : undefined}
                className={cn(
                  'aspect-square w-full',
                  radius,
                  day.due === 0
                    ? 'border border-dashed border-border bg-transparent'
                    : levelClasses[day.level],
                )}
                onBlur={() => setBubble(null)}
                onFocus={(event) => {
                  setFocusIndex(index);
                  show(index, event.currentTarget);
                }}
                onKeyDown={(event) => move(event, index)}
                onPointerEnter={(event) => show(index, event.currentTarget)}
              />
            );
          })}
        </div>
        {active && bubble && (
          <span
            aria-hidden="true"
            data-part="tooltip"
            className="pointer-events-none absolute z-(--mk-z-index-tooltip) flex w-max max-w-60 -translate-x-1/2 -translate-y-full flex-col rounded-sm bg-toast-bg px-2 py-1 text-style-caption text-toast-fg shadow-float forced-colors:border forced-colors:border-[CanvasText]"
            style={{ left: bubble.left, top: bubble.top - 4 }}
          >
            <span className="font-(weight:--mk-font-weight-semibold)">{active.date}</span>
            <span className="whitespace-nowrap">{active.value}</span>
          </span>
        )}
      </div>
      <div aria-hidden="true" className="flex items-center justify-end gap-1">
        <Text as="span" variant="caption" tone="muted">
          {legend.less}
        </Text>
        {([0, 1, 2, 3, 4] as const).map((level) => (
          <span
            key={level}
            data-legend-level={level}
            className={cn('inline-block', radius, levelClasses[level])}
            style={{ height: cell, width: cell }}
          />
        ))}
        <Text as="span" variant="caption" tone="muted">
          {legend.more}
        </Text>
      </div>
      {/* A table ignores its own 1 px width, so the hidden wrapper clips it. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{tableHeaders.date}</th>
              <th scope="col">{tableHeaders.value}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day, index) => (
              <tr key={day.date}>
                <th scope="row">{texts[index]!.date}</th>
                <td>{texts[index]!.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
