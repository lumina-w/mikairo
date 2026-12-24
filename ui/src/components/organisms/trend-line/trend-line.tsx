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
  /** Where the line sits, in the unit of the points. */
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
  /** The value at the top of the chart; the largest point or guide by default. */
  max?: number;
  /** The periods, oldest first. */
  points: TrendLinePoint[];
  /** The headers of the hidden table, such as "Week" and "Total". */
  tableHeaders: { period: string; value: string };
}

// Each guide takes its own dash, repeated in its legend key, so two guides never look alike.
const guideDashes = ['3 3', '1 3', '8 4'] as const;
const guideDash = (index: number) => guideDashes[index % guideDashes.length];

const clampShare = (value: number, max: number) =>
  max > 0 && Number.isFinite(value) ? Math.min(Math.max(value / max, 0), 1) : 0;

/**
 * A value over periods as a line over a soft area, 140 px high and as wide as its column, with
 * dashed reference lines such as the minimum and the target, named in a legend under the chart.
 * A running period is reached by a
 * dashed segment and drawn hollow. The chart is an image named by `label`; a visually hidden
 * table repeats every period in words.
 */
export function TrendLine({
  className,
  guides = [],
  label,
  labelEvery = 1,
  max,
  points,
  tableHeaders,
}: TrendLineProps) {
  const top =
    max ??
    Math.max(...points.map((point) => point.value), ...guides.map((guide) => guide.value), 0);
  const count = points.length;
  const xs = points.map((_, index) => (count === 1 ? 50 : (index / (count - 1)) * 100));
  const ys = points.map((point) => 100 - clampShare(point.value, top) * 100);
  const coords = points.map((_, index) => `${xs[index]},${ys[index]}`);
  const last = count - 1;
  const openTail = count > 1 && points[last]?.open === true;
  const solid = openTail ? coords.slice(0, last) : coords;
  const area = count > 0 ? `M${xs[0]},100 L${coords.join(' L')} L${xs[last]},100 Z` : '';
  const step = Math.max(Math.floor(labelEvery), 1);

  return (
    <div data-slot="trend-line" className={cn('flex flex-col gap-2', className)}>
      <div className="relative h-35 w-full" role="img" aria-label={label}>
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {guides.map((guide, index) => {
            const y = 100 - clampShare(guide.value, top) * 100;
            return (
              <line
                key={guide.label}
                data-part="guide"
                x1={0}
                x2={100}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeDasharray={guideDash(index)}
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
          {count > 1 && <path data-part="area" d={area} className="fill-action-subtle" />}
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
                  className="stroke-border"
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
        </table>
      </div>
    </div>
  );
}
