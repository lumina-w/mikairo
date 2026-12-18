import { Pie, PieChart } from 'recharts';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';
import { categoryTone, type CategoryColor } from '@/shared/ui/atoms/category-colors';
import { CategoryDot } from '@/shared/ui/atoms/category-dot';

export interface DonutSegment {
  id: string;
  name: string;
  color: CategoryColor;
  value: number;
  valueLabel: string;
}

/** Category donut (Data viz: Donut, Recharts): 132 px, starts at 12 o'clock, clockwise, 2 px gaps, legend beside. */
export function DonutChart({
  segments,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  centerValue: string;
  centerLabel: string;
}) {
  const reduced = useReducedMotion();
  const data = segments
    .filter((segment) => segment.value > 0)
    .map((segment) => ({
      ...segment,
      fill: `var(--k-cat-${categoryTone(segment.color).token})`,
    }));
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative size-33 flex-none">
        <PieChart width={132} height={132} accessibilityLayer={false}>
          <Pie
            rootTabIndex={-1}
            data={[{ value: 1 }]}
            dataKey="value"
            innerRadius={46}
            outerRadius={66}
            fill="var(--k-track)"
            stroke="none"
            isAnimationActive={false}
          />
          <Pie
            rootTabIndex={-1}
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={46}
            outerRadius={66}
            startAngle={90}
            endAngle={-270}
            paddingAngle={data.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={!reduced}
            animationDuration={250}
          />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold text-ink tabular-nums">{centerValue}</span>
          <span className="text-2xs font-medium text-ink-2">{centerLabel}</span>
        </div>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-2">
        {segments.map((segment) => (
          <li key={segment.id} className="flex items-center gap-2 text-xs">
            <CategoryDot color={segment.color} size={10} />
            <span className="min-w-0 flex-1 truncate text-ink">{segment.name}</span>
            <span className="flex-none text-ink-2 tabular-nums">{segment.valueLabel}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
