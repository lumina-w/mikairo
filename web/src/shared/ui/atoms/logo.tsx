import type { SVGProps } from 'react';
import { env } from '@/app/env/env';
import { cn } from '@/shared/lib/cn';

export type IsotypeVariant = 'default' | 'mono' | 'on-primary';

const stroke: Record<IsotypeVariant, string> = {
  default: 'var(--k-primary)',
  mono: 'currentColor',
  'on-primary': 'var(--k-on-primary)',
};
const dot: Record<IsotypeVariant, string> = {
  default: 'var(--k-ember)',
  mono: 'currentColor',
  'on-primary': 'var(--k-ember)',
};

interface IsotypeProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
  variant?: IsotypeVariant;
  /** Accessible name; omit when the isotype sits next to the visible product name. */
  title?: string;
}

/** 286 degree arc with the Ember dot at 12 o'clock (design: Brand). Colors follow the theme tokens. */
export function Isotype({
  size = 24,
  variant = 'default',
  title,
  className,
  ...props
}: IsotypeProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={cn('flex-none', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke={stroke[variant]}
        strokeDasharray="45 56.55"
        strokeLinecap="round"
        strokeWidth="2.6"
        transform="rotate(-53 12 12)"
      />
      <circle cx="12" cy="3" r="2.4" fill={dot[variant]} />
    </svg>
  );
}

/** Isotype plus the product name from VITE_APP_NAME, as real text. */
export function Logo({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <Isotype size={size} />
      <span className="font-display text-lg font-bold tracking-tight text-ink">{env.appName}</span>
    </span>
  );
}
