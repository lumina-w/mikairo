import { Area, AreaChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';

export interface TrendPoint {
  label: string;
  /** 0 to 1. */
  value: number | null;
}

/** Weekly compliance trend (Data viz: TrendLine, Recharts): 140 px, dashed guides at 80 % and 50 %. */
export function TrendLine({ points }: { points: TrendPoint[] }) {
  const reduced = useReducedMotion();
  return (
    <div className="h-35 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={points}
          margin={{ top: 6, right: 4, bottom: 0, left: 4 }}
          accessibilityLayer={false}
        >
          <YAxis hide domain={[0, 1]} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            tick={{ fontSize: 11, fill: 'var(--k-text-2)' }}
          />
          <ReferenceLine y={0.8} stroke="var(--k-border)" strokeDasharray="3 3" />
          <ReferenceLine y={0.5} stroke="var(--k-border)" strokeDasharray="3 3" />
          <Area
            type="monotone"
            dataKey="value"
            connectNulls
            stroke="var(--k-primary)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            fill="var(--k-primary-soft)"
            // A single week has no line to draw: its point is shown instead.
            dot={points.length === 1 ? { r: 4, fill: 'var(--k-primary)', strokeWidth: 0 } : false}
            isAnimationActive={!reduced}
            animationDuration={250}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
