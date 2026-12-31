import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';

/** One period of the trend, oldest first. */
export interface TrendLinePoint {
  /** The short name of the period under the chart, such as "W38" or "Nov". */
  label: string;
  /** The period's value on the chart, such as its total or its compliance. */
  value: number;
  /** The period and its value in words for the table, such as "2,100 ml, minimum met". */
  text: string;
  /** The period is still running (`is_open`): the line reaches it dashed, to a hollow point. */
  open?: boolean;
}

/** A dashed reference line, such as the minimum or the target. */
export interface TrendLineGuide {
  /** The name of the line, shown in the legend under the chart, such as "Minimum". */
  label: string;
  /** Also shows `label` on the Y axis, at the height of the line. */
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
const guideDashes = ['3 3', '1 3', '8 4'] as const;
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

/**
 * A value over periods as a line over a soft area, 140 px high and as wide as its column, with
 * dashed reference lines such as the minimum and the target, named in a legend under the chart.
 * With `scale` a Y axis at the left names its values, each with a faint line across the chart, and
 * the guides cross over the area. A running period is reached by a dashed segment and drawn
 * hollow. The chart is an image named by `label`; a visually hidden table repeats every period and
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
  const top =
    max ??
    Math.max(
      ...points.map((point) => point.value),
      ...guides.map((guide) => guide.value),
      ...scale.map((mark) => mark.value),
      0,
    );
  const heightOf = (value: number) => 100 - clampShare(value, top) * 100;
  const count = points.length;
  const xs = points.map((_, index) => (count === 1 ? 50 : (index / (count - 1)) * 100));
  const ys = points.map((point) => heightOf(point.value));
  const coords = points.map((_, index) => `${xs[index]},${ys[index]}`);
  const last = count - 1;
  const openTail = count > 1 && points[last]?.open === true;
  const solid = openTail ? coords.slice(0, last) : coords;
  const area = count > 0 ? `M${xs[0]},100 L${coords.join(' L')} L${xs[last]},100 Z` : '';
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

  const guideLines = guides.map((guide, index) => (
    <line
      key={guide.label}
      data-part="guide"
      x1={0}
      x2={100}
      y1={heightOf(guide.value)}
      y2={heightOf(guide.value)}
      className="stroke-fg-subtle"
      strokeDasharray={guideDash(index)}
      strokeWidth={1}
      vectorEffect="non-scaling-stroke"
    />
  ));
  const chart = (
    <div className="relative h-35 w-full" role="img" aria-label={label}>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {!hasAxis && guideLines}
        {count > 1 && <path data-part="area" d={area} className="fill-action-subtle" />}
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
        {solid.length > 1 && (
          <polyline
            data-part="line"
            points={solid.join(' ')}
            fill="none"
            className="stroke-action"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        )}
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
      {count > 0 && (
        <span
          aria-hidden="true"
          data-part="point"
          data-open={points[last]?.open ? '' : undefined}
          className={cn(
            'absolute size-2.5 -translate-1/2 rounded-full border-2 border-action',
            points[last]?.open ? 'bg-surface' : 'bg-action',
          )}
          style={{ left: `${xs[last]}%`, top: `${ys[last]}%` }}
        />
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
      {guides.length > 0 && (
        <ul
          aria-hidden="true"
          data-part="legend"
          className="flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          {guides.map((guide, index) => (
            <li key={guide.label} className="flex items-center gap-1.5">
              <svg aria-hidden="true" viewBox="0 0 16 2" className="h-0.5 w-4 shrink-0">
                <line
                  data-part="legend-key"
                  x1={0}
                  x2={16}
                  y1={1}
                  y2={1}
                  className="stroke-fg-subtle"
                  strokeDasharray={guideDash(index)}
                  strokeWidth={2}
                />
              </svg>
              <Text as="span" variant="caption" tone="muted">
                {guide.label}
              </Text>
            </li>
          ))}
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
