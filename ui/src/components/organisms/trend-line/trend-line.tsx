import { type KeyboardEvent, type PointerEvent, useState } from 'react';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** What the bubble of a period says, over the chart. */
export interface TrendLineDetail {
  /** One short line each, such as "78 %: 7 of 9 met". */
  lines: readonly string[];
  /** The period in full, such as "9 to 15 Nov". */
  title: string;
}

/** One period of the trend, oldest first. */
export interface TrendLinePoint {
  /** The short name of the period under the chart, such as "W38" or "Nov". */
  label: string;
  /** What its bubble says when the pointer or the arrow keys reach it; `label` and `text` by default. */
  detail?: TrendLineDetail;
  /**
   * The period's value on the chart, such as its total or its compliance; `null` when it has none:
   * it keeps its place with no point, and the line breaks there.
   */
  value: number | null;
  /** The period and its value in words for the table, such as "2,100 ml, minimum met" or "No results". */
  text: string;
  /** The period is still running (`is_open`): the line reaches it dashed, to a hollow point. */
  open?: boolean;
}

/** A dashed reference line, such as the minimum or the target. */
export interface TrendLineGuide {
  /** The name of the line, in the legend under the chart unless it is `onAxis`, such as "Minimum". */
  label: string;
  /** Shows `label` on the Y axis, at the height of the line, and not in the legend. */
  onAxis?: true;
  /** Its value in words for the hidden table, such as "90 %"; `value` by default. */
  text?: string;
  /** Where the line sits, in the unit of the points. */
  value: number;
}

/** A value named on the Y axis, with a faint line across the chart. */
export interface TrendLineScaleMark {
  /** What the axis shows, such as "50 %". */
  label: string;
  /** Where it sits, in the unit of the points. */
  value: number;
}

export interface TrendLineProps {
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** Dashed reference lines, such as the minimum and the target of the habit. */
  guides?: TrendLineGuide[];
  /** Names the chart and captions its table, such as "Water per week". */
  label: string;
  /** Shows every nth period label under the chart, counted from the newest; 1 by default. */
  labelEvery?: number;
  /** The value at the top of the chart; the largest point, guide or scale value by default. */
  max?: number;
  /** The periods, oldest first. */
  points: TrendLinePoint[];
  /** The Y axis: each value named at the left of the chart, such as 0, 50 and 100 %. */
  scale?: TrendLineScaleMark[];
  /** The headers of the hidden table, such as "Week" and "Total". */
  tableHeaders: { period: string; value: string };
}

// Each guide takes its own dash, repeated in its legend key, so two guides never look alike.
const guideDashes = ['6 4', '2 4', '12 4'] as const;
const guideDash = (index: number) => guideDashes[index % guideDashes.length];

const clampShare = (value: number, max: number) =>
  max > 0 && Number.isFinite(value) ? Math.min(Math.max(value / max, 0), 1) : 0;

// The chart is `h-35`; the letters of two captions 16 px apart never touch.
const chartHeight = 140;
const axisLabelGap = 16;

/** How far each guide label sits from the top, moved off its line only as far as it would touch another. */
function placeGuideLabels(wanted: readonly number[], scale: readonly number[]) {
  const taken = [...scale];
  return wanted.map((y) => {
    const free = [y, ...taken.flatMap((at) => [at - axisLabelGap, at + axisLabelGap])]
      .filter((at) => at >= 0 && at <= chartHeight)
      .filter((at) => taken.every((other) => Math.abs(other - at) >= axisLabelGap))
      .sort((a, b) => Math.abs(a - y) - Math.abs(b - y));
    const place = free[0] ?? y;
    taken.push(place);
    return place;
  });
}

/** The neighbouring periods that have a value, as lists of their indexes: one line for each list. */
function runsOf(ys: readonly (number | null)[]) {
  const runs: number[][] = [];
  ys.forEach((y, index) => {
    if (y === null) return;
    const run = runs.at(-1);
    if (run?.at(-1) === index - 1) run.push(index);
    else runs.push([index]);
  });
  return runs;
}

/**
 * A value over periods as a line over a soft area, 140 px high and as wide as its column, with
 * dashed reference lines such as the minimum and the target, named on the Y axis or in a legend
 * under the chart.
 * With `scale` a Y axis at the left names its values, each with a faint line across the chart, and
 * the guides cross over the area. A running period is reached by a dashed segment and drawn
 * hollow. A period whose `value` is `null` keeps its place with no point, and the line and the area
 * break there. Anywhere over the chart, the pointer, a touch or the arrow keys show the nearest period in a
 * bubble, with its point marked. The chart is an image named by `label`; a visually hidden table repeats every period and
 * every guide in words.
 */
export function TrendLine({
  className,
  guides = [],
  label,
  labelEvery = 1,
  max,
  points,
  scale = [],
  tableHeaders,
}: TrendLineProps) {
  const [active, setActive] = useState<number | null>(null);
  const top =
    max ??
    Math.max(
      ...points.flatMap((point) => point.value ?? []),
      ...guides.map((guide) => guide.value),
      ...scale.map((mark) => mark.value),
      0,
    );
  const heightOf = (value: number) => 100 - clampShare(value, top) * 100;
  const count = points.length;
  const xs = points.map((_, index) => (count === 1 ? 50 : (index / (count - 1)) * 100));
  const ys = points.map((point) => (point.value === null ? null : heightOf(point.value)));
  const coords = points.map((_, index) => `${xs[index]},${ys[index]}`);
  const last = count - 1;
  const runs = runsOf(ys);
  const lines = runs.filter((run) => run.length > 1);
  const coordsOf = (run: readonly number[]) => run.map((index) => coords[index]);
  const openTail = points[last]?.open === true && lines.at(-1)?.at(-1) === last;
  const solids = lines
    .map((run) => (openTail && run.at(-1) === last ? run.slice(0, -1) : run))
    .filter((run) => run.length > 1);
  // The newest value, and each one with no neighbour: no line would show it.
  const marked = runs.flatMap((run, index) =>
    run.length === 1 || index === runs.length - 1 ? run.slice(-1) : [],
  );
  const step = Math.max(Math.floor(labelEvery), 1);

  const axisGuides = guides.filter((guide) => guide.onAxis);
  const hasAxis = scale.length > 0 || axisGuides.length > 0;
  const toPixels = (value: number) => (heightOf(value) / 100) * chartHeight;
  const scaleTops = scale.map((mark) => toPixels(mark.value));
  const axisLabels = [
    ...scale.map(({ label: text }, index) => ({
      part: 'scale-label',
      text,
      top: scaleTops[index]!,
    })),
    ...placeGuideLabels(
      axisGuides.map((guide) => toPixels(guide.value)),
      scaleTops,
    ).map((at, index) => ({ part: 'guide-label', text: axisGuides[index]!.label, top: at })),
  ];

  const shown = active === null ? undefined : points[active];
  const shownX = active === null ? 0 : (xs[active] ?? 0);
  const valueY = active === null ? null : (ys[active] ?? null);
  // With no value there is no point to stay clear of: the bubble sits at half the height.
  const shownY = valueY ?? 50;
  const detail = shown && (shown.detail ?? { title: shown.label, lines: [shown.text] });
  const pointAt = (event: PointerEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (count === 0 || width === 0) return;
    const place = Math.round(((event.clientX - left) / width) * last);
    setActive(Math.min(Math.max(place, 0), last));
  };
  const moveTo = (event: KeyboardEvent) => {
    const from = active ?? last;
    const target = { ArrowLeft: from - 1, ArrowRight: from + 1, End: last, Home: 0 }[event.key];
    if (event.key === 'Escape' && active !== null) {
      event.stopPropagation();
      setActive(null);
    }
    if (target === undefined || count === 0) return;
    event.preventDefault();
    setActive(Math.min(Math.max(target, 0), last));
  };

  const guideLines = guides.map((guide, index) => (
    <line
      key={guide.label}
      data-part="guide"
      x1={0}
      x2={100}
      y1={heightOf(guide.value)}
      y2={heightOf(guide.value)}
      className="stroke-fg"
      strokeDasharray={guideDash(index)}
      strokeWidth={2}
      vectorEffect="non-scaling-stroke"
    />
  ));
  const chart = (
    // A focusable image that shows its bubble: the arrows move it between periods.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      className="relative h-35 w-full touch-pan-y rounded-control"
      role="img"
      aria-label={label}
      tabIndex={count > 0 ? 0 : undefined}
      onBlur={() => setActive(null)}
      onFocus={() => setActive((now) => now ?? (count > 0 ? last : null))}
      onKeyDown={moveTo}
      onPointerDown={pointAt}
      onPointerMove={pointAt}
      // A finger that lifts leaves the bubble open to read; the next touch elsewhere closes it.
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setActive(null);
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {!hasAxis && guideLines}
        {lines.map((run) => (
          <path
            key={run[0]}
            data-part="area"
            d={`M${xs[run[0]!]},100 L${coordsOf(run).join(' L')} L${xs[run.at(-1)!]},100 Z`}
            className="fill-action-subtle"
          />
        ))}
        {scale.map((mark) => (
          <line
            key={mark.label}
            data-part="scale"
            x1={0}
            x2={100}
            y1={heightOf(mark.value)}
            y2={heightOf(mark.value)}
            className="stroke-border"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {hasAxis && guideLines}
        {shown && (
          <line
            data-part="active-line"
            x1={shownX}
            x2={shownX}
            y1={0}
            y2={100}
            className="stroke-border-control"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        )}
        {solids.map((run) => (
          <polyline
            key={run[0]}
            data-part="line"
            points={coordsOf(run).join(' ')}
            fill="none"
            className="stroke-action"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {openTail && (
          <polyline
            data-part="open"
            points={coords.slice(last - 1).join(' ')}
            fill="none"
            className="stroke-action"
            strokeDasharray="4 4"
            strokeWidth={2.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
      {marked.map((index) => {
        const open = index === last && points[last]?.open;
        return (
          <span
            key={index}
            aria-hidden="true"
            data-part="point"
            data-open={open ? '' : undefined}
            className={cn(
              'absolute size-2.5 -translate-1/2 rounded-full border-2 border-action',
              open ? 'bg-surface' : 'bg-action',
            )}
            style={{ left: `${xs[index]}%`, top: `${ys[index]}%` }}
          />
        );
      })}
      {shown && detail && (
        <>
          {valueY !== null && (
            <span
              aria-hidden="true"
              data-part="active-point"
              className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full border-2 border-surface bg-action"
              style={{ left: `${shownX}%`, top: `${valueY}%` }}
            />
          )}
          <span
            aria-hidden="true"
            data-part="tooltip"
            className={cn(
              'pointer-events-none absolute z-(--mk-z-index-tooltip) flex w-max max-w-60 flex-col rounded-sm bg-toast-bg px-2 py-1 text-style-caption text-toast-fg tabular-nums shadow-float forced-colors:border forced-colors:border-[CanvasText]',
              // Away from the edges of the chart and never over its own point.
              shownX < 34
                ? 'translate-x-0'
                : shownX > 66
                  ? '-translate-x-full'
                  : '-translate-x-1/2',
              shownY < 50 ? 'mt-3' : '-mt-3 -translate-y-full',
            )}
            style={{ left: `${shownX}%`, top: `${shownY}%` }}
          >
            <span className="font-(weight:--mk-font-weight-semibold)">{detail.title}</span>
            {detail.lines.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </span>
        </>
      )}
    </div>
  );
  const periodLabels = (
    <div aria-hidden="true" className="relative h-4 w-full">
      {points.map((point, index) =>
        (last - index) % step === 0 ? (
          <Text
            key={`${point.label}-${index}`}
            as="span"
            variant="caption"
            tone="muted"
            className={cn(
              'absolute top-0 whitespace-nowrap tabular-nums',
              index === 0 && count > 1
                ? 'translate-x-0'
                : index === last && count > 1
                  ? '-translate-x-full'
                  : '-translate-x-1/2',
            )}
            style={{ left: `${xs[index]}%` }}
          >
            {point.label}
          </Text>
        ) : null,
      )}
    </div>
  );

  return (
    <div data-slot="trend-line" className={cn('flex flex-col gap-2', className)}>
      {hasAxis ? (
        // Half a label rises over the top of the chart, so the chart starts that much lower.
        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 pt-2">
          <div
            aria-hidden="true"
            data-part="axis"
            className="grid h-35 grid-rows-1 justify-items-end"
          >
            {axisLabels.map(({ part, text, top: at }) => (
              <Text
                key={`${part}-${text}`}
                as="span"
                variant="caption"
                tone={part === 'guide-label' ? 'default' : 'muted'}
                data-part={part}
                // One cell for all of them, so the axis is as wide as its longest label.
                className="relative col-start-1 row-start-1 -translate-y-1/2 self-start whitespace-nowrap tabular-nums"
                style={{ top: `${at}px` }}
              >
                {text}
              </Text>
            ))}
          </div>
          {chart}
          <div className="col-start-2">{periodLabels}</div>
        </div>
      ) : (
        <>
          {chart}
          {periodLabels}
        </>
      )}
      {guides.some((guide) => !guide.onAxis) && (
        <ul
          aria-hidden="true"
          data-part="legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          {guides.map((guide, index) =>
            guide.onAxis ? null : (
              <li key={guide.label} className="flex items-center gap-1.5">
                <svg aria-hidden="true" viewBox="0 0 16 2" className="h-0.5 w-4 shrink-0">
                  <line
                    data-part="legend-key"
                    x1={0}
                    x2={16}
                    y1={1}
                    y2={1}
                    className="stroke-fg"
                    strokeDasharray={guideDash(index)}
                    strokeWidth={2}
                  />
                </svg>
                <Text as="span" variant="caption" tone="muted">
                  {guide.label}
                </Text>
              </li>
            ),
          )}
        </ul>
      )}
      {/* A table ignores its own 1 px width, so the hidden wrapper clips it. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{tableHeaders.period}</th>
              <th scope="col">{tableHeaders.value}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point, index) => (
              <tr key={`${point.label}-${index}`}>
                <th scope="row">{point.label}</th>
                <td>{point.text}</td>
              </tr>
            ))}
          </tbody>
          {guides.length > 0 && (
            <tbody data-part="guide-rows">
              {guides.map((guide) => (
                <tr key={guide.label}>
                  <th scope="row">{guide.label}</th>
                  <td>{guide.text ?? guide.value}</td>
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
    </div>
  );
}
