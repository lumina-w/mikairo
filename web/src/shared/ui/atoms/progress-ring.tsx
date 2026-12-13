import { clamp } from '@/shared/lib/format';

/** Small completion ring for the day summary; decorative, the text next to it carries the value. */
export function ProgressRing({
  ratio,
  size = 56,
  stroke = 6,
}: {
  ratio: number;
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="flex-none -rotate-90"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--k-track)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--k-success)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamp(ratio, 0, 1))}
        className="transition-[stroke-dashoffset] duration-base ease-kairo"
      />
    </svg>
  );
}
